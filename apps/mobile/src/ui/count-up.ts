import { useEffect, useState } from 'react';

import { useMotion } from './motion';

const COUNT_MS = 900;

/**
 * A number that counts up to `target` when it first arrives (and again when it changes), so a
 * figure fetched from the database is seen landing. With reduced motion it is simply shown.
 */
export function useCountUp(target: number): number {
  const { reduced } = useMotion();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (reduced || target <= 0) return;
    let frame = 0;
    let start: number | null = null;
    const tick = (time: number) => {
      start ??= time;
      const progress = Math.min(1, (time - start) / COUNT_MS);
      // Fast at first, slowing into the final figure.
      setShown(Math.round(target * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, reduced]);

  return reduced || target <= 0 ? target : shown;
}
