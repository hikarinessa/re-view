# <PROJECT_NAME> — Session Wrap-Up Checklist

Project-specific steps for `/gg`. These run after the generic sections.

## Version

- Check if a minor or patch version bump is warranted based on the session's changes
- If the project has multiple version-bearing files (e.g. `package.json`, `Cargo.toml`, `pyproject.toml`, `tauri.conf.json`), verify they're in sync
- If a bump is needed, offer: `[R1] Bump version` (ask minor vs patch, update all version files + CLAUDE.md `Current version`)

## Documentation Sync (agent-based)

Dispatch parallel agents to assess whether docs need updating based on this session's work. **Run all agent calls in a single message** so they execute concurrently.

**Step 1 — Build the session brief.** Compose a short brief covering:
- What was done (3-6 bullets, same as Section 1 of `/gg`)
- Files added / modified / deleted (paths only)
- New patterns, decisions, dependencies, debt, or gotchas introduced

**Step 2 — Dispatch one agent per doc.** Use the `Explore` subagent with this prompt template (substitute `<DOC>` and `<BRIEF>`):

> "Read `<DOC>` and assess whether it needs updating based on this session. Session brief: <BRIEF>. Report in under 150 words: (1) needs-update? yes / no / maybe; (2) if yes, what specifically — section + what to add/change/remove. Do not edit the file."

Docs to dispatch agents for:
- `CLAUDE.md` (root)
- `docs/ARCHITECTURE.md`
- `docs/DEPENDENCIES.md`
- `docs/DEVPLAN.md`
- `docs/TODO.md`
- `docs/CHANGELOG.md`
- `docs/DEBT.md`
- `docs/LEARNINGS.md`
- `docs/ISSUES.md`

**Step 3 — Aggregate.** Present results as a table:

| Doc | Needs update? | What |
|-----|---------------|------|
| CLAUDE.md | yes/no/maybe | one-line summary |
| ... | ... | ... |

**Step 4 — Offer action.** If any doc needs updates, offer: `[R2] Apply suggested doc updates` — walk through each suggestion and edit on user approval. Group small edits, batch confirm.

**Tiny-session shortcut.** If the session touched fewer than ~3 files and made no architectural changes, skip agent dispatch and do a single inline scan instead — report findings in the same table format.

## TODO Triage

- Review `docs/TODO.md` against this session's changes
- Items completed → mark done or remove
- Items that grew into bigger work → offer to promote to a `docs/DEVPLAN.md` phase or a GitHub issue
- New TODOs surfaced this session that aren't yet in the file → offer to add
- Offer: `[R3] Triage TODO.md`

## Tech Debt Sync

- New debt introduced this session → check `docs/DEBT.md` reflects it (with `file:line` ref)
- Resolved debt → mark struck-through under the "Resolved" section
- Offer: `[R4] Update DEBT.md`

## Learnings Capture

- Non-obvious things discovered this session → add to `docs/LEARNINGS.md`
- Critical gotchas (must-know every session) → mirror to CLAUDE.md's "Critical Gotchas" section
- Offer: `[R5] Append to LEARNINGS.md`

## GitHub Issues (skip if local-only)

- Fetch open issues: `gh issue list --state open --limit 30`
- Cross-reference against the session's work — close any that were resolved (with summary comment referencing commits)
- Scan the full session for new issues worth tracking: bugs encountered, deferred work, workarounds applied, perf concerns, TODO/FIXME comments
- Offer: `[R6] Close resolved issues`, `[R7] Create new issues`

## Stale Branches

- `git branch --merged main` — list local branches fully merged into main
- Exclude `main` and the currently checked-out branch
- Offer: `[R8] Prune merged branches` (local only, never remote)
