#!/usr/bin/env ruby
# Checks the workflow files against spec 10 section 4 and 5. Run by hand from the repository root:
#
#   ruby .github/check-workflows.rb
#
# Ruby's bundled YAML parser is enough, so this needs no network and nothing installed. It checks
# shape, not semantics: only a real run proves a workflow does what it says.
require "yaml"
require "set"

ROOT = File.expand_path("..", __dir__)
CI = ".github/workflows/ci.yml"
REVIEW = ".github/workflows/claude-code-review.yml"
SETUP = ".github/actions/setup/action.yml"

@failures = []

def check(label)
  ok = yield
  puts(ok ? "  ok   #{label}" : "  FAIL #{label}")
  @failures << label unless ok
rescue => e
  puts "  FAIL #{label} (#{e.class}: #{e.message})"
  @failures << label
end

def load_yaml(path)
  # `on:` is YAML 1.1 truthy, so Psych parses the trigger key as `true`. That is the file GitHub
  # reads, not a mistake; the checks below use the parsed key.
  YAML.safe_load(File.read(File.join(ROOT, path)), aliases: false)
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
check("runs on pull requests and on pushes to main") do
  on = ci[true] || ci["on"]
  on.key?("pull_request") && on["push"]["branches"] == ["main"]
end
check("permissions: {} at the top") { ci["permissions"] == {} }
check("every job asks for contents: read only") { jobs.values.all? { |j| j["permissions"] == { "contents" => "read" } } }
check("a newer push cancels a pull request's older run") do
  ci["concurrency"]["group"].include?("github.event.pull_request.number") &&
    ci["concurrency"]["cancel-in-progress"].to_s.include?("pull_request")
end
check("the fast jobs time out after 10 minutes") { ["static", "test"].all? { |n| jobs[n]["timeout-minutes"] == 10 } }
check("browser runs only when the repository is public") do
  jobs["browser"]["if"].include?("github.event.repository.visibility == 'public'")
end
check("every checkout sets persist-credentials: false") do
  all_steps(ci).select { |s| s["uses"].to_s.start_with?("actions/checkout@") }
               .then { |cs| cs.any? && cs.all? { |s| s["with"]["persist-credentials"] == false } }
end
check("every job uses the shared setup action") do
  jobs.values.all? { |j| steps_of(j).any? { |s| s["uses"] == "./.github/actions/setup" } }
end
check("static runs lint, format:check, typecheck and check:rules, each after a failure") do
  static = steps_of(jobs["static"])
  wanted = ["pnpm lint", "pnpm format:check", "pnpm typecheck", "pnpm check:rules"]
  guarded = static.select { |s| wanted.any? { |w| s["run"].to_s.include?(w) } }
  guarded.length == wanted.length && guarded.all? { |s| s["if"].to_s.include?("!cancelled()") }
end
check("every pnpm step is gated on the setup action's app output") do
  all_steps(ci).select { |s| s["run"].to_s.include?("pnpm ") }
               .all? { |s| s["if"].to_s.include?("steps.setup.outputs.app") }
end

puts "#{REVIEW}:"
review = load_yaml(REVIEW)
rjob = review["jobs"]["review"]
check("parses, and has one job") { review["jobs"].keys == ["review"] }
check("triggers on opened, reopened and ready_for_review only") do
  (review[true] || review["on"])["pull_request"]["types"].to_set == Set["opened", "reopened", "ready_for_review"]
end
check("permissions: {} at the top") { review["permissions"] == {} }
check("the job never gets write access beyond id-token") do
  rjob["permissions"].reject { |k, _| k == "id-token" }.values.uniq == ["read"]
end
check("one run per pull request, cancelling the older one") do
  review["concurrency"]["group"].include?("github.event.pull_request.number") &&
    review["concurrency"]["cancel-in-progress"] == true
end
check("skips drafts and the skip-review label") do
  rjob["if"].include?("draft") && rjob["if"].include?("skip-review")
end
check("skips cleanly when the secret is missing") do
  first = steps_of(rjob).first
  action = steps_of(rjob).find { |s| s["uses"].to_s.start_with?("anthropics/claude-code-action@") }
  first["id"] == "token" && action["if"].to_s.include?("steps.token.outputs.set == 'true'")
end
check("reviews at high effort on Opus, with the inline-comment tool") do
  w = steps_of(rjob).find { |s| s["uses"].to_s.start_with?("anthropics/claude-code-action@") }["with"]
  w["prompt"].include?("/code-review high --comment") &&
    w["claude_args"].include?("--model claude-opus-5-5") &&
    w["claude_args"].include?("mcp__github_inline_comment__create_inline_comment")
end

puts "#{SETUP}:"
setup = load_yaml(SETUP)
check("parses, is a composite action and reports the app output") do
  setup["runs"]["using"] == "composite" && setup["outputs"].key?("app")
end
check("installs with a frozen lockfile") do
  setup["runs"]["steps"].any? { |s| s["run"].to_s.include?("pnpm install --frozen-lockfile") }
end
check("does nothing but the detection when there is no package.json") do
  setup["runs"]["steps"].drop(1).all? { |s| s["if"].to_s.include?("steps.detect.outputs.app == 'true'") }
end

puts "all files:"
pins = [ci, review, setup].flat_map { |f| f["jobs"] ? all_steps(f) : f["runs"]["steps"] }
                          .map { |s| s["uses"] }.compact.reject { |u| u.start_with?("./") }
check("every third-party action is pinned to a 40-character commit SHA") do
  pins.any? && pins.all? { |u| u.split("@").last.match?(/\A[0-9a-f]{40}\z/) }
end

puts
if @failures.empty?
  puts "workflows: every check passed (#{pins.length} pinned actions)"
else
  puts "workflows: #{@failures.length} check(s) failed"
  exit 1
end
