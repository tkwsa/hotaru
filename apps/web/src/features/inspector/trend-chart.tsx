import type { TrafficSpan } from "../../model/traffic-history.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";
import { barsPath } from "../charts/bars-path.ts";
import { formatClock } from "../time-travel/format-clock.ts";

type TrendChartProps = {
  label: string;
  spans: readonly TrafficSpan[];
  /** 棒の高さにする値。出せない区間は undefined */
  pick: (span: TrafficSpan) => number | undefined;
  format: (value: number) => string;
  isError?: boolean;
};

/** 1 つの値の移り変わりを、区間ごとの棒で見せる。最後の区間は途中なので薄くする */
export function TrendChart({ label, spans, pick, format, isError = false }: TrendChartProps) {
  const t = useMessages().trends;
  const locale = useLocale(selectLocale);
  const values = spans.map(function heightOf(span) {
    return pick(span) ?? 0;
  });
  const hasValue = spans.some(function isKnown(span) {
    return pick(span) !== undefined;
  });
  const max = Math.max(...values);
  const highest = hasValue ? t.highest(format(max)) : "–";
  const finished = values.slice(0, -1);
  const current = values.map(function keepLast(value, index) {
    return index === values.length - 1 ? value : 0;
  });

  return (
    <div className="trend">
      <span className="trend-label">{label}</span>
      <svg
        className={isError ? "trend-chart trend-chart-errors" : "trend-chart"}
        viewBox={`0 0 ${spans.length} 1`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${label}: ${highest}`}
      >
        <path d={barsPath(finished, max)} />
        <path className="trend-current" d={barsPath(current, max)} />
        {spans.map(function renderSpan(span, index) {
          const value = pick(span);
          const text = value === undefined ? "–" : format(value);
          const className = span.summary === undefined ? "trend-missing" : "trend-span";
          return (
            <rect key={span.startedAt} className={className} x={index} width="1" height="1">
              <title>{`${formatClock(span.startedAt, 0, locale)} ${text}`}</title>
            </rect>
          );
        })}
      </svg>
      <span className="trend-highest">{highest}</span>
    </div>
  );
}
