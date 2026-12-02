# Sketch reader (build step 8)

Status: built (2 December 2026), not yet tried against Claude: no API key on this machine yet. Step 8 of the build order in
`docs/photo-to-lasercut-browser-app.md`, started ahead of the second template
(deferred) because there is no laser bed yet to cut with.

## What it does

A photo of a paper sketch, a product photo or a drawing goes in. Claude reads
it and returns a draft design: which shape it is and its proportions. The app
applies the draft to the design screen, where the user corrects it with the
sliders. The sketch never sets the real size: the user enters the width,
because a drawing has no scale.

With only the gabled box built, the reader fills in the gabled box's settings,
including the add-on parts it sees (plinth, perch, canopy, tray: added 2 December
2026, as `parts` in the reply), and lists anything in the image the app cannot
build yet (a flat roof, a second storey, a chimney), so the user knows what was
left out. A part that cannot go on (a perch with no entrance, a tray on a short
porch) is left out with a note saying why. A reading replaces the whole design,
so parts it does not see are taken off. When more
templates exist, the reader chooses between them.

## How it is built

- **Model:** Claude Opus 5.5 (`claude-opus-5-5`) through the official
  TypeScript SDK, `@anthropic-ai/sdk`. One request per image, with the reply
  constrained to a JSON schema (structured outputs), so it always parses.
  Effort `medium`. Server-side refusal fallbacks are on (`fallbacks: "default"`).
- **Key stays on the server.** The browser never sees the API key. In
  development the request goes to `/api/read-sketch`, a route the Vite dev
  server adds; the key comes from `ANTHROPIC_API_KEY` in `.env.local` (not
  committed). The handler is a plain function, so the same code can run as a
  hosted function later. Where to host it is not decided.
- **Image in.** The browser shrinks the image to at most 1568 px on the long
  side and sends it as JPEG, to keep requests small and quick.
- **Shared contract.** The reading's type, its JSON schema and its validation
  live in `src/core/sketchReading.ts`, used by both the server and the app.
- **Applying it.** The app turns the reading into slider values, clamped to
  each slider's range, and says what it changed.

## Done when

- A photo or drawing can be chosen (camera on a phone), shown, and read.
- The reading sets the depth, wall height, roof pitch, entrance and porch,
  keeps the user's width, and lands on the design screen.
- The app shows what Claude saw, what it set, and what it could not build.
- Errors (no key, network, a refusal, an unreadable image) are shown in plain
  words, and the design is left as it was.
- Tests cover the schema validation, the mapping to sliders, and the handler
  with a stand-in for Claude. A live call is made only with a key and the
  user's go-ahead, since it costs money.

## Open

- Hosting for the function (and so who pays for calls once others use it).
- Whether readings should be kept, to improve the prompt against real sketches.
