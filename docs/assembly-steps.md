# Assembly steps and instructions (build step 6)

Status: built (2 December 2026). Step 6 of the build order in
`docs/photo-to-lasercut-browser-app.md`. Comes before the second template
(`docs/mono-box-template.md`) by decision of 2 December 2026.

## What it adds

1. **A check that the assembly steps are possible.** The model has carried a
   list of steps since build step 1, but nothing has checked it. A new check
   replays the steps and, for every hook, follows how its two parts move
   relative to each other. Each hook must start clear of its slot, go straight
   in along its outward direction until the head is through, then slide the
   overhang distance to lock, and end locked. Anything else is an error, so
   the steps view can never show a move the hooks do not allow.
2. **A steps mode in the 3D view.** A control under the view switches between
   Assembled, Pull apart and Steps. In Steps, Back and Next walk the build
   order one move at a time: the step's words, the parts that move highlighted,
   and the move animated from where they start to where they end.
3. **An instructions page.** The parts list (name, size, which sheet) and the
   numbered steps, readable on screen and printable, and as an A4 PDF from the
   export screen next to the cut files.

## Change to the data model

`AssemblyStep.kind` gains `'place'`: a step that puts parts in position without
moving them through anything, such as "hold the two sides up" or "lay the base
flat". Without it the view cannot tell when the side walls and the base first
appear, because no step moves them until later. A `'place'` step has distance 0.
The brief's data model is updated to match.

How the view and the check read the steps: a part appears at the first step
that names it. Its offset from its assembled place at the start of step k is
minus the sum of `direction * distance` over the steps from k onwards that move
it. So the assembled model, the steps and the hooks all come from one source.

## Showing small moves

The real moves are small (a 9 mm push, a 6 mm or 4 mm slide) next to a house
of 230 mm. So:

- An insert animates in from further away (60 mm) than it really travels.
  Coming from further along the same line is still a possible move.
- A slide moves its true distance, with an arrow showing the direction and the
  distance in the step's words.
- The parts that move are tinted; the parts already in place stay wood
  coloured. Warning tints are not shown in Steps mode.

## Done when

- The steps check passes on every comparison setting and catches a step
  removed, reversed or given the wrong distance.
- The view switches between Assembled, Pull apart and Steps.
- In Steps, Back and Next step through the build order, each step's words are
  shown with "Step n of N", moving parts are highlighted and animate, and a
  step can be replayed.
- The instructions page lists every part with its size and sheet, and every
  step in order, prints cleanly, and downloads as an A4 PDF.
- All of it usable at phone width.

## Not in this step

Pictures of each step in the printed instructions (the words come first; a
picture per step needs the 3D view rendered off screen). Assembly steps for the
second template, which are worked out when that template is built.
