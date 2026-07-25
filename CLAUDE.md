# re-view — Context for AI Assistants

A standalone webapp for reviewing LLM-suggested edits on markdown documents: import an annotated MD, accept/reject each suggestion, add your own notes, export for a second pass. Vite + React + TypeScript, client-only, no backend.

## Key Documents

- `docs/ARCHITECTURE.md` — Vision, principles, tech stack, system overview
- `docs/DEPENDENCIES.md` — External packages, versions, rationale, gotchas
- `docs/DEVPLAN.md` — Phased roadmap with milestones
- `docs/TODO.md` — Immediate tasks and side tasks not yet promoted
- `docs/CHANGELOG.md` — Version history
- `docs/DEBT.md` — Technical debt tracker (open + resolved)
- `docs/LEARNINGS.md` — Gotchas (long tail), project memory, non-obvious findings
- `docs/ISSUES.md` — Issue workflow, labels, priority scheme

## Current Status

- **Phase:** Phase 2 (review UI) built — import, three views, accept/reject with rejection notes, bulk actions, both exports. Open: real-document corpus for Phase 1's done-criterion; Phase 3 (user annotations in-app + companion skill)
- **Version:** 0.0.1

## Project Structure

```
src/
  types.ts               Suggestion / ReviewDoc / ParseResult types (~40 lines)
  critic/
    parse.ts             CriticMarkup → source + suggestions[] (~90 lines)
    export.ts            cleanExport + secondPassExport via splice-op renderer (~140 lines)
    segment.ts           source → ordered render segments for the views (~35 lines)
    *.test.ts            round-trip identity, offsets, exports, segmentation, samples corpus
  components/
    ImportScreen.tsx     dropzone + file picker + bundled sample loader
    CorrectionsView.tsx  decorated text + measured margin cards with accept/reject (~200 lines)
    PlainView.tsx        Before/After as plain text
  App.tsx                state owner (Loaded = fileName/doc/warnings), header, exports
  index.css              full styling; paper/sheet layout, annotation + card colors
samples/                 *.annotated.md auto-tested for lossless round-trip
```

## Architecture Essentials

Core patterns Claude must know on every turn. Keep brief — full detail in `docs/ARCHITECTURE.md`.

- **One source, one suggestion list.** The imported markdown is immutable. All suggestions live in a separate list of objects (range, type, author, status). Never store multiple versions of the document.
- **Views are projections.** Before / Corrections / After are pure renders of `source + suggestions`; they can never drift apart.
- **CriticMarkup is the interchange format.** `{--del--}` `{++add++}` `{~~old~>new~~}` `{==highlight==}` `{>>comment<<}`, with `{>>@author: ...<<}` for provenance. Parse on import, serialize on export.
- **Two exports.** Clean (accepted applied, comments as `[^1]` footnotes) and Second-pass (accepted applied, rejections + user notes preserved as annotations for the next LLM round).

## Conventions

- **Code style:** idiomatic React function components + hooks; TypeScript strict mode.
- **State ownership:** a single document store owns `source` + `suggestions[]`; components derive, never copy.
- **Error handling:** parse errors surface to the user with line context; never silently drop an annotation.
- **Commit hygiene:** one logical change per commit; imperative mood; what + why.
- **Testing:** Vitest on the parser/serializer round-trip first — that's the correctness core. UI tested manually until Phase 2.

## Build & Run

```bash
npm run dev        # Vite dev server
npm test           # Vitest
npm run typecheck  # tsc --noEmit
```

## Critical Gotchas

Only must-know-every-session items live here. Long tail lives in `docs/LEARNINGS.md`.

- Suggestion ranges are offsets into the *source* markdown, not the rendered HTML — any range math happens pre-render.
