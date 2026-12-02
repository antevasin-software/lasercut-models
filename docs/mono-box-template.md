# Second template: single-slope roof box

Status: deferred (2 December 2026): decisions made, not started, set aside for now. Step 7 of the
build order in `docs/photo-to-lasercut-browser-app.md`; built after step 6
(`docs/assembly-steps.md`).

## Decisions so far

- **Shape: a box with a single-slope (mono) roof.** The usual shape of nest
  boxes, bat boxes and hedgehog houses, so it suits animals other than birds.
  It proves the roof handling is general and not a birdhouse with options: one
  roof panel, sloped side walls, front and back of different heights. The data
  model already has `{ kind: 'mono', ... }`.
- **Mounting: freestanding.** It sits on the ground or a shelf, as a hedgehog
  house or insect hotel does. No hanging loop, no wall plate, so no balance
  point to find.

## To work out before building

- Which way the roof slopes (front high or back high) and whether that is a
  setting.
- Hook positions and directions, and the locking order: the main cost of a
  template (see Risks in the browser app plan). The last lock must be gravity
  or a blocking part.
- How the roof is held down without the hanging loop's ridge beam, and what
  stops it sliding off down the slope.
- Which checks are shared with the gabled box and which are new.
- Entrance options for animals that need them (a side or low entrance for a
  hedgehog house, a slot for a bat box).

There is no Python prototype for this shape, so there is no ground truth to
match: the checks are the only proof the geometry works.
