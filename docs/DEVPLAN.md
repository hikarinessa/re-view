# re-view — Development Plan

Each phase produces a usable milestone. Don't start the next phase until the current one is solid.

## Versioning

`0.PHASE.PATCH` — phase number is the minor version. Patch increments are for fixes/additions within a phase.

| Phase | Version | Status |
|-------|---------|--------|
| Phase 1 (Round-trip core) | 0.1.0 | done |
| Phase 2 (Review UI) | 0.2.0 | done |
| Phase 3 (User layer + companion skill) | 0.3.0 | done |

---

## Phase 1 — Round-trip core

**Goal:** A file with CriticMarkup annotations parses to `source + suggestions[]` and serializes back losslessly, with both export flavors working — provable in tests before any UI exists.

### Steps

1.1 **Project setup**
- Vite + React + TS strict scaffold, Vitest wired

1.2 **CriticMarkup parser**
- `{--del--}` `{++add++}` `{>>comment<<}` → `Suggestion[]` with offsets into stripped source
- `@author:` prefix convention for provenance
- Parse errors reported with line context, never silently dropped

1.3 **Serializer + appliers**
- Clean export: accepted applied, comments → `[^1]` footnotes
- Second-pass export: accepted applied, rejections + user notes re-emitted as CriticMarkup
- Round-trip test suite: parse → serialize → parse is identity

### Done when

- Round-trip tests pass on a corpus of real annotated documents (including edge cases: adjacent annotations, annotations inside lists/headings, multi-line deletions)
- Both exports produce correct markdown for a document with mixed accepted/rejected/pending suggestions

---

## Phase 2 — Review UI

**Goal:** Import a file, see the three views, accept/reject suggestions, download both exports — the core loop is usable end to end.

### Steps

2.1 **Import + document store**
- Drag-drop / file picker, parse into the store, error surface

2.2 **Three views**
- Before (clean source), Corrections (red strikethrough deletions, green additions, margin comments), After (accepted applied, footnotes)
- View switcher; Corrections is the default landing view

2.3 **Accept / reject**
- Per-suggestion controls in the Corrections view; After view updates live
- Bulk actions (accept all / reject all remaining)

2.4 **Export**
- Download clean.md and second-pass.md

### Done when

- Full loop works in the browser on a real annotated document with zero console errors
- After view always matches what the clean export produces

---

## Phase 3 — User layer + companion skill

**Goal:** Add your own suggestions and notes in the app, and generate annotated input with a Claude Code skill — the two-pass workflow runs end to end.

### Steps

3.1 **User annotations** — done
- Select text → floating menu: Comment / Delete / Replace / Insert-after; created as `@user`, edits born accepted (toggleable), comments pending so they export as markup
- Reply to any comment; replies export as adjacent `@user` comments and footnote suffixes
- Attach a note to a rejection (feeds the second-pass export)

3.2 **Companion Claude Code skill** — done
- `/annotate-md <file> [focus]` in `~/.claude/skills/annotate-md/` emits round-trip-safe CriticMarkup with `@llm` tags, writes `<base>.annotated.md`, honors second-pass rejections/replies

3.3 **Polish** — done
- Progress indicator in header; keyboard review (j/k/a/x/u/Esc); localStorage crash guard with Resume/Discard

### Done when

- A document goes: skill annotates → re-view review with own notes → second-pass export → skill re-annotates — without hand-editing any markup

---

## Backlog (unscheduled)

- Rich markdown rendering in the Corrections view (currently raw text with decorations)
- Side-by-side Before/After split view
- Multi-round history (seeing pass-1 decisions while reviewing pass 2)
- Pair an edit with its adjacent explanatory comment so one decision resolves both
- Whitespace tidy on export around rejected additions
- Caret-based insertion (Insert-after currently anchors to a selection's end)
