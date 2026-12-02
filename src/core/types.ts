// The data model from docs/BUILD_BRIEF.md. These types are the contract.
// All lengths in millimetres. Angles in degrees.
export type Pt = [number, number];
export type Vec3 = [number, number, number];

// ---------- what the user designs ----------

export interface DesignSpec {
  version: 1;
  material: { thickness: number; kerf: number };
  joints: 'hook';                     // more joint types later
  bodies: Body[];                     // 0.1 supports exactly one
  features: Feature[];
  addOns: AddOn[];                    // 0.1 supports none
  sheet: { width: number; height: number; gap: number };
}

export interface Body {
  id: string;
  width: number;                      // the one real measurement
  depthRatio: number;                 // depth = width * depthRatio
  wallRatio: number;                  // wall height = width * wallRatio
  sideInset: number;                  // side walls sit in from the front panel edge
  base: { margin: number; porch: number };
  roof: Roof;
  floors: number[];                   // heights of internal floors, as ratios of wall height
  attachTo?: { body: string; face: Face; offset: number };   // for a lean-to
}

export type Roof =
  | { kind: 'gable'; pitch: number; eave: number; front: number; back: number }
  | { kind: 'mono'; pitch: number; eave: number; front: number; back: number }
  | { kind: 'flat'; overhang: number }
  | { kind: 'gambrel'; lowerPitch: number; upperPitch: number; breakRatio: number;
      eave: number; front: number; back: number };

export type Face = 'front' | 'back' | 'left' | 'right';

export type Feature =
  | { kind: 'roundHole'; body: string; face: Face; diameter: number; heightRatio: number }
  | { kind: 'hangingLoop'; body: string; width: number; hole: number };

export type AddOn =
  | { kind: 'canopy'; body: string; depth: number }    // over the front entrance; depth out from the wall, mm
  | { kind: 'tray'; body: string; rim: number; fill?: number }   // a rim on the porch; rim height, mm; how full of seed the loop allows for, 0 to 1 (0 if absent)
  | { kind: 'perch'; body: string; length: number }     // under the front entrance; length out from the wall, mm
  | { kind: 'plinth'; body: string; height: number };   // height below the base, mm

// ---------- what the generator produces ----------

export interface Panel {
  id: string;
  name: string;                       // shown in the app and engraved on the part
  outline: Pt[];                      // closed, counter-clockwise, in the panel's own plane
  holes: Pt[][];                      // slots
  circles: { c: Pt; r: number }[];
  // Where the panel sits when assembled. A point (u, v) on the panel at depth w (0..1
  // through the thickness) is at origin + a*u + b*v + c*thickness*w.
  frame: { origin: Vec3; a: Vec3; b: Vec3; c: Vec3 };
  explodeDir: Vec3;                   // pull-apart move per mm of the slider: a unit vector for the main
                                      // parts; longer for add-ons, which move with their part and then out past it
}

export interface Hook {
  carrier: string;                    // panel the hook is cut on
  receiver: string;                   // panel with the slot
  neckCentre: Pt;                     // on the carrier, at the shoulder line
  outward: Pt;                        // unit vector, out of the carrier's edge
  overhangDir: Pt;                    // unit vector, the way the head points
  overhang: number;                   // also the slide distance
}

export interface AssemblyStep {
  label: string;                      // plain words, used in the instructions
  panels: string[];                   // parts that move in this step
  kind: 'place' | 'insert' | 'slide';   // place: put in position without moving through anything (distance 0)
  direction: Vec3;                    // unit vector in assembled space
  distance: number;
}

export interface Warning {
  severity: 'error' | 'caution';
  message: string;                    // plain words, with numbers
  panels: string[];                   // parts to tint in the 3D view
}

export interface Model {
  panels: Panel[];
  hooks: Hook[];
  steps: AssemblyStep[];
  hangPoint: Vec3;
}
