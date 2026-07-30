# re-view — Architecture

**Version:** 0.0.1
**Date:** 2026-07-25

---

## 1. Vision

re-view is a standalone, client-only webapp for the human half of an LLM editing loop. A Claude Code skill (or any tool) annotates a markdown document with suggested edits; re-view imports that file and lets the user review each suggestion — accept, reject, or comment — and layer on notes of their own. The result exports back to markdown, either as a clean final document or as an annotated second-pass document the LLM can iterate on.

Suggestions come in four types — deletion, addition, substitution (`{~~old~>new~~}`, atomic so accept/reject can't half-apply), and comment (optionally anchored to a `{==highlight==}`).

It is not an editor, not a diff tool for code, and not connected to any LLM. It has no backend, no accounts, no persistence beyond the browser session; a file goes in, a file comes out.

**Core principles:**
- P1. **Immutable source.** The imported markdown is never mutated; every change is a suggestion object layered over it.
- P2. **Views are projections.** Before / Corrections / After are pure functions of `source + suggestions`. No view holds its own copy of the text.
- P3. **The round-trip is the product.** Import and export must be lossless: parse → review → serialize must preserve every annotation and its provenance.

---

## 2. Tech Stack

| Layer | Choice | Rationale |
|-------|--------|-----------|
| Build | Vite | Fast dev loop, static output, zero config for a client-only SPA |
| UI | React 18 + TypeScript (strict) | Conventional, well-supported; TS catches range-math errors early |
| State | Single document store (React context or Zustand, decided at implementation) | One owner for `source + suggestions[]` |
| Markdown render | markdown-it or marked | Mature, token-stream access for weaving decorations |
| Annotation syntax | CriticMarkup (custom parser/serializer) | Plain-text, diff-friendly, trivial for a skill to emit; no maintained JS lib, so we own ~200 lines of parser |
| Tests | Vitest | Parser round-trip is the correctness core |

---

## 3. System Overview

```
 annotated.md ──▶ [Parser] ──▶ Document Store ◀── user actions
 (CriticMarkup)               source: string        (accept / reject /
                              suggestions: [...]     comment / edit)
                                    │
                    ┌───────────────┼───────────────┐
                    ▼               ▼               ▼
                 Before        Corrections        After
                 (source     (decorated view,   (accepted applied,
                  as-is)      margin comments)   [^n] footnotes)
                                    │
                              [Serializer]
                                    │
                    ┌───────────────┴───────────────┐
                    ▼                               ▼
              clean.md                     second-pass.md
         (accepted applied,          (accepted applied; rejections
          comments → footnotes)       + user notes kept as CriticMarkup)
```

---

## 4. Data Model

Source of truth is one object:

```ts
type Document = {
  source: string            // imported markdown, annotations stripped
  suggestions: Suggestion[]
}

type Suggestion = {
  id: string
  range: { from: number; to: number }   // offsets into source
  type: 'deletion' | 'addition' | 'substitution' | 'comment'
  payload: string                        // new text (addition/substitution) or comment body
  author?: string                        // from {>>@author: ...<<}; undefined = untagged, treated as LLM layer
  status: 'pending' | 'accepted' | 'rejected'
  note?: string                          // user's note on an LLM suggestion (e.g. rejection reason)
}
```

Persistence: none. State lives in memory; optionally mirrored to `localStorage` as a crash guard (Phase 2 decision).

---

## 5. Key Patterns

- **Parse-then-strip** — import splits the CriticMarkup file into a clean `source` string plus `suggestions[]` with offsets into that clean string. All downstream logic works on clean source + ranges.
- **Projection rendering** — each view is a function `(source, suggestions, filter) → VDOM`. Corrections shows all; After applies `status === 'accepted'` and materializes comments as footnotes.
- **Provenance by author tag** — `{>>@luz: ...<<}` style tags distinguish LLM layer from user layer; untagged annotations default to `llm` on import, user-created ones are tagged on export.

---

## 6. External Boundaries

- **In:** file import via drag-drop / file picker (browser `File` API). No network.
- **Out:** file download via Blob URL. No network.
- That's the entire boundary surface — no IPC, no server, no third-party calls.

---

## 7. Open Architectural Questions

- Whether the Corrections view renders markdown (rich) or shows raw source with decorations — rich is the goal, raw is the current implementation.
- `localStorage` crash guard: worth it, or does it create stale-state confusion?

---

## 8. Decisions

- **2026-07-25 — Suggestions as a data layer over an immutable source**: three views are projections of one state; buys accept/reject, undo, and drift-free views. Tradeoff: range bookkeeping when suggestions are applied.
- **2026-07-25 — CriticMarkup as interchange format**: plain text, one file travels, trivial for a skill to emit. Tradeoff accepted: we write and own the parser; no authorship in the base spec, so `@author:` prefix convention added.
- **2026-07-25 — Two export targets (clean + second-pass)**: the second-pass export preserves rejections and user notes so the LLM sees why suggestions failed. Tradeoff: serializer must handle partial application.
- **2026-07-25 — Standard markdown footnotes (`[^1]`)** for comments in the clean export: renders natively in most viewers.
- **2026-07-25 — Client-only, no LLM connection**: annotation happens upstream in a Claude Code skill; the webapp is purely the human review surface.
- **2026-07-25 — Plain React state, no store library**: one `Loaded` object in `App` (fileName, doc, warnings) with immutable updates; the doc is small and views derive everything. Revisit only if Phase 3 selection/undo outgrows it.
- **2026-07-30 — Rationale pairing as a derived view**: a point comment flush against an edit (parse-order adjacent, llm/untagged author) is that edit's rationale — rendered inside the edit's card with reply controls, dismissed when the edit is decided, restored on undo. Pairing is computed (`critic/pair.ts`), never stored, so the data model and round-trip are untouched. User replies on any dismissed comment still export to the second pass.
- **2026-07-25 — Sidebar as sticky scroll column**: cards stack in document order inside a viewport-height `position: sticky` column with its own overflow scroll; selection syncs the two panes via `scrollIntoView` (anchor click → sidebar scrolls to card, card click → document scrolls to anchor). Tradeoff: cards aren't vertically aligned with their anchors, but long reviews stay navigable and no position measurement is needed.
