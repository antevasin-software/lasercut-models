# Saving and sharing designs

Status: built (2 December 2026). Steps 1 and 2 of "Saving and sharing" in
`docs/photo-to-lasercut-browser-app.md`; accounts (step 3) are not built.

## What it does

- **Remembered in this browser.** The design is kept as you work and comes
  back when the page is opened again, like the laser settings.
- **Save design.** Downloads a small `.json` file holding the design's
  settings, to keep (for example next to the cut files of a house you made).
- **Open design.** Reads such a file back.
- **Share link.** Copies a link with the design in the address. Opening it
  shows that design. Nothing is stored on a server.

The laser bed and line width are never part of a design: they belong to the
machine, so opening someone else's design keeps your own.

## The format

A design is saved as its settings: the same list of settings as the sliders,
by the same names, which is also what "describe a change" uses.

```json
{
  "format": "lasercut-design",
  "version": 1,
  "template": "gabledBox",
  "settings": { "width": 150, "depthRatio": 0.9, "perch": 40, "plinth": 0, ... }
}
```

A design file lists every setting. A share link lists only those that differ
from the default design, so it stays short: the same object as compact JSON,
in base64url, after `#design=` in the address. One exception: turning a part
on can set its own settings to something other than the default (a new tray
allows for it full of seed), so a link also holds any setting that would not
come back as it was, such as a tray with no seed allowed for.

Why settings and not the full spec: opening a design then goes through the
same path as moving the sliders, so it can only ever produce a design the app
can build, with every value in range. Files and links come from outside and
may be old, hand-edited or broken; this makes that safe without a separate
validator for the whole spec.

## Opening a file or link

- Not JSON, a different `format`, a newer `version` or another `template`:
  refused with one plain sentence; the current design is untouched.
- Settings applied in slider order, starting from the default design (so the
  entrance is set before the perch that needs it).
- A missing setting keeps the default. A value out of range or snapped (a
  plinth of 10 mm becomes 25) is applied as the slider would, and listed in a
  note. Unknown names and values that are not numbers are listed and skipped.
- A design opened from a link is then removed from the address, so reloading
  the page shows the design as last edited, not the link's again.

## Not done

- Accounts and a list of saved designs (only if it becomes a product).
- Saving the design inside the exported cut files.
