#!/usr/bin/env ruby
# Checks the workflow files against spec 10 sections 4 and 5. Run from the repository root:
#
#   ruby .github/check-workflows.rb            # offline, what CI's static job runs
#   ruby .github/check-workflows.rb --online   # also checks each pinned SHA against its tag (needs gh)
#
# Ruby's bundled YAML parser is enough offline, so the default run needs no network and nothing
# installed. It checks shape, not behaviour: only a real run proves a workflow does what it says.
require "yaml"
require "set"

ROOT = File.expand_path("..", __dir__)
CI = ".github/workflows/ci.yml"
REVIEW = ".github/workflows/claude-code-review.yml"
SETUP = ".github/actions/setup/action.yml"
ONLINE = ARGV.include?("--online")

@failures = []

def check(label)
  ok = yield
  puts(ok ? "  ok   #{label}" : "  FAIL #{label}")
  @failures << label unless ok
rescue => e
  puts "  FAIL #{label} (#{e.class}: #{e.message})"
  @failures << label
end

def read(path)
  File.read(File.join(ROOT, path), encoding: "UTF-8")
end

def load_yaml(path)
  # `on:` is YAML 1.1 truthy, so Psych parses the trigger key as `true`. That is the file GitHub
  # reads, not a mistake; the checks below use the parsed key.
  YAML.safe_load(read(path), aliases: false)
end

def triggers(workflow)
  workflow[true] || workflow["on"]
end

def steps_of(job)
  job["steps"] || []
end

def all_steps(workflow)
  (workflow["jobs"] || {}).values.flat_map { |j| steps_of(j) }
end

puts "#{CI}:"
ci = load_yaml(CI)
jobs = ci["jobs"]
check("parses, and has the jobs static, test and browser") { jobs.keys.to_set == Set["static", "test", "browser"] }
check("runs on pull requests and on pushes to main and to batch branches") do
  triggers(ci).key?("pull_request") && triggers(ci)["push"]["branches"] == ["main", "batch/**"]
end
check("permissions: {} at the top") { ci["permissions"] == {} }
check("every job asks for contents: read only") { jobs.values.all? { |j| j["permissions"] == { "contents" => "read" } } }
check("a newer push cancels a pull request's older run") do
  ci["concurrency"]["group"].include?("github.event.pull_request.number") &&
    ci["concurrency"]["cancel-in-progress"].to_s.include?("pull_request")
end
check("the fast jobs time out after 10 minutes, browser after 20") do
  ["static", "test"].all? { |n| jobs[n]["timeout-minutes"] == 10 } && jobs["browser"]["timeout-minutes"] == 20
end
check("browser runs only while the repository is public, by !…private") do
  jobs["browser"]["if"].include?("!github.event.repository.private") &&
    !jobs["browser"]["if"].include?("visibility")
end
check("every checkout sets persist-credentials: false") do
  checkouts = all_steps(ci).select { |s| s["uses"].to_s.start_with?("actions/checkout@") }
  checkouts.any? && checkouts.all? { |s| s.dig("with", "persist-credentials") == false }
end
check("static checks out the whole history, for the secret scan") do
  steps_of(jobs["static"]).find { |s| s["uses"].to_s.start_with?("actions/checkout@") }
                          .dig("with", "fetch-depth") == 0
end
check("every job uses the shared setup action") do
  jobs.values.all? { |j| steps_of(j).any? { |s| s["uses"] == "./.github/actions/setup" } }
end
check("static runs lint, format:check, typecheck, check:secrets and check:rules, each after a failure") do
  static = steps_of(jobs["static"])
  wanted = ["pnpm lint", "pnpm format:check", "pnpm typecheck", "pnpm check:secrets", "pnpm check:rules"]
  guarded = static.select { |s| wanted.any? { |w| s["run"].to_s.include?(w) } }
  guarded.length == wanted.length && guarded.all? { |s| s["if"].to_s.include?("!cancelled()") }
end
check("static calls pnpm check:rules directly, so a removed script fails the step (#73)") do
  step = steps_of(jobs["static"]).find { |s| s["run"].to_s.include?("pnpm check:rules") }
  step && step["run"].strip == "pnpm check:rules"
end
check("browser runs build, check:routes, the byte budget, the Chromium install, test:e2e and test:design, in that order") do
  runs = steps_of(jobs["browser"]).map { |s| s["run"].to_s.strip }
  order = ["pnpm build", "pnpm check:routes", "node scripts/perf-budget.mjs",
           "pnpm exec playwright install --with-deps chromium", "pnpm test:e2e", "pnpm test:design"]
  at = order.map { |w| runs.index { |r| r == w || r.start_with?("#{w} ") } }
  at.none?(&:nil?) && at == at.sort && at.each_cons(2).all? { |a, b| b == a + 1 }
end
check("check:routes, the byte budget and test:design reuse the job's builds: no --build, and no NEXT_PUBLIC_E2E set") do
  browser = jobs["browser"]
  steps = steps_of(browser).select do |s|
    s["run"].to_s.match?(/pnpm (build|check:routes|test:design)|perf-budget\.mjs/)
  end
  steps.none? { |s| s["run"].include?("--build") } &&
    [browser, *steps].none? { |x| (x["env"] || {}).key?("NEXT_PUBLIC_E2E") } &&
    !(ci["env"] || {}).key?("NEXT_PUBLIC_E2E")
end
check("the smoke runs as pnpm test:e2e, with no arguments that could narrow or skip it") do
  smoke = steps_of(jobs["browser"]).select { |s| s["run"].to_s.strip.start_with?("pnpm test:e2e") }
  smoke.length == 1 && smoke.first["run"].strip == "pnpm test:e2e"
end
check("the byte budget runs exactly node scripts/perf-budget.mjs: the byte form, no Lighthouse, no network (#239)") do
  budget = steps_of(jobs["browser"]).select { |s| s["run"].to_s.include?("perf-budget") }
  budget.length == 1 && budget.first["run"].strip == "node scripts/perf-budget.mjs"
end
check("the byte budget's if is exactly: after a red check:routes, only with the app and on the unflagged build's success") do
  steps = steps_of(jobs["browser"])
  build = steps.find { |s| s["run"].to_s.strip == "pnpm build" }
  budget = steps.find { |s| s["run"].to_s.include?("perf-budget") }
  # The whole expression, whitespace normalised, so `always() || (...)` or `... || true` fails.
  want = "${{ !cancelled() && steps.setup.outputs.app == 'true' && steps.#{build && build["id"]}.outcome == 'success' }}"
  build && budget && build["id"] && budget["if"].to_s.split.join(" ") == want
end
check("no job or step sets continue-on-error, so no failure can turn a job green") do
  jobs.values.none? { |j| j.key?("continue-on-error") } &&
    all_steps(ci).none? { |s| s.key?("continue-on-error") }
end
check("NEXT_PUBLIC_SITE_ORIGIN is set nowhere in the workflow: test:e2e owns the origin it builds with") do
  envs = [ci["env"], *jobs.values.map { |j| j["env"] }, *all_steps(ci).map { |s| s["env"] }]
  envs.compact.none? { |e| e.key?("NEXT_PUBLIC_SITE_ORIGIN") }
end
check("test:design serves test:e2e's flagged build on test:e2e's port, the origin built into it") do
  e2e_port = read("playwright.config.ts")[/^const port = (\d+);/, 1]
  step = steps_of(jobs["browser"]).find { |s| s["run"].to_s.start_with?("pnpm test:design") }
  e2e_port && step && step["run"].strip == "pnpm test:design --port #{e2e_port}"
end
check("after check:routes each browser step runs after a failure; the suites need the Chromium install") do
  steps = steps_of(jobs["browser"])
  from = steps.index { |s| s["id"] == "browser" }
  suites = steps.select { |s| s["run"].to_s.match?(/\Apnpm test:(e2e|design)/) }
  from && steps[from..].all? { |s| s["if"].to_s.include?("!cancelled()") } &&
    suites.length == 2 && suites.all? { |s| s["if"].to_s.include?("steps.browser.outcome == 'success'") }
end
check("static runs this script, ungated, so a later change cannot loosen the rules quietly") do
  step = steps_of(jobs["static"]).find { |s| s["run"].to_s.include?("check-workflows.rb") }
  step && !step.key?("if")
end
check("every pnpm step is gated on the setup action's app output") do
  all_steps(ci).select { |s| s["run"].to_s.include?("pnpm ") }
               .all? { |s| s["if"].to_s.include?("steps.setup.outputs.app") }
end

puts "#{REVIEW}:"
review = load_yaml(REVIEW)
rjob = review["jobs"]["review"]
action = steps_of(rjob).find { |s| s["uses"].to_s.start_with?("anthropics/claude-code-action@") }
check("parses, and has one job") { review["jobs"].keys == ["review"] }
check("triggers on opened, reopened and ready_for_review only") do
  triggers(review)["pull_request"]["types"].to_set == Set["opened", "reopened", "ready_for_review"]
end
check("permissions: {} at the top") { review["permissions"] == {} }
check("the job's permissions are exactly contents read, pull-requests write, id-token write") do
  rjob["permissions"] == { "contents" => "read", "pull-requests" => "write", "id-token" => "write" }
end
check("one run per pull request, cancelling the older one") do
  review["concurrency"]["group"].include?("github.event.pull_request.number") &&
    review["concurrency"]["cancel-in-progress"] == true
end
check("reviews only pull requests into the default branch") do
  rjob["if"].include?("github.event.pull_request.base.ref == github.event.repository.default_branch")
end
check("skips drafts and the skip-review label") do
  rjob["if"].include?("draft") && rjob["if"].include?("skip-review")
end
check("skips cleanly when the secret is missing") do
  steps_of(rjob).first["id"] == "token" && action["if"].to_s.include?("steps.token.outputs.set == 'true'")
end
check("reviews at high effort on Opus, with the inline-comment tool") do
  w = action["with"]
  w["prompt"].include?("/code-review high --comment") &&
    w["claude_args"].include?("--model claude-opus-5-5") &&
    w["claude_args"].include?("mcp__github_inline_comment__create_inline_comment")
end
check("denies what no rule covers, and names the tools it must not use") do
  args = action["with"]["claude_args"]
  args.include?("--permission-mode default") &&
    ["Bash(git push:*)", "Write", "Edit", "WebFetch", "WebSearch",
     "mcp__github_ci__download_job_log"].all? { |t| args.include?(t) }
end

puts "#{SETUP}:"
setup = load_yaml(SETUP)
check("parses, is a composite action and reports the app output") do
  setup["runs"]["using"] == "composite" && setup["outputs"].key?("app")
end
check("installs with a frozen lockfile, with the Corepack prompt off in its own step") do
  step = setup["runs"]["steps"].find { |s| s["run"].to_s.include?("pnpm install --frozen-lockfile") }
  step && step.dig("env", "COREPACK_ENABLE_DOWNLOAD_PROMPT") == "0"
end
check("does nothing but the detection when there is no package.json") do
  setup["runs"]["steps"].drop(1).all? { |s| s["if"].to_s.include?("steps.detect.outputs.app == 'true'") }
end

puts "all files:"
files = { CI => ci, REVIEW => review, SETUP => setup }
raw = files.keys.map { |p| read(p) }.join
steps = files.values.flat_map { |f| f["jobs"] ? all_steps(f) : f["runs"]["steps"] }
pins = steps.map { |s| s["uses"] }.compact.reject { |u| u.start_with?("./") }.uniq
check("no workflow uses pull_request_target") { files.values.none? { |f| triggers(f).is_a?(Hash) && triggers(f).key?("pull_request_target") } }
check("no step sets allow_fork_prs, so fork pull requests are never checked out") do
  steps.none? { |s| (s["with"] || {}).key?("allow_fork_prs") }
end
check("every third-party action is pinned to a 40-character commit SHA") do
  pins.any? && pins.all? { |u| u.split("@").last.match?(/\A[0-9a-f]{40}\z/) }
end
check("every pin carries its version in a comment") do
  pins.all? { |u| raw.match?(/#{Regexp.escape(u)}\s*#\s*v\d/) }
end

# The identity of a pin, which the offline checks cannot see. Annotated tags (claude-code-action's
# are) point at a tag object, so dereference before comparing.
if ONLINE
  puts "pins against their tags (--online):"
  pins.each do |pin|
    repo, sha = pin.split("@")
    version = raw[/#{Regexp.escape(pin)}\s*#\s*(v[\w.\-]+)/, 1]
    check("#{repo} #{version} is #{sha[0, 12]}…") do
      out = `gh api repos/#{repo}/git/matching-refs/tags/#{version} --jq '.[] | select(.ref == "refs/tags/#{version}") | "\\(.object.type) \\(.object.sha)"' 2>/dev/null`.strip
      type, object = out.split
      object = `gh api repos/#{repo}/git/tags/#{object} --jq .object.sha 2>/dev/null`.strip if type == "tag"
      object == sha
    end
  end
end

puts
if @failures.empty?
  puts "workflows: every check passed (#{pins.length} pinned actions#{ONLINE ? ', pins verified against their tags' : ''})"
else
  puts "workflows: #{@failures.length} check(s) failed"
  exit 1
end
