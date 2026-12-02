import { describe, expect, it } from 'vitest';
import { panelEdges } from '../../src/app/view3d/panelGeometry.ts';
import { defaultSpec, generate, PANEL } from '../../src/core/templates/gabledBox.ts';
import type { Panel, Pt } from '../../src/core/types.ts';
import { rect } from '../../src/core/vec.ts';

const plate = (holes: Pt[][], circles: Panel['circles'] = []): Panel => ({
  id: 'p', name: 'p', outline: rect(0, 0, 100, 60), holes, circles,
  frame: { origin: [0, 0, 0], a: [1, 0, 0], b: [0, 1, 0], c: [0, 0, 1] }, explodeDir: [0, 0, 1],
});

/** Each edge as two points, from the geometry's position attribute. */
function segments(p: Panel, t = 4): [number[], number[]][] {
  const a = panelEdges(p, t).getAttribute('position').array;
  const out: [number[], number[]][] = [];
  for (let i = 0; i < a.length; i += 6) out.push([[a[i], a[i + 1], a[i + 2]], [a[i + 3], a[i + 4], a[i + 5]]]);
  return out;
}

describe('panel edges', () => {
  it('a plate with one slot: both loops on both faces, and the eight corners through the thickness', () => {
    const s = segments(plate([rect(20, 20, 40, 24)]));
    expect(s).toHaveLength(4 * 2 + 4 * 2 + 8);
  });

  it('never draws a line from the outline to a hole or between holes', () => {
    const p = plate([rect(10, 20, 30, 24), rect(60, 20, 80, 24)], [{ c: [50, 45], r: 8 }]);
    const loopOf = (x: number, y: number) => {
      if (x === 0 || x === 100 || y === 0 || y === 60) return 'outline';
      return x < 45 && y < 30 ? 'slot 1' : x > 55 && y < 30 ? 'slot 2' : 'circle';
    };
    for (const [a, b] of segments(p)) expect(loopOf(a[0], a[1])).toBe(loopOf(b[0], b[1]));
  });

  it('draws no lines through the thickness round a hole or along the loop arc', () => {
    const roundOnly = segments(plate([], [{ c: [50, 30], r: 10 }]));
    expect(roundOnly).toHaveLength(4 * 2 + 4 + 48 * 2);
    const beam = generate(defaultSpec()).panels.find((p) => p.id === PANEL.ridgeBeam)!;
    const vertical = segments(beam).filter(([a, b]) => a[2] !== b[2]);
    // the arc's 37 points turn 5 degrees each: only the beam's square corners get lines
    expect(vertical.length).toBeLessThan(beam.outline.length - 30);
  });
});
