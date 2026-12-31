import { EN_DEMO } from "./demo-messages.ts";
import { EN_FILTER } from "./filter-messages.ts";
import { EN_INCIDENT } from "./incident-messages.ts";
import { EN_KINDS } from "./kind-messages.ts";
import { EN_LOGS } from "./log-messages.ts";
import type { Messages } from "./messages.ts";
import { EN_PLACES } from "./place-messages.ts";
import { EN_SLOW } from "./slow-messages.ts";
import { EN_TIME_BAR } from "./time-bar-messages.ts";
import { EN_TRACE_LIST } from "./trace-list-messages.ts";
import { EN_TRAFFIC } from "./traffic-messages.ts";
import { EN_TRENDS } from "./trend-messages.ts";

/** 英語（既定） */
export const EN_MESSAGES: Messages = {
  sourceStatus: {
    demo: "Showing simulated traffic",
    connecting: "Connecting to the server…",
    open: "Receiving from the server",
    reconnecting: "Lost the connection to the server. Reconnecting…",
  },
  drawnPart(percent) {
    return `Busy: about ${percent}% of calls drawn, all counted`;
  },
  hint: "Scroll to zoom / drag to move / click for details",
  touchHint: "Pinch to zoom / drag to move / tap for details",
  languageSwitch: "Language",
  canvas: {
    arranging: "Arranging the graph…",
    failed: "Could not arrange the graph. Try reloading the page.",
    initError(message) {
      return `Could not initialize the renderer: ${message}`;
    },
    renderStats(fps, particles) {
      const unit = particles === 1 ? "particle" : "particles";
      return `${fps} fps / ${particles.toLocaleString("en")} ${unit}`;
    },
    fitToView: "Fit to view",
  },
  detail: {
    label: "Communication details",
    close: "Close",
    incoming: "Incoming",
    outgoing: "Outgoing",
    callers: "Callers",
    callees: "Callees",
    noTraffic: "No traffic yet",
    protocol: "Protocol",
    lastOperation: "Last operation",
    errorCount(count) {
      const unit = count === 1 ? "error" : "errors";
      return `${count.toLocaleString("en")} ${unit}`;
    },
  },
  demo: EN_DEMO,
  filter: EN_FILTER,
  incident: EN_INCIDENT,
  logs: EN_LOGS,
  places: EN_PLACES,
  kinds: EN_KINDS,
  slow: EN_SLOW,
  timeBar: EN_TIME_BAR,
  traffic: EN_TRAFFIC,
  trends: EN_TRENDS,
  traces: {
    label: "Trace",
    list: EN_TRACE_LIST,
    empty: "No matching traces",
    back: "← Back",
    failed: "Failed",
    replay: "Replay",
    stopReplay: "Stop",
    replaying(seconds) {
      return `replaying over ${seconds} s`;
    },
    search: { service: "Find a service or trace ID", host: "Find a host or trace ID" },
    notInHistory: "No such name, and no such trace in the history",
    searching: "Searching the history…",
    searchFailed: "Could not search the history",
    callCount(count) {
      const unit = count === 1 ? "call" : "calls";
      return `${count.toLocaleString("en")} ${unit}`;
    },
    atLeast(calls) {
      return `${calls} or more`;
    },
    backfill: {
      loading: "Checking the history…",
      merged: "",
      partial: "Some of these calls are no longer in the history, so others may be missing",
      failed: "Could not check the history, so some calls may be missing",
    },
    omitted(count) {
      return `${count.toLocaleString("en")} more not shown`;
    },
  },
};
