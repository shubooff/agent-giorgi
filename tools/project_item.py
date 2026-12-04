#!/usr/bin/env python3
"""Put one issue in the GitHub Project (see tools/project.json) and set its fields.

Adds the issue to the project when it is not there yet (adding twice is harmless), then sets
only the fields given, by option name.

Usage:  python3 tools/project_item.py 12 --status "In review"
        python3 tools/project_item.py 13 --status Todo --kind Bug --area App --origin Found
        python3 tools/project_item.py 14 --area App,Agent     # the first area is used
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sync_roadmap_issues import (  # noqa: E402
    CONFIG, NEVER_STATUS, OWNER, NAME, add_item, gql, project_fields, set_field,
)

FIELDS = CONFIG["fields"]
STATUS_CHOICES = [s for s in FIELDS["Status"] if s not in NEVER_STATUS]

parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
parser.add_argument("issue", type=int, help="issue number in " + CONFIG["repo"])
parser.add_argument("--status", choices=STATUS_CHOICES,
                    help="Done is not offered: with the project's auto-close workflow on, "
                         "Done closes the issue")
parser.add_argument("--kind", choices=FIELDS["Kind"])
parser.add_argument("--area", help="comma-separated; the single-select takes the first: "
                                   + ", ".join(FIELDS["Area"]))
parser.add_argument("--origin", choices=FIELDS["Origin"],
                    help="Roadmap: a task of the roadmap (the sync tool sets it); "
                         "Found: filed during the work (a bug, a finding, a follow-up)")
a = parser.parse_args()

wanted = {}
if a.status:
    wanted["Status"] = a.status
if a.kind:
    wanted["Kind"] = a.kind
if a.area:
    areas = [x.strip() for x in a.area.split(",") if x.strip()]
    if areas:
        wanted["Area"] = areas[0]
if a.origin:
    wanted["Origin"] = a.origin

if wanted.get("Status") in NEVER_STATUS:
    sys.exit(f"refusing to set Status {wanted['Status']!r}")

state = project_fields()
if not state:
    sys.exit(1)
project_id, fields = state

d = gql("""query($owner: String!, $name: String!, $num: Int!) {
    repository(owner: $owner, name: $name) { issue(number: $num) { id } } }""",
        owner=OWNER, name=NAME, num=a.issue)
issue = ((d or {}).get("repository") or {}).get("issue")
if not issue:
    sys.exit(f"#{a.issue} is not an issue in {CONFIG['repo']}")

item_id = add_item(project_id, issue["id"])
if not item_id:
    sys.exit(f"#{a.issue} could not be added to the project")

failed = False
for name, value in wanted.items():
    if name not in fields:
        print(f"warning: the project has no single-select field {name!r}")
        failed = True
    elif not set_field(project_id, item_id, fields[name], value, a.issue):
        failed = True

print(f"#{a.issue}: " + (", ".join(f"{k}={v}" for k, v in wanted.items()) or "added"))
sys.exit(1 if failed else 0)
