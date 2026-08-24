import { useCallback, useEffect, useRef, useState } from "react";

/**
 * A one-second countdown, paused by default. Used two ways: the rest timer
 * between strength sets (auto-started when a set is checked) and the duration
 * timer on the pool, sauna and plunge steps.
 *
 * `onDone` fires once when it reaches zero. The interval is a plain setInterval
 * cleared on unmount, not a poller against anything: it is a stopwatch, and the
 * no-pollers rule is about network and background work, not a visible timer the
 * user started.
 */
export function useCountdown(totalSec: number, onDone?: () => void) {
  const [remaining, setRemaining] = useState(totalSec);
  const [running, setRunning] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  const clear = useCallback(() => {
    if (timer.current !== null) {
      clearInterval(timer.current);
      timer.current = null;
    }
  }, []);

  useEffect(() => () => clear(), [clear]);

  const start = useCallback(() => {
    if (timer.current !== null) return;
    setRunning(true);
    timer.current = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          clear();
          setRunning(false);
          doneRef.current?.();
          return 0;
        }
        return r - 1;
      });
    }, 1000);
  }, [clear]);

  const pause = useCallback(() => {
    clear();
    setRunning(false);
  }, [clear]);

  const reset = useCallback(
    (to = totalSec) => {
      clear();
      setRunning(false);
      setRemaining(to);
    },
    [clear, totalSec],
  );

  return { remaining, running, start, pause, reset };
}

export function mmss(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
