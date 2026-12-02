# Describe a change

Status: built (2 December 2026), tested with a stand-in for Claude; not yet
tried against Claude. Added alongside the sketch reader (`docs/sketch-reader.md`).

## What it does

On the design screen, the user types a change in words ("a deeper roof
overhang at the front, and a smaller entrance for blue tits"). Claude answers
with new values for the design's settings, and the app applies them, with
Undo. Above it, a card names the template in use, what it is, and what it
cannot do yet.

## The rule: settings only, never new geometry

Claude can change only the settings the user could change by hand, each within
its slider's range. It cannot add, remove or reshape parts, because every part
of a template has hook-and-slide joints, an assembly order and checks worked
out for it. A request that needs a new part ("add a plinth to the bottom") is
answered as not possible, in plain words, and nothing changes. Claude is told
not to stand in an unrelated change for it.

Those requests are kept in the browser under "Asked for but not built yet".
They are the evidence for what to build next: an add-on part (a plinth, a
perch) or a new template.

## Settings

The eight main sliders, plus seven under "More settings" that the spec always
had but no slider showed: base edge, the roof overhang at the sides, front and
back, the side wall inset, and the hanging loop's width and hole. One list,
`src/app/controls/sliders.ts`, serves the sliders, Claude's request and the
reducer, so the three cannot disagree.

## How it is built

- `POST /api/describe-change` on the dev server, next to `/api/read-sketch`,
  with the same key handling (`server/claude.ts`).
- The browser sends the words, the template's description and every setting
  with its unit, range, meaning and current value.
- Claude Opus 5.5, structured output whose setting names are an enum of the
  real settings, effort `medium`, refusal fallbacks on.
- The app applies each change through the reducer (`src/app/describe.ts`), in
  slider order, and reports anything clamped or left unchanged.

## Open

- Building add-on parts, starting from what the wish list shows.
- Whether the wish list should be shared (it lives in one browser now).
