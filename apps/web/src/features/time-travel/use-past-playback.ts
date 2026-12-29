import { useEffect, useEffectEvent, useState } from "react";
import type { FetchEvents } from "../../model/history.ts";
import { PastPlayer } from "../../model/past-player.ts";
import { playPast, showLive, showPast } from "../../stores/past-view.ts";
import type { ViewSource } from "../../transport/view-source.ts";

export const SPEEDS = [1, 4, 16] as const;
export type Speed = (typeof SPEEDS)[number];

/**
 * ここまで今に近づいたら、ライブに戻る。OpenTelemetry の SDK は span を 5 秒ごとに送るので、
 * それより新しい時刻の通信はまだ届ききっていない。
 */
const LIVE_MARGIN_MS = 5000;
/** 1 フレームで進める上限。非表示タブから戻ったときに、止まっていた分を一気に進めない */
const MAX_FRAME_MS = 100;

export type PastPlayback = {
  /** 再生している時刻。ライブを見ているときは undefined */
  position: number | undefined;
  paused: boolean;
  speed: Speed;
  failed: boolean;
  seek: (time: number) => void;
  goLive: () => void;
  setPaused: (paused: boolean) => void;
  setSpeed: (speed: Speed) => void;
};

/** 過去の時刻からの再生。グラフ・集計・トレース一覧を、まとめて過去と今とで切り替える */
export function usePastPlayback(
  view: ViewSource,
  fetchEvents: FetchEvents,
  presentTime: number | undefined,
): PastPlayback {
  const [start, setStart] = useState<{ from: number }>();
  const [position, setPosition] = useState<number>();
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [failed, setFailed] = useState(false);

  function goLive(): void {
    setStart(undefined);
    setPosition(undefined);
    setPaused(false);
    setFailed(false);
  }

  function seek(time: number): void {
    if (presentTime !== undefined && time >= presentTime - LIVE_MARGIN_MS) {
      goLive();
      return;
    }
    setStart({ from: Math.round(time) });
    setPosition(time);
    setFailed(false);
  }

  const tick = useEffectEvent(function advance(player: PastPlayer, deltaMs: number): void {
    if (paused) {
      return;
    }
    player.advance(deltaMs, speed);
    setPosition(player.position);
    setFailed(player.failed);
    if (presentTime !== undefined && player.position >= presentTime - LIVE_MARGIN_MS) {
      goLive();
    }
  });

  useEffect(
    function play() {
      if (start === undefined) {
        return;
      }
      showPast(view);
      const onEvents = playPast.bind(undefined, view);
      const player = new PastPlayer({ from: start.from, fetchEvents, onEvents });
      let last = performance.now();
      let frame = requestAnimationFrame(step);
      function step(now: number): void {
        frame = requestAnimationFrame(step);
        const deltaMs = Math.min(Math.max(now - last, 0), MAX_FRAME_MS);
        last = now;
        tick(player, deltaMs);
      }
      return function stopPlaying() {
        cancelAnimationFrame(frame);
        player.stop();
        showLive(view);
      };
    },
    [start, view, fetchEvents],
  );

  return { position, paused, speed, failed, seek, goLive, setPaused, setSpeed };
}
