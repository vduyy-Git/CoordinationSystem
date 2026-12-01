import React, { useEffect, useRef, useState } from 'react';

export default function CountUpNumber({ value = 0, duration = 1100, decimals = 0, suffix = '' }) {
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(0);
  const rafRef = useRef(null);

  useEffect(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    if (target <= 0) {
      setDisplay(0);
      return;
    }

    const startTime = performance.now();
    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(target * eased);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setDisplay(target);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [target, duration]);

  const formatted =
    decimals > 0
      ? display.toLocaleString('vi-VN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
      : Math.round(display).toLocaleString('vi-VN');

  return (
    <span className="count-up-num">
      {formatted}
      {suffix}
    </span>
  );
}
