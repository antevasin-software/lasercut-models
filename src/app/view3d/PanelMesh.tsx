import { Edges } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import type { Panel } from '../../core/types.ts';
import { panelGeometry, panelPlacement } from './panelGeometry.ts';

interface Props {
  panel: Panel;
  thickness: number;
  explode: number;     // mm to move the panel along its explodeDir
}

export function PanelMesh({ panel, thickness, explode }: Props) {
  const geometry = useMemo(() => panelGeometry(panel, thickness), [panel, thickness]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const { position, quaternion } = useMemo(() => panelPlacement(panel), [panel]);
  const [ex, ey, ez] = panel.explodeDir;
  return (
    <mesh
      geometry={geometry}
      position={[position.x + ex * explode, position.y + ey * explode, position.z + ez * explode]}
      quaternion={quaternion}
    >
      <meshStandardMaterial color="#dcb98c" roughness={0.85} />
      <Edges threshold={20} color="#6b5236" />
    </mesh>
  );
}
