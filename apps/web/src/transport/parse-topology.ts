import type { Topology, TopologyEdge, TopologyNode } from "../model/topology.ts";
import {
  field,
  isNonEmptyString,
  isObject,
  isOptionalKind,
  isString,
  ServerMessageError,
} from "./json-guards.ts";

function parseNode(value: unknown): TopologyNode {
  if (!isObject(value)) {
    throw new ServerMessageError("a topology node must be an object");
  }
  return {
    id: field(value, "id", isNonEmptyString, "a non-empty string"),
    label: field(value, "label", isString, "a string"),
    kind: field(value, "kind", isOptionalKind, "a known kind"),
  };
}

export function parseEdge(value: unknown): TopologyEdge {
  if (!isObject(value)) {
    throw new ServerMessageError("a topology edge must be an object");
  }
  return {
    source: field(value, "source", isNonEmptyString, "a non-empty string"),
    target: field(value, "target", isNonEmptyString, "a non-empty string"),
  };
}

export function parseTopology(value: unknown): Topology {
  if (!isObject(value)) {
    throw new ServerMessageError('"topology" must be an object');
  }
  const nodes = field(value, "nodes", Array.isArray, "an array");
  const edges = field(value, "edges", Array.isArray, "an array");
  return { nodes: nodes.map(parseNode), edges: edges.map(parseEdge) };
}
