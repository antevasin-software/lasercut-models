import { useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';

/**
 * When the model grows or shrinks, move the camera in or out by the same factor,
 * so the model keeps its size on screen. The angle and zoom the user chose stay
 * as they were. The camera orbits the origin, where the model is centred.
 */
export function KeepInView({ radius }: { radius: number }) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const last = useRef(radius);
  useEffect(() => {
    if (radius > 0 && last.current > 0 && radius !== last.current) {
      camera.position.multiplyScalar(radius / last.current);
      camera.updateMatrixWorld();
      invalidate();
    }
    last.current = radius;
  }, [radius, camera, invalidate]);
  return null;
}
