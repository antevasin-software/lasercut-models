# Perch add-on

Status: built (2 December 2026), checked by calculation only, like the rest.
The second add-on part, after the plinth (`docs/plinth-addon.md`).

## What it is

A strip that sticks out of the front wall just under the entrance hole, for a
bird to land on. Set with the Perch slider: 0 for none, otherwise 20 to 80 mm
out from the wall (anything above 0 snaps up to 20). It needs an entrance
hole: the slider is off without one, and taking the entrance away takes the
perch away too.

Asked for by the user on 2 December 2026 as "a slot for a perch under the
entrance hole".

## Shape

- The perch is a strip 14 mm tall, standing on edge on the house's centre
  line, so the bird stands on its top edge (the sheet thickness wide), like a
  twig.
- Its inner end is a hook through a slot in the front wall. The slot's top
  sits 7 mm under the entrance hole; the perch's top edge sits a little lower.
- The data model is `{ kind: 'perch'; body; length }`. Where it goes is not a
  setting: always the front, always under the entrance.

## Joint and order

The hook's head points down. The perch goes in from outside, held 6 mm higher
than it finishes, and slides 6 mm down to lock. Gravity holds it there, as it
holds the roof on, and a bird landing on it only pushes it further home.

It goes on last, after the roof: nothing else depends on it, and it can come
off and go back without taking the house apart.

## Checks

The existing checks cover the slot, the hook and the steps. They pass across
the width, thickness, entrance, porch and plinth ranges. A large or low
entrance leaves no room under it (the hole's bottom must be about 28 mm above
the floor); a perch check then says so in plain words and says what to change,
alongside the slot warnings.

## Also changed

The porch can no longer be set below 7 mm: below that, the front wall's hook
slots in the base run off its front edge. This was wrong before the perch, and
was found by its checks.

## Not done

- A round dowel perch through a round hole. The strip needs no dowel and locks
  itself; a dowel would need glue or a tight fit.
- A perch anywhere other than under the front entrance.
