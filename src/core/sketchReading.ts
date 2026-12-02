// What the sketch reader returns: a draft of the design read from an image.
// Shared by the server (which asks Claude for it) and the app (which applies it).
// Proportions are ratios of the front width, because a drawing has no scale.

export interface SketchReading {
  shape: 'gabled_box' | 'other';   // gabled_box: a box with a two-sided pitched roof
  seen: string;                    // what Claude sees, in a sentence or two
  widthMm: number;                 // a width written on the drawing, or 0 if none
  depthRatio: number;              // depth / width
  wallRatio: number;               // wall height to the eaves / width
  pitch: number;                   // roof pitch, degrees from horizontal
  entrance: { present: boolean; diameterRatio: number; heightRatio: number };
  porchRatio: number;              // base extension in front / width, 0 if none
  parts: {                         // add-on parts, each as a ratio of the width, 0 if there is none
    plinthRatio: number;           // plinth height under the base / width
    perchRatio: number;            // perch length out from the front / width
    canopyRatio: number;           // canopy depth out from the front / width
    tray: boolean;                 // a rim round the porch
  };
  hanging: boolean;                // hangs from a loop or ring
  guessed: string[];               // which values could not be seen and are typical values
  notBuilt: string[];              // things in the image the app cannot build yet
  confidence: 'low' | 'medium' | 'high';
}

/**
 * The JSON schema Claude's reply must follow (structured outputs). Field names
 * are snake_case on the wire. Every property is required and no others are
 * allowed, as structured outputs needs. Ranges are not in the schema: the app
 * clamps each value to its slider.
 */
export const SKETCH_READING_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['shape', 'seen', 'width_mm', 'depth_ratio', 'wall_ratio', 'roof_pitch_deg', 'entrance', 'porch_ratio',
    'parts', 'hanging', 'guessed', 'not_built', 'confidence'],
  properties: {
    shape: { type: 'string', enum: ['gabled_box', 'other'] },
    seen: { type: 'string' },
    width_mm: { type: 'number' },
    depth_ratio: { type: 'number' },
    wall_ratio: { type: 'number' },
    roof_pitch_deg: { type: 'number' },
    entrance: {
      type: 'object',
      additionalProperties: false,
      required: ['present', 'diameter_ratio', 'height_ratio'],
      properties: {
        present: { type: 'boolean' },
        diameter_ratio: { type: 'number' },
        height_ratio: { type: 'number' },
      },
    },
    porch_ratio: { type: 'number' },
    parts: {
      type: 'object',
      additionalProperties: false,
      required: ['plinth_ratio', 'perch_ratio', 'canopy_ratio', 'tray'],
      properties: {
        plinth_ratio: { type: 'number' },
        perch_ratio: { type: 'number' },
        canopy_ratio: { type: 'number' },
        tray: { type: 'boolean' },
      },
    },
    hanging: { type: 'boolean' },
    guessed: { type: 'array', items: { type: 'string', enum: ['width', 'depth', 'wall height', 'roof pitch', 'entrance', 'porch'] } },
    not_built: { type: 'array', items: { type: 'string' } },
    confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
  },
} as const;

export class BadReading extends Error {
  constructor(what: string) {
    super(`The sketch reader's answer could not be used: ${what}.`);
    this.name = 'BadReading';
  }
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Checks a reply against the schema and converts it to a SketchReading. Throws BadReading. */
export function parseReading(raw: unknown): SketchReading {
  if (!isObj(raw)) throw new BadReading('it is not an object');
  const num = (key: string, from: Record<string, unknown> = raw) => {
    const v = from[key];
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new BadReading(`${key} is not a number`);
    return v;
  };
  const strings = (key: string) => {
    const v = raw[key];
    if (!Array.isArray(v) || !v.every((s) => typeof s === 'string')) throw new BadReading(`${key} is not a list of words`);
    return v as string[];
  };
  const oneOf = <T extends string>(key: string, allowed: readonly T[]): T => {
    const v = raw[key];
    if (typeof v !== 'string' || !(allowed as readonly string[]).includes(v)) throw new BadReading(`${key} is not one of ${allowed.join(', ')}`);
    return v as T;
  };
  const e = raw.entrance;
  if (!isObj(e) || typeof e.present !== 'boolean') throw new BadReading('entrance is missing');
  if (typeof raw.seen !== 'string') throw new BadReading('seen is missing');
  const parts = raw.parts;
  if (!isObj(parts) || typeof parts.tray !== 'boolean') throw new BadReading('parts is missing');
  if (typeof raw.hanging !== 'boolean') throw new BadReading('hanging is missing');
  return {
    shape: oneOf('shape', ['gabled_box', 'other'] as const),
    seen: raw.seen,
    widthMm: num('width_mm'),
    depthRatio: num('depth_ratio'),
    wallRatio: num('wall_ratio'),
    pitch: num('roof_pitch_deg'),
    entrance: { present: e.present, diameterRatio: num('diameter_ratio', e), heightRatio: num('height_ratio', e) },
    porchRatio: num('porch_ratio'),
    parts: {
      plinthRatio: num('plinth_ratio', parts),
      perchRatio: num('perch_ratio', parts),
      canopyRatio: num('canopy_ratio', parts),
      tray: parts.tray,
    },
    hanging: raw.hanging,
    guessed: strings('guessed'),
    notBuilt: strings('not_built'),
    confidence: oneOf('confidence', ['low', 'medium', 'high'] as const),
  };
}
