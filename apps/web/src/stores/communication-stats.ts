import { create } from "zustand";
import type { CommunicationEvent } from "../model/communication-event.ts";
import { edgeKey } from "../model/topology.ts";

export type TrafficSummary = {
  count: number;
  errorCount: number;
  totalDurationMs: number;
  maxDurationMs: number;
};

export type EdgeStats = TrafficSummary & {
  source: string;
  target: string;
  protocol: string;
  lastOperation: string;
};

export type NodeStats = {
  incoming: TrafficSummary;
  outgoing: TrafficSummary;
  callers: readonly string[];
  callees: readonly string[];
};

const EMPTY_SUMMARY: TrafficSummary = {
  count: 0,
  errorCount: 0,
  totalDurationMs: 0,
  maxDurationMs: 0,
};

function addTraffic(summary: TrafficSummary, other: TrafficSummary): TrafficSummary {
  return {
    count: summary.count + other.count,
    errorCount: summary.errorCount + other.errorCount,
    totalDurationMs: summary.totalDurationMs + other.totalDurationMs,
    maxDurationMs: Math.max(summary.maxDurationMs, other.maxDurationMs),
  };
}

/** 通信 1 件を経路ごとの集計に足し込む。React が変化を検知できるよう新しい Map を返す。 */
export function recordEvent(
  edges: ReadonlyMap<string, EdgeStats>,
  event: CommunicationEvent,
): Map<string, EdgeStats> {
  const key = edgeKey(event.source, event.target);
  const current = edges.get(key);
  const traffic = addTraffic(current ?? EMPTY_SUMMARY, {
    count: 1,
    errorCount: event.status === "error" ? 1 : 0,
    totalDurationMs: event.durationMs,
    maxDurationMs: event.durationMs,
  });
  const next = new Map(edges);
  next.set(key, {
    ...traffic,
    source: event.source,
    target: event.target,
    protocol: event.protocol,
    lastOperation: event.operation,
  });
  return next;
}

/** サービス単位の受信・送信を、経路ごとの集計から組み立てる。 */
export function summarizeNode(edges: Iterable<EdgeStats>, nodeId: string): NodeStats {
  let incoming = EMPTY_SUMMARY;
  let outgoing = EMPTY_SUMMARY;
  const callers: string[] = [];
  const callees: string[] = [];
  for (const edge of edges) {
    if (edge.target === nodeId) {
      incoming = addTraffic(incoming, edge);
      callers.push(edge.source);
    }
    if (edge.source === nodeId) {
      outgoing = addTraffic(outgoing, edge);
      callees.push(edge.target);
    }
  }
  return { incoming, outgoing, callers: callers.sort(), callees: callees.sort() };
}

type CommunicationStatsState = {
  edges: ReadonlyMap<string, EdgeStats>;
  record: (event: CommunicationEvent) => void;
};

export const useCommunicationStats = create<CommunicationStatsState>()((set) => ({
  edges: new Map(),
  record: (event) => set((state) => ({ edges: recordEvent(state.edges, event) })),
}));
