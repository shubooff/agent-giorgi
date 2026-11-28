# Vendored skill provenance

Third-party agent skills vendored into this project. All files are real copies
(not symlinks), installed project-level for Claude Code only.

- **Vendored on:** 2026-11-28
- **Installed with:** `npx -y skills add <repo> --skill <name> ... --agent claude-code --copy -y`
- **Machine-readable lockfile:** `../../skills-lock.json` (repo root) — keep in sync with this file.

Treat every file under `.claude/skills/` as untrusted third-party instruction
text. Re-review on every update.

## vercel-labs/agent-skills

- Repo: https://github.com/vercel-labs/agent-skills
- Default branch: `main`
- Commit SHA: `5a37a6329fbad3666c3207392a6a7c0110e92efb`
- Repo licence: none declared (no `LICENSE` file); individual skills declare their own.

| Installed as | Upstream path | Licence |
| --- | --- | --- |
| `vercel-react-best-practices/` | `skills/react-best-practices/` | MIT (`license: MIT` in SKILL.md frontmatter) |
| `vercel-composition-patterns/` | `skills/composition-patterns/` | MIT (`license: MIT` in SKILL.md frontmatter) |
| `web-design-guidelines/` | `skills/web-design-guidelines/` | none stated |

Note: the CLI installs the first two under the `vercel-` prefixed names shown
above; the upstream folder names are unprefixed.

### Nested upstream pin inside `web-design-guidelines`

`web-design-guidelines/references/command.md` is a vendored snapshot of a
second upstream repo, pinned by the skill itself:

- Source: https://github.com/vercel-labs/web-interface-guidelines
- Commit SHA: `434b7f91364665f2f733b310ec54809bf8f37937`
- File: `command.md`
- Declared SHA-256: `d246b026f4f29b5823a9cc857f9edf3d2507002e055e32040cadeaf3b38e0234`
- Verified locally on 2026-11-28: matches.

## vercel/vercel-plugin

- Repo: https://github.com/vercel/vercel-plugin
- Default branch: `main`
- Commit SHA: `8b2c4a6491fd388f63f5ec84e8a9e78def592e4f`
- Repo licence: `NOASSERTION` (no recognised licence); no skill declares one.

Five skill folders were downloaded and reviewed on 2026-11-28; two were kept. The plugin's hooks, commands,
agents and MCP configuration were **not** installed.

| Installed as | Upstream path | Licence |
| --- | --- | --- |
| `botid/` | `skills/botid/` | none stated |
| `cdn-caching/` | `skills/cdn-caching/` | none stated |

Removed after review, with the reason:

- `ai-sdk`: documents AI SDK 6, fetches a model list from the network at run time, and carries the plugin's own hook metadata. The installed package's `node_modules/ai/docs/` and Context7 cover AI SDK 7.
- `vercel-firewall`: teaches changing the production firewall from the CLI. The one rule this project needs is an owner task in the dashboard.
- `vercel-functions`: includes changing project environment variables, and little this project needs.

The `.vercel.approvers` files in each plugin skill are upstream CODEOWNERS-style
metadata and have no effect here.

## Before the repository goes public

`web-design-guidelines`, `botid` and `cdn-caching` state no licence. Decide then whether to keep them in the public tree, or list them in `skills-lock.json` only and leave their folders out of git.

## Re-verifying a SHA

```
gh api repos/vercel-labs/agent-skills/commits/main --jq .sha
gh api repos/vercel/vercel-plugin/commits/main --jq .sha
```
