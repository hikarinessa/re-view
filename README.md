# re-view

Review LLM-suggested edits on markdown documents. Import a file annotated with [CriticMarkup](https://github.com/CriticMarkup/CriticMarkup-toolkit), accept or reject each suggestion, reply to comments, add edits of your own — then export either a clean final document or an annotated one that goes back to the LLM for a second pass.

**Live:** https://hikarinessa.github.io/re-view/

## The loop

1. An LLM (e.g. a Claude Code skill) reviews your markdown and emits suggestions as CriticMarkup:
   `{--delete--}` `{++add++}` `{~~old~>new~~}` `{==highlight==}{>>comment<<}`, with `{>>@author: ...<<}` for provenance.
2. Import that file. Review in three views: **Before** (untouched), **Corrections** (decorated text + card sidebar), **After** (your decisions applied, comments as `[^n]` footnotes).
3. Accept/reject edits (rejections take a note), dismiss or reply to comments, select text to add your own `@user` suggestions.
4. Export:
   - **Clean** — accepted edits applied, surviving comments as footnotes. The final document.
   - **Second pass** — accepted edits applied silently; pending markup, rejections (with your notes), and replies preserved as annotations for the next LLM round.

Everything runs client-side. No server, no accounts; a file goes in, a file comes out.

## Development

```bash
npm install
npm run dev        # Vite dev server
npm test           # Vitest — parser/exporter round-trip suite
npm run typecheck  # tsc --noEmit
npm run build      # production build to dist/
```

The correctness core is `src/critic/`: `parse.ts` splits an annotated file into clean source + suggestion objects, `export.ts` produces both export flavors. Every file in `samples/*.annotated.md` is automatically tested for a lossless parse → serialize round-trip.
