# Changelog

All notable changes to re-view. Follows [Keep a Changelog](https://keepachangelog.com/).

---

## [Unreleased]

---

## [0.4.0] — 2026-07-30

### Added
- Rationale pairing: a point comment flush against an edit renders inside that edit's sidebar card, with Agree/Reply on the rationale; deciding the edit consumes the rationale (no orphaned footnotes), undo restores it
- Agree button on standalone comment cards (one-click "agree" reply) — 0.3.4

### Changed
- User replies on dismissed comments now survive into the second-pass export as `{>>@user: ...<<}`
- Softer strikethrough on deletions; sidebar cards grow to content; "Export annotated" button label — 0.3.1–0.3.3

---

## [0.3.0] — 2026-07-25

Phases 1–3 complete: the two-pass review loop works end to end.

### Added
- Review UI: import (drag-drop / picker / bundled sample), Before / Corrections / After views, accept/reject with rejection notes, bulk actions, clean + second-pass downloads
- User layer: selection menu creates `@user` comments and edits (Comment / Delete / Replace / Insert-after); replies on comments export as adjacent `@user` comments and footnote suffixes
- Corrections sidebar: sticky, independently scrollable, two-way selection sync with the document
- Keyboard review: `j`/`k` navigate, `a` accept, `x` reject/dismiss, `u` undo, `Esc` deselect
- Crash guard: in-progress review mirrored to localStorage with Resume/Discard on the import screen
- Edge-case corpus sample (`retro-notes.annotated.md`): adjacent edits, multi-line deletion across a heading, annotation at offset 0, untagged comments
- Companion skill `/annotate` (in `~/.claude/skills/`) that emits round-trip-safe annotations

### Changed
- Sidebar cards stack in document order in their own scroll column (previously absolutely positioned level with anchors)

## [0.0.2] — 2026-07-25

### Added
- Public repo, README, GitHub Pages deploy workflow (test → build → deploy on push to main), live at https://hikarinessa.github.io/re-view/

## [0.0.1] — 2026-07-25

Initial scaffold: docs structure, CriticMarkup parser/exporters with round-trip test suite, Vite + React + TS app shell.
