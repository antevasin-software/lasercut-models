# Tray and canopy add-ons

Status: built (2 December 2026), checked by calculation only, like the rest.
The third and fourth add-on parts, after the plinth (`docs/plinth-addon.md`)
and the perch (`docs/perch-addon.md`).

## Tray

A low rim on the porch, so food or nesting material put there stays there.
Set with the Tray slider: 0 for none, otherwise a rim 28 to 50 mm high
(anything above 0 snaps up to 28, the least that leaves room for its hooks).
It needs a porch of at least 40 mm: the slider is off on a shorter porch, and
shortening the porch under an existing tray gives one plain error.

Data model: `{ kind: 'tray'; body; rim }`.

**Shape.** A front strip across the porch, 6.5 mm in from its front edge
(its tab slots need 6 mm of wood), and two side strips running back to within
0.5 mm of the front wall. The sides sit about 17 mm in from the porch's side
edges (6.5 + sheet thickness + 6.5), so their hooks clear a plinth's side
strips under the base and their slots clear the plinth's: tray and plinth work
together. The front strip runs 6.5 mm past each side, round its hook slots.

**Joints and order**, after the roof:
1. The sides hook down through the porch and slide 6 mm towards the house.
2. The front goes onto hooks at the sides' front ends, 6 mm higher than it
   finishes, and slides 6 mm down. As it does, two plain tabs underneath drop
   into slots in the porch.
3. Gravity holds the front down; its tabs hold it in place; it holds the
   sides' front ends, so the sides cannot slide back. The plinth's pattern,
   the right way up. It lifts off for cleaning.

## Canopy

A small flat roof over the entrance, to keep rain off it. Set with the Canopy
slider: 0 for none, otherwise 30 to 80 mm out from the front wall. It needs an
entrance hole, like the perch; taking the entrance away takes both away.

Data model: `{ kind: 'canopy'; body; depth }`. Its width follows the entrance.

**Shape.** Two triangular brackets, one each side of the entrance, with their
slots 7 mm clear of the hole. A flat plate on top, 10 mm above the top of the
hole, 10 mm past the outside of each bracket.

**Joints and order**, after the roof:
1. Both brackets hook into the front wall with their heads pointing down, in
   from outside 6 mm high, and slide 6 mm down, as the perch does.
2. The plate is laid on. A plain tab on top of each bracket goes up through a
   slot in it, so it cannot slide; its weight keeps it, and the brackets, down.

## Steps order

Roof, then canopy, then tray, then perch. The perch goes last so it can come
off on its own.

## Pull apart

Add-ons on the front move out further than the front wall does (their pull-
apart direction is longer than 1), so they separate from it instead of moving
with it. The tray moves down with the base and out past the front wall.

## Checks

The existing checks cover the slots, hooks and steps. A room check
(`src/core/checks/addOnRoom.ts`) says in plain words what to change when:
- the canopy brackets do not fit between the entrance and the side walls
  (their hooks would hit the side walls inside);
- the canopy would hit the roof, put on or in place;
- a long, low perch reaches over the tray front.

A sweep across width, porch, depth, thickness, entrance size and height,
pitch and plinth found nothing else the tray or canopy add, apart from the
balance warning on a narrow house with a long porch and a tray, which already
says what is wrong.

## Not done

- A sloped canopy.
- A tray anywhere but on the porch.
