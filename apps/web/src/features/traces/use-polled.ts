import { useEffect, useState } from "react";

const POLL_INTERVAL_MS = 1000;

/**
 * 通信のたびに変わる値を 1 秒ごとに読む。流量が多いと一覧が読めない速さで入れ替わるため、
 * 変化のたびには描き直さない。read は useCallback で固定して渡す。paused のあいだは read が変わったときだけ読む。
 */
export function usePolled<T extends object | undefined>(read: () => T, paused = false): T {
  const [value, setValue] = useState<T>(read);
  useEffect(
    function readNow() {
      setValue(read());
    },
    [read],
  );
  useEffect(
    function poll() {
      if (paused) {
        return;
      }
      const timer = setInterval(function update() {
        setValue(read());
      }, POLL_INTERVAL_MS);
      return function stopPolling() {
        clearInterval(timer);
      };
    },
    [read, paused],
  );
  return value;
}
