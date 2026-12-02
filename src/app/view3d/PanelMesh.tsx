import { Edges } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import type { Panel, Warning } from '../../core/types.ts';
import { panelGeometry, panelPlacement } from './panelGeometry.ts';

interface Props {
  panel: Panel;
  thickness: number;
  explode: number;                  // mm to move the panel along its explodeDir
  tint?: Warning['severity'];       // set when a warning names this panel
}

const COLOURS = {
  wood: { face: '#dcb98c', edge: '#6b5236' },
  error: { face: '#e5806e', edge: '#8a2c1c' },
  caution: { face: '#ecc566', edge: '#7a5a10' },
};

export function PanelMesh({ panel, thickness, explode, tint }: Props) {
  const geometry = useMemo(() => panelGeometry(panel, thickness), [panel, thickness]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const { position, quaternion } = useMemo(() => panelPlacement(panel), [panel]);
  const [ex, ey, ez] = panel.explodeDir;
  const colour = COLOURS[tint ?? 'wood'];
  return (
    <mesh
      geometry={geometry}
      position={[position.x + ex * explode, position.y + ey * explode, position.z + ez * explode]}
      quaternion={quaternion}
    >
      <meshStandardMaterial color={colour.face} roughness={0.85} />
      <Edges threshold={20} color={colour.edge} />
    </mesh>
  );
}
