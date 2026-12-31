import type { Selection } from "./selection.ts";

/** 障害の原因と、失敗が伝わった経路（キーは edgeKey）。それ以外は暗くする */
type IncidentHighlight = {
  kind: "incident";
  cause: string;
  edges: ReadonlySet<string>;
  services: ReadonlySet<string>;
};

/** 開いているトレース（経路のキーは edgeKey） */
export type TraceHighlight = {
  kind: "trace";
  nodes: ReadonlySet<string>;
  edges: ReadonlySet<string>;
  failedEdges: ReadonlySet<string>;
  /** 通っていないものを暗くする。省略した通信があると、通っていないとは言えないので false */
  dimsOthers: boolean;
  /** 線の無い通信を選んだとき、そのノード */
  selected?: string | undefined;
  /** 起きている障害の、原因の疑いがあるサービス */
  cause?: string | undefined;
};

/** グラフの一部（経路のキーは edgeKey） */
export type GraphPart = {
  nodes: ReadonlySet<string>;
  edges: ReadonlySet<string>;
  /** 失敗した経路を集めたもの。集計が追いつく前の新しい失敗も、この一部とみなす */
  isFailing: boolean;
};

/** 絞り込み。part に無いものを暗くし、選んだものと障害の原因は part に無くても示す */
export type FilteredHighlight = {
  kind: "filtered";
  part: GraphPart;
  picked: Selection | IncidentHighlight | undefined;
};

/** グラフで強調するもの。選択そのものか、1 つのトレースか、障害か、それらに絞り込みを重ねたもの */
export type Highlight = Selection | TraceHighlight | IncidentHighlight | FilteredHighlight;
