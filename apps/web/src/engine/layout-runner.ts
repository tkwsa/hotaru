import type { LayoutResult } from "./layout.ts";

const DELAY_MS = 250;

/** レイアウトの計算を走らせ、いちばん新しい結果か失敗だけを渡す */
export class LayoutRunner {
  private readonly compute: () => Promise<LayoutResult>;
  private readonly apply: (layout: LayoutResult) => void;
  private readonly onFailed: () => void;
  private generation = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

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
    this.generation += 1;
    const { generation } = this;
    this.compute().then(
      this.applyIfCurrent.bind(this, generation),
      this.reportFailure.bind(this, generation),
    );
  }

  /** 続けて呼ばれたぶんをまとめ、少し待ってから 1 回だけ計算する */
  runSoon(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(this.run.bind(this), DELAY_MS);
  }

  /** 計算中や、このあと計算したレイアウトの結果は渡さない */
  dispose(): void {
    this.generation = Number.NaN;
    clearTimeout(this.timer);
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
