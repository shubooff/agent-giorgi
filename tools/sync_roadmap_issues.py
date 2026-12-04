#!/usr/bin/env python3
"""Keep GitHub issues, milestones and the project in step with docs/ROADMAP.md.

One roadmap task is one issue, titled `<ID> · <title>`, in the milestone of its `## ` section.
The issue is the record of whether a task is done, so this script never closes or reopens one:
it creates the issues that are missing and updates title, body, milestone and the `needs-owner`
label when the roadmap changed.

Each issue is also added to the GitHub Project (see tools/project.json) with its Kind and Area
set from the roadmap and its Origin set to `Roadmap` (issues filed during the work carry `Found`,
set by tools/project_item.py). Status is only written when the item has none yet — Todo for the
tasks of the roadmap's first milestone, Backlog for the rest — so a status moved by hand or by
a session is never reset. Status is never set to Done: in a project with the auto-close workflow
on, Done closes the issue.

Bodies are the roadmap text plus one footer line with Kind, Area, Spec and After. `After` IDs are
rendered as `<ID> (#<number>)` once those issues exist; the run that creates them makes a second
pass so the references are filled in straight away.

Usage:  python3 tools/sync_roadmap_issues.py              # apply
        python3 tools/sync_roadmap_issues.py --dry        # show what would change
        python3 tools/sync_roadmap_issues.py --no-project # issues and milestones only
"""
import json
import os
import re
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG = json.load(open(os.path.join(ROOT, "tools", "project.json")))
REPO = CONFIG["repo"]
OWNER, NAME = REPO.split("/")
PROJECT = CONFIG["project"]
NEVER_STATUS = set(CONFIG.get("never_set_status", ["Done"]))
KIND_LABELS = CONFIG.get("kind_labels", {})
ROADMAP_ORIGIN = "Roadmap"                # the Origin option of a roadmap task's item
DASH = "—"
SEP = " · "

DRY = "--dry" in sys.argv
NO_PROJECT = "--no-project" in sys.argv


def gh(*args, stdin=None):
    """Run `gh` and return stdout; prints and returns "" when it fails."""
    r = subprocess.run(["gh", *args], capture_output=True, text=True, input=stdin)
    if r.returncode != 0:
        print("gh failed:", " ".join(args[:4]), "·", r.stderr.strip()[:300])
        return ""
    return r.stdout


def gql(query, **variables):
    """Run a GraphQL query and return its `data`, or None (reason printed) on errors."""
    args = ["api", "graphql", "-f", f"query={query}"]
    for k, v in variables.items():
        args += ["-F" if isinstance(v, int) else "-f", f"{k}={v}"]
    out = gh(*args)
    try:
        d = json.loads(out) if out else {}
    except ValueError:
        print("graphql: response was not JSON")
        return None
    if d.get("errors"):
        print("graphql:", "; ".join(e.get("message", "?") for e in d["errors"])[:300])
        return None
    return d.get("data")


# ---------------------------------------------------------------- roadmap


def parse_roadmap():
    """The roadmap's tasks, in file order.

    Format (defined in the roadmap's own header): a `## ` heading is a milestone, a
    `### <ID> · <title>` heading starts a task, the line after it holds `Kind`, `Area`, `Spec`
    and `After` separated by ` · `, and everything up to the next heading is the body.
    """
    path = os.path.join(ROOT, CONFIG.get("roadmap", "docs/ROADMAP.md"))
    tasks, milestone, cur = [], None, None
    for line in open(path, encoding="utf-8").read().split("\n"):
        head2 = re.match(r"^##\s+(\S.*?)\s*$", line)
        head3 = re.match(r"^###\s+(.+?)\s+" + re.escape("·") + r"\s+(.+?)\s*$", line)
        if head3:
            cur = {"id": head3.group(1).strip(), "title": head3.group(2).strip(),
                   "milestone": milestone, "meta": None, "body": []}
            tasks.append(cur)
            continue
        if head2:
            milestone, cur = head2.group(1).strip(), None
            continue
        if line.startswith("#"):          # any other heading ends the current task
            cur = None
            continue
        if cur is None:
            continue
        if cur["meta"] is None:
            if line.strip():
                cur["meta"] = parse_meta(line)
            continue
        cur["body"].append(line)

    for t in tasks:
        t["body"] = "\n".join(t["body"]).strip()
        meta = t.pop("meta") or {}
        t["kind"] = meta.get("Kind", "Task") or "Task"
        t["spec"] = meta.get("Spec", DASH) or DASH
        t["areas"] = split_list(meta.get("Area", ""))
        t["after"] = split_list(meta.get("After", ""))
    return tasks


def parse_meta(line):
    """`Kind: Task · Area: Docs · Spec: — · After: F-1` -> a dict."""
    out = {}
    for part in line.split(SEP):
        key, _, value = part.partition(":")
        if value or key.strip() in ("Kind", "Area", "Spec", "After"):
            out[key.strip()] = value.strip()
    return out


def split_list(value):
    """`07, 08` -> ["07", "08"]; `—` or empty -> []."""
    value = (value or "").strip()
    if not value or value == DASH:
        return []
    return [x.strip() for x in value.split(",") if x.strip() and x.strip() != DASH]


def issue_title(task):
    return f"{task['id']}{SEP}{task['title']}"


def render_body(task, numbers):
    """The issue body: the roadmap text, then one footer line of metadata."""
    area = ", ".join(task["areas"]) or DASH
    after = ", ".join(f"{a} (#{numbers[a]})" if numbers.get(a) else a
                      for a in task["after"]) or DASH
    footer = (f"Kind: {task['kind']}{SEP}Area: {area}{SEP}"
              f"Spec: {task['spec']}{SEP}After: {after}")
    parts = [p for p in (task["body"], "---", footer) if p]
    return "\n\n".join(parts).strip()


def wanted_status(task, first_milestone):
    return "Todo" if task["milestone"] == first_milestone else "Backlog"


# ---------------------------------------------------------------- project


def project_fields():
    """(project id, {field name: (field id, {option name: option id})}) or None."""
    root = "user" if PROJECT.get("owner_type", "user") == "user" else "organization"
    d = gql("""query($owner: String!, $number: Int!) { %s(login: $owner) {
        projectV2(number: $number) { id fields(first: 50) { nodes {
          ... on ProjectV2SingleSelectField { id name options { id name } } } } } } }""" % root,
            owner=PROJECT["owner"], number=PROJECT["number"])
    p = ((d or {}).get(root) or {}).get("projectV2")
    if not p:
        print(f"warning: project {PROJECT['owner']}/{PROJECT['number']} is not readable "
              "(gh needs the `project` scope); skipping the project")
        return None
    fields = {}
    for f in p["fields"]["nodes"]:
        if f and f.get("name"):
            fields[f["name"]] = (f["id"], {o["name"]: o["id"] for o in f.get("options") or []})
    return p["id"], fields


def project_items(project_id):
    """{issue number: {"item": item id, "Status": name|None, "Kind": …, "Area": …, "Origin": …}}."""
    items, cursor = {}, None
    while True:
        d = gql("""query($p: ID!, $after: String) { node(id: $p) { ... on ProjectV2 {
            items(first: 100, after: $after) { pageInfo { hasNextPage endCursor } nodes { id
              content { ... on Issue { number } }
              Status: fieldValueByName(name: "Status") {
                ... on ProjectV2ItemFieldSingleSelectValue { name } }
              Kind: fieldValueByName(name: "Kind") {
                ... on ProjectV2ItemFieldSingleSelectValue { name } }
              Area: fieldValueByName(name: "Area") {
                ... on ProjectV2ItemFieldSingleSelectValue { name } }
              Origin: fieldValueByName(name: "Origin") {
                ... on ProjectV2ItemFieldSingleSelectValue { name } } } } } } }""",
                **({"p": project_id, "after": cursor} if cursor else {"p": project_id}))
        page = ((d or {}).get("node") or {}).get("items")
        if not page:
            return items
        for n in page["nodes"]:
            num = ((n.get("content") or {}) or {}).get("number")
            if num:
                items[num] = {"item": n["id"],
                              **{f: (n.get(f) or {}).get("name")
                                 for f in ("Status", "Kind", "Area", "Origin")}}
        if not page["pageInfo"]["hasNextPage"]:
            return items
        cursor = page["pageInfo"]["endCursor"]


def add_item(project_id, issue_node_id):
    d = gql("""mutation($p: ID!, $c: ID!) { addProjectV2ItemById(
        input: {projectId: $p, contentId: $c}) { item { id } } }""", p=project_id, c=issue_node_id)
    return (((d or {}).get("addProjectV2ItemById") or {}).get("item") or {}).get("id")


def set_field(project_id, item_id, field, value, number):
    """Set one single-select field by option name. True when it was written."""
    fid, options = field
    if value not in options:
        print(f"  warning: #{number}: no option {value!r} on that field; left unset")
        return False
    d = gql("""mutation($p: ID!, $i: ID!, $f: ID!, $o: String!) {
        updateProjectV2ItemFieldValue(input: {projectId: $p, itemId: $i, fieldId: $f,
            value: {singleSelectOptionId: $o}}) { projectV2Item { id } } }""",
            p=project_id, i=item_id, f=fid, o=options[value])
    if not (d and d.get("updateProjectV2ItemFieldValue")):
        print(f"  warning: #{number}: field not set to {value!r}")
        return False
    return True


def sync_project(tasks, issues, first_milestone):
    """Add every task's issue to the project and set Kind, Area, Origin and (when unset) Status.

    Returns the number of project changes made (or that would be made under --dry).
    """
    state = project_fields()
    if not state:
        return 0
    project_id, fields = state
    missing = [f for f in ("Status", "Kind", "Area", "Origin") if f not in fields]
    if missing:
        print(f"warning: the project has no single-select field(s) {', '.join(missing)}")
    items = project_items(project_id)
    changes = 0

    for task in tasks:
        issue = issues.get(task["id"])
        if not issue:
            continue
        number = issue["number"]
        item = items.get(number)
        want = {}
        if "Kind" in fields:
            want["Kind"] = task["kind"]
        if "Area" in fields and task["areas"]:
            want["Area"] = task["areas"][0]      # the single-select takes the first area
        if "Origin" in fields:
            want["Origin"] = ROADMAP_ORIGIN       # every task of the roadmap is Roadmap
        status = wanted_status(task, first_milestone)
        if status in NEVER_STATUS:
            print(f"  refusing to set Status {status!r} on #{number}")
            status = None

        if item is None:
            plan = dict(want)
            if status and "Status" in fields:
                plan["Status"] = status
            print(f"  project + #{number} {task['id']}: "
                  + ", ".join(f"{k}={v}" for k, v in plan.items()))
            changes += 1
            if DRY:
                continue
            item_id = add_item(project_id, issue["id"])
            if not item_id:
                print(f"  warning: #{number} could not be added to the project")
                continue
            item = {"item": item_id, "Status": None, "Kind": None, "Area": None,
                    "Origin": None}
            items[number] = item
            for name, value in plan.items():
                if set_field(project_id, item_id, fields[name], value, number):
                    item[name] = value
            # A project's "Item added to project" workflow can set Status asynchronously after
            # the add and overwrite what we just wrote: read it back once and correct it.
            if "Status" in plan:
                time.sleep(2)
                fresh = gql("""query($i: ID!) { node(id: $i) { ... on ProjectV2Item {
                    Status: fieldValueByName(name: "Status") {
                      ... on ProjectV2ItemFieldSingleSelectValue { name } } } } }""", i=item_id)
                now = (((fresh or {}).get("node") or {}).get("Status") or {}).get("name")
                if now != plan["Status"]:
                    print(f"  #{number}: Status was {now!r} after the add, setting it again")
                    set_field(project_id, item_id, fields["Status"], plan["Status"], number)
            time.sleep(0.4)
            continue

        # Already in the project: keep Kind, Area and Origin in step, set Status only when it
        # has none.
        todo = {k: v for k, v in want.items() if item.get(k) != v}
        if status and "Status" in fields and not item.get("Status"):
            todo["Status"] = status
        for name, value in todo.items():
            print(f"  project ~ #{number} {task['id']}: {name} "
                  f"{item.get(name) or 'unset'} -> {value}")
            changes += 1
            if not DRY and set_field(project_id, item_id=item["item"], field=fields[name],
                                     value=value, number=number):
                item[name] = value
    return changes


# ---------------------------------------------------------------- issues


def load_issues():
    """{task ID: issue} for every issue whose title starts with `<ID> · `, any state."""
    raw = json.loads(gh("issue", "list", "--repo", REPO, "--state", "all", "--limit", "500",
                        "--json", "number,title,body,state,milestone,labels,id") or "[]")
    out = {}
    for i in raw:
        if SEP not in i["title"]:
            continue
        tid = i["title"].split(SEP, 1)[0].strip()
        if tid:
            out[tid] = i
    return out


def ensure_milestone(title, known):
    if title in known:
        return True
    print(f"  milestone + {title}")
    if DRY:
        known.add(title)
        return True
    if not gh("api", f"repos/{REPO}/milestones", "-f", f"title={title}"):
        return False
    known.add(title)
    return True


def main():
    tasks = parse_roadmap()
    if not tasks:
        print("no tasks found in the roadmap")
        return 1
    first_milestone = tasks[0]["milestone"]
    print(f"{len(tasks)} roadmap tasks in "
          f"{len({t['milestone'] for t in tasks})} milestones; "
          f"first milestone {first_milestone!r} starts at Todo")

    issues = load_issues()
    milestones = {m["title"] for m in
                  json.loads(gh("api", f"repos/{REPO}/milestones?state=all&per_page=100") or "[]")}
    created = updated = 0

    for task in tasks:
        numbers = {tid: i["number"] for tid, i in issues.items()}
        title, body = issue_title(task), render_body(task, numbers)
        labels = [KIND_LABELS[task["kind"]]] if task["kind"] in KIND_LABELS else []
        cur = issues.get(task["id"])

        if cur is None:
            print(f"create {title} · milestone {task['milestone']}"
                  + (f" · labels {', '.join(labels)}" if labels else "")
                  + f" · Status={wanted_status(task, first_milestone)}"
                  f" Kind={task['kind']} Area={task['areas'][0] if task['areas'] else DASH}")
            created += 1
            if DRY:
                continue
            if not ensure_milestone(task["milestone"], milestones):
                continue
            args = ["issue", "create", "--repo", REPO, "--title", title, "--body-file", "-",
                    "--milestone", task["milestone"]]
            for label in labels:
                args += ["--label", label]
            url = gh(*args, stdin=body).strip().split("\n")[-1]
            m = re.search(r"/issues/(\d+)\s*$", url)
            if not m:
                print(f"  warning: could not read the new issue number from {url!r}")
                continue
            issues[task["id"]] = {"number": int(m.group(1)), "title": title, "body": body,
                                  "state": "OPEN", "milestone": {"title": task["milestone"]},
                                  "labels": [{"name": l} for l in labels], "id": None}
            time.sleep(1.2)                       # be gentle: secondary rate limits
            continue

        changes, args = [], []
        if cur["title"] != title:
            changes.append("title")
            args += ["--title", title]
        if (cur.get("body") or "").strip() != body.strip():
            changes.append("body")
        if (cur.get("milestone") or {}).get("title") != task["milestone"]:
            changes.append(f"milestone -> {task['milestone']}")
            args += ["--milestone", task["milestone"]]
        have = {l["name"] for l in cur.get("labels") or []}
        add_labels = [l for l in labels if l not in have]
        for label in add_labels:
            changes.append(f"label +{label}")
            args += ["--add-label", label]
        if not changes:
            continue
        print(f"update #{cur['number']} {title}: {', '.join(changes)}")
        updated += 1
        if DRY:
            continue
        if "milestone -> " + str(task["milestone"]) in changes:
            ensure_milestone(task["milestone"], milestones)
        gh("issue", "edit", str(cur["number"]), "--repo", REPO, *args,
           "--body-file", "-", stdin=body)
        cur.update(title=title, body=body, milestone={"title": task["milestone"]},
                   labels=[{"name": n} for n in have | set(add_labels)])
        time.sleep(0.8)

    # Second pass: issues created in this run gave the remaining `After` IDs their numbers.
    if created and not DRY:
        issues = load_issues()
        numbers = {tid: i["number"] for tid, i in issues.items()}
        for task in tasks:
            cur = issues.get(task["id"])
            body = render_body(task, numbers)
            if cur and (cur.get("body") or "").strip() != body.strip():
                print(f"update #{cur['number']} {issue_title(task)}: body (After references)")
                updated += 1
                gh("issue", "edit", str(cur["number"]), "--repo", REPO, "--body-file", "-",
                   stdin=body)
                cur["body"] = body
                time.sleep(0.8)

    project_changes = 0
    if NO_PROJECT:
        print("--no-project: the project was not touched")
    else:
        if DRY:
            issues_for_project = {k: v for k, v in issues.items() if v.get("number")}
        else:
            issues = load_issues()
            issues_for_project = issues
        project_changes = sync_project(tasks, issues_for_project, first_milestone)

    verb = "would " if DRY else ""
    print(f"{verb}create {created} issue(s), {verb}update {updated}, "
          f"{verb}change {project_changes} project value(s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
