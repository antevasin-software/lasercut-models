import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useMemo } from 'react';
import type { Model, Warning } from '../../core/types.ts';
import { KeepInView } from './KeepInView.tsx';
import { modelBounds } from './panelGeometry.ts';
import { PanelMesh } from './PanelMesh.tsx';

interface Props {
  model: Model;
  thickness: number;
  explode: number;     // pull-apart distance in mm
  tints: Map<string, Warning['severity']>;   // panels named in warnings
}

/**
 * The assembled model, in millimetres. The model's z is up; three.js has y up, so
 * the whole model is turned a quarter turn about x. It is also centred on the
 * origin, which is where the camera orbits.
 */
export function View3D({ model, thickness, explode, tints }: Props) {
  const { centre, radius } = useMemo(() => modelBounds(model), [model]);
  return (
    <Canvas
      className="view3d"
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ position: [330, 210, 470], fov: 40, near: 1, far: 10000 }}
    >
      <color attach="background" args={['#eef1f4']} />
      <hemisphereLight args={['#ffffff', '#b9ad9c', 1.2]} />
      <directionalLight position={[300, 600, 450]} intensity={1.8} />
      <directionalLight position={[-400, 200, -300]} intensity={0.6} />
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <group position={[-centre[0], -centre[1], -centre[2]]}>
          {model.panels.map((p) => (
            <PanelMesh key={p.id} panel={p} thickness={thickness} explode={explode} tint={tints.get(p.id)} />
          ))}
        </group>
      </group>
      <OrbitControls makeDefault enablePan={false} minDistance={120} maxDistance={2500} />
      <KeepInView radius={radius + explode} />
    </Canvas>
  );
}
