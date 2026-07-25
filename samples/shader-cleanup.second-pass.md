# Shader Pipeline Cleanup — Proposal

## Why now

Our material library has grown to 412 shaders, and nobody
remembers which ones are safe to delete. Build times have increased 40% since March.{>>@llm: replaced vague phrasing with the number from the build dashboard — please verify it<<}

## Plan

1. Tag every shader with its last-referenced date.
2. Move unreferenced shaders to a {==quarantine folder==}{>>@luz: check with Rob which drive this lives on before we move 100+ files<<}.{>>@llm: "Try to" undermines the commitment<<}
3. After two sprints, delete anything still quarantined.
4. Write the tagging script as a build step so the list stays current.

## Risks

The {==biggest risk==}{>>@llm: name it explicitly in a heading or bold — this is the part reviewers will scan for<<} is deleting a shader
referenced only by a seasonal event scene. {>>@user: rejected addition "We will grep event configs before each deletion batch." — CI already greps event configs on every deletion PR — redundant<<}

We should ship this before the content freeze.
