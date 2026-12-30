# ZincBank test framework

Playwright + Cucumber + TypeScript BDD tests. Setup and structure: `README.md`. This repository is public: never put credentials or personal data in any file.

Checks: `npm run typecheck`, `npm run test:smoke`.

## Tasks, branches and merging

- Split the work into small tasks. Open a separate branch for each task from the up-to-date main branch; if the user wants to continue before merging, build on the previous branch and state the merge order.
- Go step by step: do not start the next task before the current one is done, tested and merged. Keep the branch small; if a task grows, split it, and do not mix other work into the branch.
- Commit and push only to the task's branch, never directly to the main branch.
- Run the tests on that branch. Once they all pass, say what changed and what the user should try.
- Merge into the main branch only after the tests pass and the user says "okey, birleştir" ("okay, merge"). "It works" is enough to commit and push, not to merge.

## General rules

- Code and commit messages are in English (`feat:`, `fix:`, `refactor:`, `chore:`, `docs:`, `test:`).
- Ask first before: going live, deleting files or data, anything that sends e-mail/messages or triggers payments, a new paid service, API key or large dependency.
- Never commit `.env` files, keys or passwords.
- No `any` and no empty `catch {}`; validate external data. Reuse existing functions, no unrequested refactoring.
- Do not create new `.md` report files for summaries; explain in the chat. Do not rename the repository or package.

## Picking up where we left off (PROGRESS.md)

- When the user says "nerede kalmıştık" (where were we): read `PROGRESS.md` first, then check `git status`, `git log --oneline -10` and unmerged branches. If another branch has a newer `PROGRESS.md`, use that one. If the file and git disagree, git is right.
- Summarize briefly what is done, what is unfinished and the next step. Continue from there once the user agrees.
- Update `PROGRESS.md` right after every important step, not at the end of the session: the usage limit can hit at any time. Commit it together with the work.
- Keep it short (about 60 lines at most): remove old finished items, git has the history. No passwords, keys or personal data.

## Writing tests

- First list the critical user flows and how each can break, have the user confirm the list, then write tests for it.
- Test against real services where possible (e.g. a local test database), never against live data. Mock only external services you cannot control.
- Each test creates its own data. Wait for a condition, not a fixed time. Select UI elements by the label the user sees.
- When reporting, say what the passing tests prove and what they do not.

## Adding features without breaking what exists

- Run the existing tests before starting and show that they all still pass at the end. If there are none, first write tests for the critical flows affected.
- Try it in a development environment first. Go live only with the user's approval.

## Working efficiently

- Plan briefly first when a task is large or unclear; do small tasks directly.
- Verify with tests, type check or build before calling something done, and show the result. Mark untested things as untested.
- Use subagents only when many files/logs must be read or the tasks are independent. Not for small tasks: each one spends its own tokens.
- Read the part of a file that is needed, and trim long command output.
- Before a large task, read the relevant code, then ask the user one at a time about decisions that would change the design, each with your best guess. Settle the goal, the constraints, what must not change and a measurable definition of done.
- After a large task, have a fresh subagent challenge the result by actually running the code.
- Never delete or weaken a test to make it pass. Do not just rerun a flaky test: find the cause.
- Passing tests do not prove that the app starts: run it and try the change where possible. If the start-up steps are not written down, work them out and suggest saving them as a skill in `.claude/skills/`.
- When fixing one bug, look for the root cause and other bugs it causes, and report them.
- If you must depart from what was agreed, take the safer option and note why under decisions and notes in `PROGRESS.md`.
- At the end of a large task report: the change that is hardest to undo, what you checked and how, what you did not check, and decisions you made yourself.
- When the same mistake is corrected a second time, suggest a short rule here; when the same chore is asked for a second time, suggest automating it.
- Keep this file under 200 lines and suggest removing outdated rules.
- When code changed, `.claude/hooks/check.mjs` runs the checks automatically before Claude finishes (Stop hook).

## When a new model comes out

- This file was last reviewed on 2026-12-29. If the model you run on was released after that date, tell the user once and suggest reviewing this file (`/doctor prompt-audit CLAUDE.md`). Change nothing without approval, and update the date after a review.
