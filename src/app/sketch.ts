// Applying a sketch reading to the design: each value goes through its slider,
// so it is clamped to the slider's range exactly as if the user had set it.
import type { DesignSpec } from '../core/types.ts';
import type { SketchReading } from '../core/sketchReading.ts';
import { TRAY } from '../core/addOns/tray.ts';
import { sliderByKey, type SliderKey } from './controls/sliders.ts';
import { designReducer } from './state.ts';

export interface Applied {
  spec: DesignSpec;
  set: string[];        // what each slider now reads, e.g. "Roof pitch: 45°"
  notes: string[];      // what the user should know: guesses, things left out, the width
}

export function applyReading(spec: DesignSpec, r: SketchReading): Applied {
  let s = spec;
  const set = (key: SliderKey, value: number) => { s = designReducer(s, { type: 'set', key, value }); };
  const notes: string[] = [];

  if (r.widthMm > 0) set('width', Math.round(r.widthMm));
  const width = s.bodies[0].width;
  set('depthRatio', round(r.depthRatio, 2));
  set('wallRatio', round(r.wallRatio, 2));
  set('pitch', Math.round(r.pitch));
  set('porch', Math.round(Math.max(0, r.porchRatio) * width));
  if (r.entrance.present) {
    set('entrance', Math.round(r.entrance.diameterRatio * width));
    set('entranceHeight', round(r.entrance.heightRatio, 2));
  } else {
    set('entrance', 0);
  }

  // Add-on parts: the entrance and porch are set by now, so a part that needs them is set or left out with a note.
  const part = (key: SliderKey, wanted: number, why: string) => {
    if (wanted <= 0) { set(key, 0); return; }
    const def = sliderByKey(key);
    if (def.disabled?.(s)) { notes.push(`${def.label}: seen, but left out, as ${why}.`); return; }
    set(key, Math.round(wanted));
  };
  part('plinth', r.parts.plinthRatio * width, '');
  part('tray', r.parts.tray ? TRAY_RIM : 0, `it needs a porch of at least ${TRAY.minPorch} mm`);
  part('perch', r.parts.perchRatio * width, 'there is no entrance hole for it to go under');
  part('canopy', r.parts.canopyRatio * width, 'there is no entrance hole for it to go over');

  const keys: SliderKey[] = ['width', 'depthRatio', 'wallRatio', 'pitch', 'entrance', 'entranceHeight', 'porch', 'tray', 'perch', 'canopy', 'plinth'];
  const shown = keys
    .map(sliderByKey)
    .filter((d) => !d.disabled?.(s) && !(ADD_ONS.includes(d.key) && d.get(s) === 0))
    .map((d) => `${d.label}: ${d.show(s)}`);

  notes.push(r.widthMm > 0
    ? `The width, ${Math.round(r.widthMm)} mm, was read from a measurement on the drawing.${clampNote(width, Math.round(r.widthMm))}`
    : `The width stays at ${width} mm: a drawing has no scale, so set the width yourself.`);
  if (r.guessed.length > 0) notes.push(`Not shown in the image, so typical values were used: ${r.guessed.join(', ')}.`);
  if (r.shape === 'other') notes.push('This does not look like a gabled box, which is the only shape the app builds so far. It has been drawn as the nearest gabled box.');
  if (r.notBuilt.length > 0) notes.push(`Not built yet, so left out: ${r.notBuilt.join(', ')}.`);
  if (!r.hanging) notes.push('It does not seem to hang, but the gabled box always has its hanging loop for now.');
  return { spec: s, set: shown, notes };
}

const ADD_ONS: SliderKey[] = ['tray', 'perch', 'canopy', 'plinth'];
const TRAY_RIM = 30;   // a drawing seldom shows the rim height clearly: a typical one

const round = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d;
const clampNote = (got: number, asked: number) => (got === asked ? '' : ` It is outside the width slider's range, so it was set to ${got} mm.`);
