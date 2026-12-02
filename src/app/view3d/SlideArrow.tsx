import { useMemo } from 'react';
import { Quaternion, Vector3 } from 'three';
import type { Vec3 } from '../../core/types.ts';

interface Props { from: Vec3; dir: Vec3; length: number }

/** A solid arrow showing which way a part slides. Drawn in model space (mm, z up). */
export function SlideArrow({ from, dir, length }: Props) {
  const { position, quaternion } = useMemo(() => {
    const d = new Vector3(...dir).normalize();
    // Cylinders and cones point along +y; turn +y onto the slide direction.
    const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d);
    return { position: new Vector3(...from), quaternion: q };
  }, [from, dir]);
  const head = Math.min(14, length * 0.4);
  const shaft = length - head;
  return (
    <group position={position} quaternion={quaternion}>
      <mesh position={[0, shaft / 2, 0]} renderOrder={10}>
        <cylinderGeometry args={[2, 2, shaft, 16]} />
        <meshBasicMaterial color="#1f4f85" depthTest={false} transparent opacity={0.9} />
      </mesh>
      <mesh position={[0, shaft + head / 2, 0]} renderOrder={10}>
        <coneGeometry args={[6, head, 24]} />
        <meshBasicMaterial color="#1f4f85" depthTest={false} transparent opacity={0.9} />
      </mesh>
    </group>
  );
}
