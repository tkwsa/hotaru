import { SLOW_COLOR, STATUS_COLORS } from "../../engine/status-colors.ts";
import type { CommunicationStatus } from "../../model/communication-event.ts";
import { useMessages } from "../../stores/locale.ts";

const STATUSES = Object.entries(STATUS_COLORS) as [CommunicationStatus, string][];

/** 光の玉の色と、普段より遅い線の色 */
export function Legend() {
  const t = useMessages().slow;
  return (
    <ul className="legend">
      {STATUSES.map(function renderStatus([status, color]) {
        return (
          <li key={status}>
            <span className="dot" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
            {status}
          </li>
        );
      })}
      <li title={t.legendHint}>
        <span className="band" style={{ background: SLOW_COLOR }} />
        slow
      </li>
    </ul>
  );
}
