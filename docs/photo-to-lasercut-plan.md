# Sketch to laser-cut: plan

Written 28 November 2026. Status: one working prototype generator (a hanging birdhouse), nothing physically cut yet.

## What we're building

A tool that takes a sketch or photo of an object and produces the PDF files a laser cutter needs to make it from flat sheet material, with joints that hold it together.

The starting case is a hanging birdhouse in 4 mm plywood, assembled without glue using hook-and-slide connectors, in the style of a commercial caravan-shaped birdhouse kit we are using as the reference for look and construction.

## The core idea

The sketch does not define the geometry. It chooses a design and its proportions. The software then builds exact geometry from a short list of numbers.

A sketch or photo cannot supply real dimensions, material thickness, or how the joints work. So the pipeline uses the image for what it is good at (what kind of object, what proportions, which features) and asks the user for the rest.

## Pipeline

1. **Sketch in.** A photo of a paper drawing, a product photo, or a rough drawing made in the app.
2. **Sketch to spec.** A vision model reads the image and fills in a design spec (format below): shape family, proportions, features. The user adds one real measurement, sheet thickness, and joint type.
3. **Preview and adjust.** A rotatable 3D model with sliders for the numbers and a pull-apart view. Wrong guesses get corrected here, before any material is used.
4. **Generate panels.** The spec becomes flat panels with joints, plus an assembly order.
5. **Check.** Automatic tests that every tab meets its slot and that the parts can physically be assembled in the stated order.
6. **Lay out and export.** Panels are packed onto sheets sized to the laser bed and written as one PDF page per sheet at 1:1.

Steps 2, 3 and 6 are routine engineering. Step 4 is the hard part, and step 5 is what makes step 4 trustworthy.

## Design spec

The spec is the contract between the sketch-reading step and the generator. Everything downstream is driven by it. Example for the birdhouse as currently drawn:

```json
{
  "template": "gabled_box",
  "material": { "thickness_mm": 4.0, "kerf_mm": 0.1 },
  "size": { "width_mm": 150, "depth_ratio": 0.9, "wall_ratio": 1.1 },
  "roof": { "pitch_deg": 40, "eave_overhang_mm": 20, "front_overhang_mm": 20, "back_overhang_mm": 10 },
  "base": { "margin_mm": 10, "porch_mm": 60 },
  "features": [
    { "type": "round_hole", "panel": "front", "diameter_mm": 64, "height_ratio": 0.65 },
    { "type": "hanging_loop", "position": "balance_point", "width_mm": 30, "hole_mm": 14 }
  ],
  "joints": "hook_and_slide",
  "sheet": { "bed_width_mm": null, "bed_height_mm": null }
}
```

Rules for the spec:

- Proportions are ratios of one real measurement, so the vision model never has to guess millimetres.
- Material thickness and kerf are measured by the user, not assumed. Nominal 3 or 4 mm ply varies by a few tenths.
- Decorative detail (engraved planks, paint, accessories) lives in a separate layer and never affects structure.

The TypeScript form of this spec, which the app is built against, is in `docs/BUILD_BRIEF.md`.

## Joint library

What we tried on the birdhouse, and what we found:

| Joint | Glue | Loose parts | Findings |
|---|---|---|---|
| Finger joints, glued | Yes | No | Simplest and strongest. Not acceptable for this product because it must be glue-free. |
| Push-through tabs with wedge keys | No | 16 wedges | Mechanically sound, rejected as too complicated to assemble. |
| Press-fit finger joints | No | No | Simple, but relies on friction, so it depends heavily on exact thickness and kerf and can loosen outdoors. |
| Snap tabs (split prongs with barbs) | No | No | Prongs bend close to the limit of thin ply. Risk of cracking. |
| Hook and slide | No | No | Current choice. Nothing bends, tolerant of kerf. Needs a planned assembly order. Believed to be what the reference product uses, though that is inferred from one photo. |

### What hook-and-slide demands of the generator

A hook passes through a slot longer than its neck, then the panel slides so the hook's overhang sits behind solid wood. This has consequences the generator must handle:

- Every hook on a panel must slide in the same direction.
- Something must stop each slide reversing. Either the next part in the build order blocks it, or gravity holds it.
- The last lock in the chain has to be gravity or a blocking part, otherwise the whole assembly can be undone by reversing one slide.
- A sliding panel must not collide with anything while it moves. On the birdhouse this forced an overlapped ridge and left a small open slot each side of the hanging loop.

The birdhouse solution, which is the pattern to generalise:

1. Sides held 6 mm high; front and back pushed onto the sides' end hooks, trapping the ridge beam.
2. That assembly lowered onto the base; hooks under the front and back pass through.
3. Base slid sideways 6 mm; it now hangs on those hooks.
4. Sides pushed down 6 mm; their hooks lock and plain tabs under them drop into the base, so the base cannot slide back.
5. Right roof on and slid down the slope, then left roof. The roof stops the sides lifting; gravity keeps the roof down.

## Generator architecture

- **Panels in 3D.** Each part is a flat outline plus a position and orientation in space. This is how the prototype already works and is what makes checking possible.
- **Joint rules.** Where two panels meet, a rule adds the tab or hook to one and the matching slot to the other. Dimensions come from thickness, kerf and joint type.
- **Assembly plan.** An ordered list of moves (insert, slide) with the direction of each. Used for the instructions and for the collision check.
- **Flatten.** Each panel's 2D outline, slots and holes become the cut paths.

## Checks

Run automatically on every generated design. The prototype already does these:

- Outlines are closed and do not cross themselves.
- Every slot and hole keeps a minimum distance of solid wood from any edge.
- Every hook head fits through its slot in the insert position.
- In the locked position, the neck seats at the slot end and the overhang lands behind solid wood.
- Sliding parts do not collide with other parts during their move.
- The hanging point is at the centre of mass so the object hangs level.

To add: a strength check on the load path from the hanging point, and a minimum-feature-size check for the chosen material.

## Layout and export

- Pack panels onto sheets no larger than the laser bed, with a gap between parts.
- One PDF page per sheet at 1:1 scale, also available as SVG.
- Hairline strokes. One colour per operation: red for cut, blue for labels or engraving.
- Labels on each part, and a parts list with the assembly steps as a separate page.

The prototype currently packs everything into one area of about 490 by 549 mm. Splitting into sheets is waiting on the bed size.

## Sketch input options

| Option | Good for | Limits |
|---|---|---|
| Photo of a paper sketch or product | Fast concept capture | Loose; needs the adjust step |
| Drawing in the app over a template | Proportions and feature placement | Only works within a template |
| Arranging panels in a 3D editor | Shapes with no template | Most work to build and to use |

Recommended: start with photo input feeding a template, corrected with sliders. Add the 3D editor only when templates stop being enough.

## Stages

### Stage one: templates

A library of shape families, each a parametric script like the birdhouse. The sketch selects a template and fills in its numbers.

First templates:

1. **Gabled box** (the birdhouse). Exists as a prototype.
2. **Flat or single-slope roof box.** Small change from the gabled box; tests that roof handling is general.
3. **Open tray or planter.** No roof; tests the base and corner joints alone.
4. **Curved-wall body** (the caravan). Walls with a curved profile and cross panels between them. Different enough to need its own template, and the real target.

Reliable and quick to reach a usable product, but limited to templated shapes.

### Stage two: free shapes

The user arranges flat panels in 3D and the software works out joints and assembly order itself. The hard problem is solving the assembly order automatically: choosing hook directions and a locking sequence for an arbitrary set of panels. The stage one templates supply worked examples of that logic.

## Milestones

1. Cut the prototype birdhouse and record what does not fit. Everything so far is checked in geometry only.
2. Tune kerf and clearances from that cut; add a small test-piece sheet (one hook, one slot) to cut before any full job.
3. Move the generator to read the design spec instead of command-line options.
4. Split layout into sheets for the real bed size; add the instructions page.
5. Build the preview with sliders as the first piece of the app.
6. Add the sketch-reading step.
7. Second and third templates.
8. Caravan template.

Milestones 3 to 6 are replaced by the build order in `docs/photo-to-lasercut-browser-app.md`.

## Open questions

- Laser bed size, and the laser's measured kerf in 4 mm ply.
- Is the open slot each side of the hanging loop acceptable, or does the roof need a ridge cap?
- Is the 64 mm entrance decorative, or should hole sizes follow nest-box guidance for particular birds?
- How the reference product's connectors actually work. We have inferred hooks from one photo; handling a real kit would settle it.
- Whether this is for own use or a product for others, which decides how much the app needs to guard against bad input.
- Decorative layer: engraving, paint guides and accessories are deliberately out of scope so far.

## Files so far

`reference/birdhouse.py` is the hook-and-slide generator. It writes an SVG; `reference/check.py` proves its geometry.
