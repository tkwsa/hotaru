import { useState } from "react";
import { MAX_LISTED_TRACES, type TraceListing } from "../../model/trace-summary.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";
import { formatClock } from "../time-travel/format-clock.ts";
import { useFocusOnMount } from "./use-focus-on-mount.ts";

type ListEndProps = { listing: TraceListing; limit: number; onMore: () => void };

/** 一覧の終わり。続きを出すボタンか、続きが無い（出せない）理由 */
export function ListEnd({ listing, limit, onMore }: ListEndProps) {
  const t = useMessages().traces.list;
  const locale = useLocale(selectLocale);
  const [isMoreFocused, setIsMoreFocused] = useState(false);
  const { hasMore, recordedFrom } = listing;
  if (hasMore && limit < MAX_LISTED_TRACES) {
    return (
      <button
        type="button"
        className="trace-more"
        onClick={onMore}
        onFocus={setIsMoreFocused.bind(undefined, true)}
        onBlur={setIsMoreFocused.bind(undefined, false)}
      >
        {t.more}
      </button>
    );
  }
  return (
    <EndNote
      text={
        hasMore
          ? t.tooMany(limit)
          : t.recordedFrom(formatClock(recordedFrom, Date.now() - recordedFrom, locale))
      }
      focusOnMount={isMoreFocused}
      onLeave={setIsMoreFocused.bind(undefined, false)}
    />
  );
}

type EndNoteProps = { text: string; focusOnMount: boolean; onLeave: () => void };

/** 押したボタンが消えたときは、代わりにフォーカスを受け取る */
function EndNote({ text, focusOnMount, onLeave }: EndNoteProps) {
  const ref = useFocusOnMount<HTMLParagraphElement>(focusOnMount);
  return (
    <p ref={ref} tabIndex={-1} className="detail-empty trace-list-end" onBlur={onLeave}>
      {text}
    </p>
  );
}
