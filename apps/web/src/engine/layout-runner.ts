import type { LayoutResult } from "./layout.ts";

const DELAY_MS = 250;
/** 続けて呼ばれても、最初の呼び出しからこれだけ経てば計算する */
const MAX_WAIT_MS = 1000;
/** 計算のあいだは画面が止まるので、前の計算にかかった時間のこの倍は空ける */
const REST_RATIO = 5;

/** レイアウトの計算を走らせ、いちばん新しい結果か失敗だけを渡す */
export class LayoutRunner {
  private readonly compute: () => Promise<LayoutResult>;
  private readonly apply: (layout: LayoutResult) => void;
  private readonly onFailed: () => void;
  private generation = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** 計算を待っている、最初の呼び出しの時刻 */
  private waitingSince: number | undefined;
  private lastDurationMs = 0;

  constructor(
    compute: () => Promise<LayoutResult>,
    apply: (layout: LayoutResult) => void,
    onFailed: () => void,
  ) {
    this.compute = compute;
    this.apply = apply;
    this.onFailed = onFailed;
  }

  run(): void {
    clearTimeout(this.timer);
    this.waitingSince = undefined;
    this.generation += 1;
    const { generation } = this;
    this.compute().then(
      this.applyIfCurrent.bind(this, generation, performance.now()),
      this.reportFailure.bind(this, generation),
    );
  }

  /** 続けて呼ばれたぶんをまとめ、少し待ってから計算する。途切れなくても、ときどき計算する */
  runSoon(): void {
    const now = performance.now();
    this.waitingSince ??= now;
    const deadline = this.waitingSince + Math.max(MAX_WAIT_MS, this.lastDurationMs * REST_RATIO);
    clearTimeout(this.timer);
    this.timer = setTimeout(this.run.bind(this), Math.min(DELAY_MS, Math.max(0, deadline - now)));
  }

  /** 計算中や、このあと計算したレイアウトの結果は渡さない */
  dispose(): void {
    this.generation = Number.NaN;
    clearTimeout(this.timer);
  }

  private applyIfCurrent(generation: number, startedAt: number, layout: LayoutResult): void {
    if (generation === this.generation) {
      this.lastDurationMs = performance.now() - startedAt;
      this.apply(layout);
    }
  }

  private reportFailure(generation: number, error: Error): void {
    console.error("Failed to lay out the topology", error);
    if (generation === this.generation) {
      this.onFailed();
    }
  }
}
