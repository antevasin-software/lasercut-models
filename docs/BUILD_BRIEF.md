# Sketch to laser-cut: build brief

Written 2 December 2026. This is the document to build from.

Status: approved. Steps 1 to 4 built (2 December 2026), and step 6 of the browser app plan (docs/assembly-steps.md). The app still to be tried on a real phone. Still to do: enter the real bed size, cut the test piece, then cut one house. The second template (docs/mono-box-template.md) is deferred. Step 8, the sketch reader (docs/sketch-reader.md), is built and needs an API key to use, as does "describe a change" (docs/describe-change.md). Built since: four add-on parts, a plinth (docs/plinth-addon.md), a perch (docs/perch-addon.md), a tray and a canopy (docs/tray-canopy-addons.md), which the sketch reader also reads, and saving and sharing designs (docs/save-and-share.md). The loop is placed from the cut parts, allowing for seed in a tray.

Background reading, in this repository:

- `docs/photo-to-lasercut-plan.md`: the idea, pipeline, joint findings, templates.
- `docs/photo-to-lasercut-browser-app.md`: screens, 3D view modes, build order.
- `reference/birdhouse.py`: the working Python prototype.
- `reference/check.py`: the checks that prove the prototype's geometry.

## What version 0.1 is

A web page where you adjust a hook-and-slide birdhouse with sliders, see it in 3D, pull it apart, read any warnings, and download cut files sized for your laser bed.

No sketch reading, no accounts, no server, one shape. Everything runs in the browser.

The app is for animal houses in general, not only birdhouses. The hanging birdhouse is the first design because a working prototype exists. Keep names in `src/core` generic (the template is a gabled box), and treat birdhouse features such as the hanging loop, the front entrance and the balance point as options, not as fixed parts of every design.

Nothing has been physically cut yet. The geometry is checked by calculation only, so treat first cuts as tests.

## Technology, decided

| Need | Choice | Why |
|---|---|---|
| Language | TypeScript, strict mode | Geometry code is all numbers; the compiler catches unit and shape mistakes |
| Build tool | Vite | Standard for a browser-only app, fast reloads |
| Interface | React 19 | Largest ecosystem, and the 3D library below is built for it |
| 3D | three.js through `@react-three/fiber` 9 and `@react-three/drei` 10 | The chat previews already used three.js; these wrap it so the model redraws when the design changes, and supply touch rotate and zoom |
| Tests | Vitest 5 | Same toolchain as Vite; needs Node 22.12 or newer |
| PDF | jsPDF, using its vector drawing calls with units set to mm | Draws lines and circles directly at true scale; no SVG-to-PDF conversion step to go wrong |
| SVG | Written directly as text | It is just polygons and circles |
| State | React `useReducer` holding the design spec | One small object; no state library needed |
| Styling | Plain CSS | Four screens; a CSS framework adds nothing yet |
| Packages | npm | Default |
| Hosting | Static files | No server until the sketch reader |

Use the latest stable release of each at setup. The major versions above are the ones current on the date of this brief and are known to work together. Do not add other dependencies without a reason written in the pull request.

## Repository layout

```
docs/                     plans and this brief
reference/                birdhouse.py and check.py, the Python prototype
src/
  core/                   pure TypeScript, no React, no three.js, no browser APIs
    types.ts              the data model below
    vec.ts                small 2D and 3D vector helpers
    joints/hook.ts        hook outline and matching slot
    templates/gabledBox.ts  spec in, model out
    checks/               one file per check
    layout/pack.ts        parts onto sheets
    export/svg.ts
    export/pdf.ts
  app/
    App.tsx
    state.ts              reducer for the design spec
    view3d/               canvas, panel meshes, pull-apart
    controls/             sliders and options
    screens/              design, export
tests/                    mirrors src/core
```

The one structural rule: nothing in `src/core` may import from React, three.js or the DOM. The core takes a spec and returns plain data. That is what lets the 3D view, the checks and the export all agree, and what lets the tests run without a browser.

## Data model

These types are the contract. Build them first.

```ts
// All lengths in millimetres. Angles in degrees.
export type Pt = [number, number];
export type Vec3 = [number, number, number];

// ---------- what the user designs ----------

export interface DesignSpec {
  version: 1;
  material: { thickness: number; kerf: number };
  joints: 'hook';                     // more joint types later
  bodies: Body[];                     // 0.1 supports exactly one
  features: Feature[];
  addOns: AddOn[];                    // 0.1 supports none
  sheet: { width: number; height: number; gap: number };
}

export interface Body {
  id: string;
  width: number;                      // the one real measurement
  depthRatio: number;                 // depth = width * depthRatio
  wallRatio: number;                  // wall height = width * wallRatio
  sideInset: number;                  // side walls sit in from the front panel edge
  base: { margin: number; porch: number };
  roof: Roof;
  floors: number[];                   // heights of internal floors, as ratios of wall height
  attachTo?: { body: string; face: Face; offset: number };   // for a lean-to
}

export type Roof =
  | { kind: 'gable'; pitch: number; eave: number; front: number; back: number }
  | { kind: 'mono'; pitch: number; eave: number; front: number; back: number }
  | { kind: 'flat'; overhang: number }
  | { kind: 'gambrel'; lowerPitch: number; upperPitch: number; breakRatio: number;
      eave: number; front: number; back: number };

export type Face = 'front' | 'back' | 'left' | 'right';

export type Feature =
  | { kind: 'roundHole'; body: string; face: Face; diameter: number; heightRatio: number }
  | { kind: 'hangingLoop'; body: string; width: number; hole: number };

export type AddOn =
  | { kind: 'canopy'; body: string; depth: number }    // built: docs/tray-canopy-addons.md
  | { kind: 'tray'; body: string; rim: number; fill?: number }   // built: docs/tray-canopy-addons.md; fill: seed allowed for, 0 to 1
  | { kind: 'perch'; body: string; length: number }     // built: docs/perch-addon.md
  | { kind: 'plinth'; body: string; height: number };   // built: docs/plinth-addon.md

// ---------- what the generator produces ----------

export interface Panel {
  id: string;
  name: string;                       // shown in the app and engraved on the part
  outline: Pt[];                      // closed, counter-clockwise, in the panel's own plane
  holes: Pt[][];                      // slots
  circles: { c: Pt; r: number }[];
  // Where the panel sits when assembled. A point (u, v) on the panel at depth w (0..1
  // through the thickness) is at origin + a*u + b*v + c*thickness*w.
  frame: { origin: Vec3; a: Vec3; b: Vec3; c: Vec3 };
  explodeDir: Vec3;                   // direction for the pull-apart view
}

export interface Hook {
  carrier: string;                    // panel the hook is cut on
  receiver: string;                   // panel with the slot
  neckCentre: Pt;                     // on the carrier, at the shoulder line
  outward: Pt;                        // unit vector, out of the carrier's edge
  overhangDir: Pt;                    // unit vector, the way the head points
  overhang: number;                   // also the slide distance
}

export interface AssemblyStep {
  label: string;                      // plain words, used in the instructions
  panels: string[];                   // parts that move in this step
  kind: 'place' | 'insert' | 'slide';   // place: put in position, no move (distance 0)
  direction: Vec3;                    // unit vector in assembled space
  distance: number;
}

export interface Warning {
  severity: 'error' | 'caution';
  message: string;                    // plain words, with numbers
  panels: string[];                   // parts to tint in the 3D view
}

export interface Model {
  panels: Panel[];
  hooks: Hook[];
  steps: AssemblyStep[];
  hangPoint: Vec3;
}
```

In 0.1, `generate(spec)` supports one body with a `gable` roof, no floors, no add-ons, and the two features above. For anything else it throws a clear "not supported yet" error. The wider types exist now so the two-storey lean-to and the barn can be added without reshaping everything.

Coordinates in assembled space, matching the prototype: x across the width with 0 on the centre line, y from front to back with 0 at the outer face of the front wall, z up with 0 at the top face of the base.

## Design facts to carry over exactly

These were worked out the hard way in the prototype. The port must reproduce them.

**Hook.** An L shape: a neck 8 mm wide passing through the panel, and a head 5 mm tall that overhangs the neck on one side. Overhang is 6 mm for walls and base, 4 mm for the roof. There is 0.2 mm of slack between the head and the panel face. Head corners are chamfered 1.5 mm.

**Slot.** As long as the whole head plus 0.3 mm, and 0.1 mm wider than the sheet. The slot starts at the neck's overhang-side end and extends away from the overhang. The head goes in at the far end; the neck then slides to the overhang end.

**Where the hooks are and which way they point.**

- Side walls: two hooks at each end, through the front and back panels, pointing down.
- Front and back: two hooks on the bottom edge, through the base, both pointing the same way across the width.
- Gables: one hook on each roof slope, through the roof panel, pointing up the slope.
- Side walls also have two plain tabs on the bottom edge that drop into plain slots in the base.

**Assembly order.** Each step locks the one before.

1. Hold both sides 6 mm high. Push the front and back onto their end hooks, trapping the ridge beam between the gables.
2. Lower onto the base so the hooks under the front and back pass through.
3. Slide the base sideways 6 mm.
4. Push both sides down 6 mm. Their hooks lock; their bottom tabs enter the base and stop it sliding back.
5. Right roof on, slide 4 mm down the slope. Left roof the same.

The roof stops the sides lifting (they sit 0.5 mm under it), and gravity keeps the roof down.

**Ridge.** The two roof panels are different. The right one stops just short of the peak. The left one runs past the peak and laps over it. This is what lets the second panel go on without hitting the first.

**Hanging loop.** A ridge beam runs front to back, with a tenon through a closed slot in each gable, so the weight is carried by the gables. The loop rises through a notch in both roof panels. Each notch is 4 mm longer than the loop needs, so the roof can slide past it. That leaves a slot of about 4 by 31 mm each side of the loop. Known compromise.

**Plinth (optional add-on, docs/plinth-addon.md).** Four strips under the base. The plinth sides hook up through the base and slide 6 mm towards the back; the plinth front and back go onto hooks at the sides' ends and slide 6 mm down, held by gravity, and then block the sides from sliding back. This happens with the base on its own, before the walls are lowered onto it; the plinth slides sideways with the base.

**Perch (optional add-on, docs/perch-addon.md).** A strip on edge under the entrance hole, hooked through a slot in the front wall with the head pointing down. It goes in from outside 6 mm high and slides 6 mm down, held by gravity. It goes on last, after the roof.

**Tray and canopy (optional add-ons, docs/tray-canopy-addons.md).** The tray is a rim on the porch: its sides hook down through the porch and slide 6 mm towards the house; its front goes onto hooks at the sides' front ends and slides 6 mm down, held by gravity, while plain tabs under it drop into the porch. The canopy is a plate on two brackets beside the entrance: the brackets hook into the front wall and slide 6 mm down, as the perch does, and the plate is laid on over a tab on each. Order after the roof: canopy, tray, perch.

**Balance.** The loop sits at the front-to-back centre of mass, not the centre of the house, because the porch and front overhang shift the weight forward. The app works that out from the parts as they will be cut (`src/core/massCentre.ts`): every outline, hook, tab, slot and hole, and every add-on, with no formula to keep up to date per part. As the loop is itself part of the weight, it starts from the prototype's estimate and repeats until the loop stops moving. The prototype's simpler area formulas are kept as `deriveGabledBox(spec, 'prototype')`; they put the loop at most about 0.2 mm from the cut-parts answer, so the default loop is at 62.7 mm, not the prototype's 62.6. With a tray, the seed allowed for (the Seed in tray setting, 0 to 100% of the tray filled to the rim, 100% for a new tray) is counted as a weight on the tray floor, and the loop goes where the house tilts by the same angle empty as full, the least it can tilt either way; a check warns past 5° (docs/tray-canopy-addons.md). Nothing counts a nest or a bird, or the base bending.

## Build steps and what "done" means

### 1. Port the generator

Write `generate(spec): Model` and `exportSvg(model, sheet): string`.

Done when:

- For the default design, every point in the TypeScript output matches the Python prototype's SVG to within 0.01 mm. Produce the reference with `python3 reference/birdhouse.py --out reference.svg`.
- The same holds for at least three other settings: width 120 and 200, thickness 3 and 6, pitch 30 and 45.
- Since the balance point is worked out from the cut parts (see Balance), this comparison uses `generate(spec, 'prototype')`, which places the loop with the prototype's formula. Nothing else differs.
- Every check in `reference/check.py` exists as a Vitest test and passes.

### 2. 3D view with sliders

Each panel's outline is extruded to the sheet thickness and placed using its `frame`. Sliders edit the spec; the model regenerates on every change.

Done when:

- Drag rotates, pinch or scroll zooms, on desktop and on a phone.
- A pull-apart slider moves each panel along its `explodeDir`.
- Moving any slider redraws without a visible pause.
- On a phone-width screen the model sits above the controls and both are usable with a thumb.

### 3. Checks on screen

Done when:

- Each check returns `Warning[]` in plain words with the numbers in it.
- Warnings show as a count on the design screen and open to a list.
- Panels named in a warning are tinted in the 3D view.
- Export is blocked while any `error` exists, and says why.

### 4. Export

Done when:

- The user enters bed width and height; parts are packed onto as many sheets as needed and shown before download.
- A part larger than the bed produces an error naming the part.
- PDF has one page per sheet, page size equal to the bed, drawn at 1:1 in mm. Measured in a PDF viewer, a 150 mm part is 150 mm.
- Cut lines are red, labels are blue, stroke width is a setting with the prototype's 0.1 mm as default.
- SVG download offers the same sheets.
- Every export includes a small test piece: one hook and one slot, to cut first.

Stop here and cut one before building further.

## Starter for CLAUDE.md

```
This repo builds a browser app that turns a design spec into laser-cut panels.

- Read docs/BUILD_BRIEF.md before changing anything in src/core.
- src/core is pure TypeScript: no React, three.js or DOM imports.
- All lengths are millimetres. Outlines are closed and counter-clockwise.
- reference/ holds the Python prototype. Its output is the ground truth for step 1.
- Run `npm test` before finishing any change. Never loosen a geometry tolerance
  to make a test pass; find the cause.
- Do not change hook, slot or assembly-order rules without updating the brief.
```

## Not in 0.1

Sketch reading, saved designs, accounts, assembly-step animation, instructions page, any second shape, add-ons, engraving and decoration, ordering from a cutting service.

## Open questions

- Laser bed size and measured kerf in 4 mm ply. Needed to cut, not to build.
- Whether the slot each side of the loop needs a ridge cap.
- Whether this is for personal use or for customers. Decides what follows 0.1.
- How the hook sizes scale for larger houses and thicker sheet. The prototype fixes the hook overhang at 6 mm, the roof hook at 52.5 mm from the peak, the wood above the ridge-beam slot at 12 mm, and the loop size. At 6 mm thickness the overhang no longer exceeds the thickness, so the raised side walls would still sit in the base slots and the prototype's own check fails. Likely fix: overhang at least thickness plus 2 mm. Decide after the first test cut, and update the hook rules above when it is decided.
