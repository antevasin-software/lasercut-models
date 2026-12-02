// What each template is, in plain words: shown in the app so it is clear which
// shape is being designed, and given to Claude so it knows what can and cannot
// be made.

export interface TemplateInfo {
  id: string;
  name: string;
  summary: string;      // one or two sentences
  parts: string[];      // the parts that get cut
  limits: string[];     // what it cannot do, so nobody expects it to
}

export const GABLED_BOX_INFO: TemplateInfo = {
  id: 'gabledBox',
  name: 'Gabled box',
  summary: 'A box with a two-sided pitched roof, hung from a loop on the ridge. Every joint is a hook that pushes through a slot and slides to lock: no glue, no screws.',
  parts: ['front (with the entrance)', 'back', 'two side walls', 'base (with the porch)', 'two roof panels', 'spine with the hanging loop', 'optional plinth under the base: front, back and two sides', 'optional perch under the entrance', 'optional canopy over the entrance: a plate on two brackets', 'optional tray: a rim round the porch, front and two sides'],
  limits: [
    'one storey',
    'a two-sided pitched roof only',
    'at most one entrance, round, in the front wall',
    'always hangs from its loop; no freestanding or wall-mounted version yet',
    'no extra parts other than the plinth, perch, canopy and tray (no chimneys, ladders or decoration)',
  ],
};

/** The template in use. 0.1 has one. */
export const TEMPLATES: TemplateInfo[] = [GABLED_BOX_INFO];
