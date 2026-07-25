# Shader Pipeline Cleanup — Proposal

## Why now

Our material library has grown to 412 shaders, and nobody
remembers which ones are safe to delete. Build times have increased 40% since March.[^1]

## Plan

1. Tag every shader with its last-referenced date.
2. Move unreferenced shaders to a quarantine folder[^2].[^3]
3. After two sprints, delete anything still quarantined.
4. Write the tagging script as a build step so the list stays current.

## Risks

The biggest risk[^4] is deleting a shader
referenced only by a seasonal event scene. 

We should ship this before the content freeze.

[^1]: replaced vague phrasing with the number from the build dashboard — please verify it
[^2]: check with Rob which drive this lives on before we move 100+ files
[^3]: "Try to" undermines the commitment
[^4]: name it explicitly in a heading or bold — this is the part reviewers will scan for
