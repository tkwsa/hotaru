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
