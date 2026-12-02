# Plinth add-on

Status: built (2 December 2026), checked by calculation only, like the rest.
The first add-on part; asked for through "describe a change"
(`docs/describe-change.md`).

## What it is

Four strips under the base of the gabled box, so that base and plinth read as
one deep block. Set with the Plinth slider: 0 for none, otherwise 25 to 80 mm
below the base (anything above 0 snaps up to 25, the least that leaves room
for its hooks). The house still hangs from its loop; the plinth is for the
look, and is held up by its joints, never by resting on anything.

Decided with the user on 2 December 2026: flush with the base edge (not set
in under the walls, not a stepped pedestal), and look only (the house does
not stand on it).

## Shape

- **Plinth front and back** wrap the base's front and back edges: flush with
  the base's sides, their tops level with the floor. From the front, base and
  plinth are one face, porch edge included.
- **Plinth sides** sit under the base, 6.5 mm in from its side edges. They
  cannot be flush: they hook up through slots in the base, and a slot needs at
  least 6 mm of wood to the edge. This leaves a 6.5 mm lip along each side.
  It is the one place the design falls short of fully flush.

## Joints and order

1. The plinth sides hook up through the base (two hooks each, heads on top of
   the base's side ledges) and slide 6 mm towards the back to lock.
2. The plinth front goes onto hooks at the sides' front ends, starting 6 mm
   proud of the floor, and slides 6 mm down to lock. The back the same.
3. Gravity keeps the front and back down, as it keeps the roof on. Once
   down, they sit against the base's front and back edges, so the sides can
   no longer slide back: the back strip blocks that.

This all happens with the base on its own, after "lay the base flat" and
before the walls are lowered onto it. When the base slides sideways onto the
walls' hooks, the plinth goes with it.

Why this order: a slide can only be blocked by a part that goes on after it,
so the last move must be held by gravity. Hanging, gravity pulls down, so the
last parts must lock by sliding down: these are the front and back, which
hook onto the sides with hooks whose heads point up.

## Checks

All the existing checks cover it with no new code: outlines and wood round
every slot, every hook (eight more), and the assembly steps. They pass at every
plinth height and across the width, thickness, porch and depth ranges. A base
edge below about 9 mm puts the plinth sides' slots too close to the side
walls' tab slots; the checks report it.

## Not done

- A plinth for a house that stands on it (decided against for now).
- A fully flush side, which would need a different joint to the base.
