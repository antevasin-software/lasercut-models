# Sketch to laser-cut: browser app plan

Written 2 December 2026. Companion to `docs/photo-to-lasercut-plan.md`, which covers the pipeline, the design spec, the joint library and the templates. This document covers how that becomes an app that runs in a web browser, including the pull-apart 3D view. Its build order replaces milestones 3 to 6 in the main plan.

## Decision in one line

Run the whole design tool in the browser, with the geometry generator written once in TypeScript and shared by the 3D view, the checks and the PDF export. The only thing that needs a server is reading the sketch with a vision model.

## Why everything in the browser

- **Instant feedback.** Moving a slider should redraw the model at once. That only works if the generator runs on the user's device, not on a server round trip.
- **One source of truth.** In the prototype the cut file came from a Python script and each 3D preview was a separate re-implementation in JavaScript. Two copies of the geometry will drift apart. In the app, the 3D view and the PDF must come from the same code, so what you see is exactly what gets cut.
- **Cheap to run.** A design tool that is just files in a browser needs no servers of its own for the core work.

The Python prototype (`reference/birdhouse.py`) is the reference to port from. It is about 300 lines with no dependencies, so the port is small. Running the Python itself in the browser is possible but slower to load and harder to connect to the 3D view, so porting is the better route.

## What the user sees

Four screens, in order:

1. **Start.** Upload a sketch or photo, or pick a template directly.
2. **Design.** The 3D model fills most of the screen, with a panel of sliders and options beside it (below it on a phone): width, proportions, roof pitch, hole size, sheet thickness, joint type.
3. **Check.** Any problems found, in plain words, each pointing at the part concerned. For example: "Entrance hole is 3 mm from the side-wall slot. Minimum is 6 mm."
4. **Export.** Enter the laser bed size, see the parts laid out on sheets, download the PDFs and the assembly instructions.

Design and Check can share one screen, with warnings shown as a badge that opens a list.

## The 3D view

This is the part already proven in the chat previews. Each flat panel outline is given thickness and placed at its position in the assembled object.

Three modes, switched by a control under the view:

- **Assembled.** Drag to rotate, pinch or scroll to zoom.
- **Pull apart.** A slider moves every part outward along its own direction, so you can see each piece and where it joins. This is the exploded view from the previews.
- **Assembly steps.** Next and Back buttons play the real build order one move at a time: this part goes in, then slides this way to lock. For hook-and-slide joints this is more useful than pull apart, because the order and the slide direction are what the builder needs to know. It uses the same assembly plan the collision check uses, so the animation cannot show a step that is physically impossible.

Also in the view:

- Tap a part to highlight it and show its name and size.
- Parts with a warning are tinted, so problems are visible on the model.
- A toggle to show the flat cut layout instead of the 3D model.

## How it is built

### Parts of the code

| Part | Job | Runs |
|---|---|---|
| Design spec | The numbers and choices that define a design (format in the main plan) | Browser |
| Templates | One per shape family; turns a spec into panels, joints and an assembly plan | Browser |
| Joint library | Hooks, slots, tabs; sized from thickness and kerf | Browser |
| Checks | Fit, clearances, collisions during assembly, balance point | Browser |
| 3D view | Draws panels, pull-apart and assembly-step modes | Browser |
| Layout | Packs parts onto sheets of the bed size | Browser |
| Export | Writes SVG and PDF, plus the instructions page | Browser |
| Sketch reader | Sends the image to a vision model, returns a draft spec | Server |
| Saved designs | Stores specs so a design can be reopened | Browser first, server later |

The key structure: the template produces one description of the object (panels in 3D, each with its outline, slots and position, plus the ordered assembly moves). The 3D view, the checks, the layout and the export all read that same description. Nothing downstream recalculates geometry.

### Technology

The specific choices are pinned in `docs/BUILD_BRIEF.md`. In outline:

- **Language:** TypeScript throughout, so the geometry code is checked for mistakes as it is written.
- **3D:** three.js, as used for the previews in the chat. It handles the extruded panels, lighting and touch rotation.
- **Interface:** a standard web framework for the sliders and screens. The geometry core must not depend on it.
- **PDF:** SVG is produced directly as text. PDF comes from a PDF-writing library running in the browser, with vector paths at true scale. To verify early: exact 1:1 scale, hairline stroke width and colours surviving into the laser software.
- **Sketch reader:** one small server function that holds the vision model's key and passes the image through. The key must never be in the browser.
- **Hosting:** static files plus that one function.

### Saving and sharing

A design is just its spec, a few hundred bytes of JSON. That allows three steps, each optional (1 and 2 built: docs/save-and-share.md):

1. Download and re-open a design file. No accounts needed.
2. A share link with the spec encoded in the address, so a design can be sent to someone.
3. Accounts and a saved-designs list, only if this becomes a product for other people.

## Build order

Each step gives something usable on its own.

1. **Port the generator.** The hook-and-slide birdhouse in TypeScript, producing the same SVG as the Python prototype. The Python output is the test: the two must match.
2. **3D view with sliders.** Assembled and pull-apart modes, driven by the ported generator. This is the first thing that feels like the app.
3. **Checks on screen.** The prototype's checks, shown as warnings.
4. **Export.** Bed size, sheet layout, PDF and SVG download.
5. **Cut a real one.** Before going further, cut the birdhouse from the app's own output and correct clearances. Add a small test piece (one hook, one slot) to every export.
6. **Assembly-step mode and the instructions page.**
7. **Second template** (flat-roof box or tray), to prove the structure is general and not a birdhouse with options.
8. **Sketch reader.** Upload an image, get a draft spec, land on the Design screen to correct it.
9. **Caravan template.**

Steps 1 to 4 need no server and no AI. The sketch reader comes late on purpose: it is the least risky part and the app is useful without it.

## Risks

- **Fit in real material.** Nothing has been cut yet. Step 5 exists to find out early.
- **Assembly logic per template.** Each template needs its own hook directions and locking order worked out by hand. This is the main cost of adding a template.
- **Phones.** 3D on a small screen with sliders is workable, as the chat previews showed, but the Design screen needs designing for touch first, not shrunk from desktop.
- **PDF details.** Laser software can be particular about stroke width, colour and scale. Test with the actual machine's software at step 4.

## Open questions

- Who uses it: only you, or customers who design and order? This decides accounts, saved designs, and how much the app must guard against bad input.
- Which laser and software will read the files, and its bed size and kerf.
- Whether the app should also hand the job to a cutting service, or stop at the download.
