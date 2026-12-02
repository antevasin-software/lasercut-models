This repo builds a browser app that turns a design spec into laser-cut panels.

- Read docs/BUILD_BRIEF.md before changing anything in src/core.
- src/core is pure TypeScript: no React, three.js or DOM imports.
- All lengths are millimetres. Outlines are closed and counter-clockwise.
- reference/ holds the Python prototype. Its output is the ground truth for step 1.
- Run `npm test` before finishing any change. Never loosen a geometry tolerance
  to make a test pass; find the cause.
- Do not change hook, slot or assembly-order rules without updating the brief.

## Docs

| Doc | What it is |
| --- | --- |
| docs/BUILD_BRIEF.md | The build brief: stack, layout, data model, build steps. Build from this. |
| docs/photo-to-lasercut-plan.md | Background: pipeline, joint findings, templates. |
| docs/photo-to-lasercut-browser-app.md | Background: screens, 3D view modes, build order. |
| docs/assembly-steps.md | Build step 6: steps check, steps view, instructions page. Built. |
| docs/sketch-reader.md | Build step 8: read a sketch or photo with Claude into a draft design. Built; needs an API key to use. |
| docs/describe-change.md | Describe a change in words; Claude sets the settings or says it is not possible. Built; settings only, never new parts. |
| docs/plinth-addon.md | The first add-on part: a plinth under the base, flush at the front and back. Built. |
| docs/perch-addon.md | The second add-on part: a perch hooked into a slot under the entrance. Built. |
| docs/tray-canopy-addons.md | Third and fourth add-ons: a rim round the porch, and a canopy over the entrance. Built. |
| docs/save-and-share.md | Save and open design files, share links, the design remembered in the browser. Built. |
| docs/deploy.md | Deploying: the production server (npm start), the passcode and limits on the Claude routes, Railway. Built. |
| docs/mono-box-template.md | Build step 7: the second template, single-slope roof, freestanding. Deferred: do not start without asking. |

## Running things

- Dev server: `npm run dev` on port 5180. `npm run dev:lan` also serves it to
  other devices on the network, for trying it on a phone.
- Type check: `npm run typecheck`. Tests: `npm test`.
- Production: `npm run build`, then `npm start` (server/prod.ts, on `PORT` or 8080).
  There the Claude routes need `CLAUDE_PASSCODE` as well as the key; see docs/deploy.md.
- The sketch reader and "describe a change" need `ANTHROPIC_API_KEY` in `.env.local` (see `.env.example`);
  restart the dev server after adding it. The key stays on the server. Tests
  use a stand-in for Claude; a real call costs money, so ask before making one.
- tests/fixtures/*.svg are the prototype's output for the step 1 comparison
  settings. Regenerate with `sh scripts/make-fixtures.sh` (needs Docker).
- Python is not installed on the desktop; run the prototype in Docker, e.g.
  `MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W)/reference:/ref" -w /ref python:3.12-slim python check.py`
