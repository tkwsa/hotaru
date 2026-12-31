import type { LayoutResult } from "./layout.ts";

const DELAY_MS = 250;
/** 続けて呼ばれても、最初の呼び出しからこれだけ経てば計算する */
const MAX_WAIT_MS = 1000;
/**
 * 計算のあいだは画面が止まるので、終わってから、かかった時間のこの倍は次を始めない。
 * 初回は ELK の読み込みも含むので、休む長さには上限を付ける。
 */
const REST_RATIO = 5;
const MAX_REST_MS = 2000;

/** レイアウトの計算を走らせ、いちばん新しい結果か失敗だけを渡す */
export class LayoutRunner {
  private readonly compute: () => Promise<LayoutResult>;
  private readonly apply: (layout: LayoutResult) => void;
  private readonly onFailed: () => void;
  private generation = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** 計算を待っている、最初の呼び出しの時刻 */
  private waitingSince: number | undefined;
  private isComputing = false;
  /** これより前には、runSoon の計算を始めない */
  private restUntil = 0;

  constructor(
    compute: () => Promise<LayoutResult>,
    apply: (layout: LayoutResult) => void,
    onFailed: () => void,
  ) {
    this.compute = compute;
    this.apply = apply;
    this.onFailed = onFailed;
  }

  /** すぐに計算する。計算中のものがあれば、その結果は捨てる */
  run(): void {
    clearTimeout(this.timer);
    this.waitingSince = undefined;
    this.isComputing = true;
    this.generation += 1;
    const { generation } = this;
    const startedAt = performance.now();
    this.compute()
      .then(this.applyIfCurrent.bind(this, generation), this.reportFailure.bind(this, generation))
      .finally(this.finish.bind(this, generation, startedAt));
  }

  /** 続けて呼ばれたぶんをまとめ、少し待ってから計算する。計算中なら、終わってからにする */
  runSoon(): void {
    const now = performance.now();
    this.waitingSince ??= now;
    if (this.isComputing) {
      return;
    }
    const due = Math.min(now + DELAY_MS, this.waitingSince + MAX_WAIT_MS);
    clearTimeout(this.timer);
    this.timer = setTimeout(this.run.bind(this), Math.max(due, this.restUntil) - now);
  }

  /** 計算中や、このあと計算したレイアウトの結果は渡さない */
  dispose(): void {
    this.generation = Number.NaN;
    clearTimeout(this.timer);
  }

  private finish(generation: number, startedAt: number): void {
    if (generation !== this.generation) {
      return;
    }
    const now = performance.now();
    this.isComputing = false;
    this.restUntil = now + Math.min((now - startedAt) * REST_RATIO, MAX_REST_MS);
    if (this.waitingSince !== undefined) {
      this.runSoon();
    }
  }

  private applyIfCurrent(generation: number, layout: LayoutResult): void {
    if (generation === this.generation) {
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
