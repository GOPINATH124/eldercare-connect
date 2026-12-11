import { useEffect, useRef, useState } from 'react';
import styles from './HoldToSendButton.module.css';

const HOLD_DURATION_MS = 2000;

export function HoldToSendButton({ label, holdingLabel, onConfirm }) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const timerRef = useRef(null);
  const startRef = useRef(0);

  const stopHold = () => {
    setHolding(false);
    setProgress(0);
    if (timerRef.current) {
      cancelAnimationFrame(timerRef.current);
      timerRef.current = null;
    }
  };

  const startHold = () => {
    if (holding) return;
    setHolding(true);
    startRef.current = performance.now();

    const tick = (now) => {
      const elapsed = now - startRef.current;
      const pct = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100);
      setProgress(pct);

      if (elapsed >= HOLD_DURATION_MS) {
        stopHold();
        if (onConfirm) onConfirm();
      } else {
        timerRef.current = requestAnimationFrame(tick);
      }
    };

    timerRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) cancelAnimationFrame(timerRef.current);
    };
  }, []);

  const handleKeyDown = (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      startHold();
    }
  };

  const handleKeyUp = (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      stopHold();
    }
  };

  return (
    <button
      type="button"
      className={styles.holdBtn}
      onMouseDown={startHold}
      onMouseUp={stopHold}
      onMouseLeave={stopHold}
      onTouchStart={startHold}
      onTouchEnd={stopHold}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      aria-label={label}
    >
      <span className={styles.fill} style={{ width: `${progress}%` }} />
      <span
        className={`${styles.text} ${progress > 45 ? styles.activeText : ''}`}
      >
        {holding ? holdingLabel || label : label}
      </span>
    </button>
  );
}
