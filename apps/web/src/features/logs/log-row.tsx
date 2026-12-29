import { useState } from "react";
import type { LogRecord } from "../../model/log-record.ts";
import { selectLocale, useLocale } from "../../stores/locale.ts";

type LogRowProps = { log: LogRecord; showsService: boolean };

/** 長いログは数行で切り、見出しを押すと全部出す。本文は選んでコピーできるよう、ボタンに入れない */
export function LogRow({ log, showsService }: LogRowProps) {
  const locale = useLocale(selectLocale);
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="log-meta"
        aria-expanded={isOpen}
        onClick={setIsOpen.bind(undefined, !isOpen)}
      >
        {new Date(log.time).toLocaleTimeString(locale)}{" "}
        <span className={`log-${log.severity}`}>{log.severity.toUpperCase()}</span>
        {showsService && ` ${log.service}`}
      </button>
      <p className={isOpen ? "log-body" : "log-body log-body-short"}>{log.body}</p>
    </>
  );
}
