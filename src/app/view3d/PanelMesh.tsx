import { useEffect, useMemo } from 'react';
import type { Panel, Vec3 } from '../../core/types.ts';
import { panelEdges, panelGeometry, panelPlacement } from './panelGeometry.ts';
import type { Tint } from './poses.ts';

interface Props {
  panel: Panel;
  thickness: number;
  offset: Vec3;        // mm from the panel's assembled place
  tint?: Tint;
}

const COLOURS = {
  wood: { face: '#dcb98c', edge: '#6b5236' },
  error: { face: '#e5806e', edge: '#8a2c1c' },
  caution: { face: '#ecc566', edge: '#7a5a10' },
  moving: { face: '#86b6e8', edge: '#1f4f85' },
};

export function PanelMesh({ panel, thickness, offset, tint }: Props) {
  const geometry = useMemo(() => panelGeometry(panel, thickness), [panel, thickness]);
  const edges = useMemo(() => panelEdges(panel, thickness), [panel, thickness]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => edges.dispose(), [edges]);
  const { position, quaternion } = useMemo(() => panelPlacement(panel), [panel]);
  const colour = COLOURS[tint ?? 'wood'];
  return (
    <group
      position={[position.x + offset[0], position.y + offset[1], position.z + offset[2]]}
      quaternion={quaternion}
    >
      <mesh geometry={geometry}>
        {/* Pushed back a little so the edge lines on the faces are not hidden by the faces themselves. */}
        <meshStandardMaterial color={colour.face} roughness={0.85} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={colour.edge} />
      </lineSegments>
    </group>
  );
}
