import { STATUS_COLORS } from "../../engine/status-colors.ts";
import type { CommunicationStatus } from "../../model/communication-event.ts";
import type { SourceStatus } from "../../model/communication-source.ts";
import type { FindTraceEvents } from "../../model/history.ts";
import { selectIsPast, useCommunicationStats } from "../../stores/communication-stats.ts";
import { selectDrawnPercent, useDrawing } from "../../stores/live-traffic.ts";
import { useMessages } from "../../stores/locale.ts";
import { FilterSwitch } from "../graph-filter/filter-switch.tsx";
import type { ShownPart } from "../graph-filter/use-graph-part.ts";
import type { Inspector } from "../inspector/use-inspector.ts";
import { LanguageSwitch } from "../locale/language-switch.tsx";
import { SearchBox } from "../search/search-box.tsx";
import { GroupingSwitch } from "./grouping-switch.tsx";
import { ScenarioSelect } from "./scenario-select.tsx";
import { TrafficOverview } from "./traffic-overview.tsx";

const LEGEND = Object.entries(STATUS_COLORS) as [CommunicationStatus, string][];

type HudProps = {
  status: SourceStatus | undefined;
  /** デモのシナリオを選べるか */
  hasScenarios: boolean;
  findInHistory: FindTraceEvents;
  inspector: Inspector;
  /** 選んでいるノード */
  pickedId: string | undefined;
  shown: ShownPart | undefined;
  onFind: (nodeId: string) => void;
};

/** 左上のパネル。接続の状態、凡例、切り替え、操作の説明、検索、絞り込み */
export function Hud({
  status,
  hasScenarios,
  findInHistory,
  inspector,
  pickedId,
  shown,
  onFind,
}: HudProps) {
  const t = useMessages();
  const drawnPercent = useDrawing(selectDrawnPercent);
  // 過去は履歴から全件を再生するので、今の間引きは関係ない
  const isPast = useCommunicationStats(selectIsPast);
  return (
    <header className="hud">
      <div className="hud-title">
        <h1>hotaru</h1>
        <LanguageSwitch />
      </div>
      <p role="status" className={status === "reconnecting" ? "hud-warning" : undefined}>
        {status === undefined ? "" : t.sourceStatus[status]}
      </p>
      {hasScenarios && <ScenarioSelect />}
      {drawnPercent !== undefined && !isPast && <p>{t.drawnPart(drawnPercent)}</p>}
      <TrafficOverview />
      <div className="hud-row">
        <ul className="legend">
          {LEGEND.map(function renderLegendItem([status, color]) {
            return (
              <li key={status}>
                <span
                  className="dot"
                  style={{ background: color, boxShadow: `0 0 8px ${color}` }}
                />
                {status}
              </li>
            );
          })}
        </ul>
        <GroupingSwitch />
      </div>
      <p className="hint hint-mouse">{t.hint}</p>
      <p className="hint hint-touch">{t.touchHint}</p>
      <SearchBox findInHistory={findInHistory} inspector={inspector} onFind={onFind} />
      <FilterSwitch pickedId={pickedId} shown={shown} isPaused={inspector.timeline !== undefined} />
    </header>
  );
}
