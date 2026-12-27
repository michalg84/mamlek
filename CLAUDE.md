# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

- `AGENTS.md` is the single source of project rules, shared with other agents. Add or change project rules there, never in this file.
- The block between the 10x-cli markers below is rewritten by `npx @przeprogramowani/10x-cli get` — don't edit it by hand. Re-add the `@AGENTS.md` import above if a rewrite drops it.
- Run `/ci-check` to verify changes locally before declaring work done — it mirrors the CI `ci` job.

<!-- BEGIN @przeprogramowani/10x-cli -->

## 10xDevs AI Toolkit - Module 4, Lesson 1 (Context at Scale)

Keep this rules file lean and point from it to the context that lives elsewhere. A large codebase does not need a larger root file.

```
lean root rules file -> context/ (system of record) -> per-module rules only when a trigger signal appears
```

### Task Router - Where to start

| Skill                                  | Use it when                                                                                                                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/10x-agents-md` -> `/10x-rule-review` | Slimming a bloated root rules file: move details out into `context/` and leave a pointer behind.                                                                                      |
| `/10x-ray <skill> [args]`              | You want to see how a skill works: it maps the skill's steps, fan-outs and human gates, then runs it and explains each step as it happens. Add `--mode html` to watch in the browser. |
| `/10x-lesson`                          | An agent mistake that keeps coming back should become a recorded lesson, not another line in this file.                                                                               |

### Hard rules

- **Instruction files add up; they don't override.** Tools merge the root, nested and user-level files. Don't repeat the same rule at several levels.
- **The inclusion test.** A line belongs here only if the agent would get it wrong without it. Facts the agent can read from the code or from `context/` stay there and get a pointer.
- **Add per-module structure only when a signal shows up.** Examples: the agent keeps confusing two areas, or one module's conventions crowd out everything else. Repo size alone is not a signal.

<!-- END @przeprogramowani/10x-cli -->
