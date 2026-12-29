# ZincBank test framework

Playwright + Cucumber + TypeScript BDD tests. Setup and structure: `README.md`. This repository is public: never put credentials or personal data in any file.

Checks: `npm run typecheck`, `npm run test:smoke`.

## Picking up where we left off (PROGRESS.md)

- When the user says "nerede kalmıştık" (where were we): read `PROGRESS.md` first, then check `git status`, `git log --oneline -10` and unmerged branches. If another branch has a newer `PROGRESS.md`, use that one. If the file and git disagree, git is right.
- Summarize briefly what is done, what is unfinished and the next step. Continue from there once the user agrees.
- Update `PROGRESS.md` right after every important step, not at the end of the session: the usage limit can hit at any time. Commit it together with the work.
- Keep it short (about 60 lines at most): remove old finished items, git has the history. No passwords, keys or personal data.

## Working efficiently

- Plan briefly first when a task is large or unclear; do small tasks directly.
- Verify with tests, type check or build before calling something done, and show the result. Mark untested things as untested.
- Use subagents only when many files/logs must be read or the tasks are independent. Not for small tasks: each one spends its own tokens.
- Read the part of a file that is needed, and trim long command output.
