export type Point = {
  x: number;
  y: number;
};

export type TopologyNode = {
  id: string;
  label: string;
};

export type TopologyEdge = {
  source: string;
  target: string;
};

export type Topology = {
  nodes: readonly TopologyNode[];
  edges: readonly TopologyEdge[];
};

/** source → target の向き付きでエッジを識別するキー。 */
export function edgeKey(source: string, target: string): string {
  return `${source}\u0000${target}`;
}
