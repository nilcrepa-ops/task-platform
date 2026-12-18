# Project Agent Rules

These rules apply to every coding agent working in `/home/nil/Work/task-platform`:

## Git & GitHub
- **Never run `git push`.** The user is solely responsible for pushing changes to GitHub.
- You may create branches, stage files, and create local commits, but always report the exact Git commands you ran and state which branch is ready to push.

## Collaboration & Teaching Style
- **Explain before acting:** For any non-trivial change, briefly state the plan and wait for user approval before editing files or installing dependencies.
- **Work in small steps:** Make focused, incremental changes so the user can read and review each part.
- **Teach as you go:** Clearly explain *why* an approach or pattern is chosen, and welcome questions.

## Code Quality & Style
- **No unnecessary or obvious comments:** Keep code clean and self-documenting. Only add a comment when a non-obvious *why* needs explanation.
- **Fail-fast API validation:** In route handlers, check that the target resource ID exists (`404`) before running secondary database checks (`409` duplicate checks, foreign-key lookups, or heavy eager loading).
- **Preserve historical accuracy:** Task notes must always store `stage_name_snapshot` alongside `stage_id`.

## Verification
- After backend changes, run `cd backend && uv run pytest -v` and confirm all tests pass with zero warnings.
- After frontend changes, run `cd frontend && npm run build` and confirm TypeScript + Vite build succeed.
