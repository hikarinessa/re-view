# Issue Tracking

Issues are tracked on GitHub: <REPO_URL>/issues
Project board: <PROJECT_BOARD_URL>

Status is managed by GitHub's open/closed state and the project board's Status field. If this project is local-only, replace this file with a flat issue list and skip the GitHub sections.

## Priority

Managed via the **GitHub Project** Priority field (not labels):

| Priority | Meaning |
|----------|---------|
| P0 | Critical — blocks daily use |
| P1 | Standard — planned work |
| P2 | Nice-to-have — backlog |
| *(none)* | Unprioritized |

## Labels

### Type (required — default: Task)

| Label | Color | Description |
|-------|-------|-------------|
| Bug | #d73a4a | Something isn't working |
| Task | #1d76db | General tasks |
| Enhancement | #a2eeef | Improvement to existing functionality |

### Other

| Label | Color | Description |
|-------|-------|-------------|
| Triaged | #c5def5 | Issue has been investigated and triaged |

## Defaults

Every new issue gets a **Type** label (default: Task). Priority is set in the project board.

## Creating Issues

```bash
# Task (default)
gh issue create --title "Title" --body "" --label "Task"

# Bug
gh issue create --title "Title" --body "Description" --label "Bug"

# Enhancement
gh issue create --title "Title" --body "Description" --label "Enhancement"
```

## Closing with summary

```bash
gh issue close <number> --comment "Fixed in <commit-hash>: <one-line summary>"
```
