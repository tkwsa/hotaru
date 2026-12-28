import { TraceBuffer } from "../model/trace-buffer.ts";

/** 直近のトレース。ページを開いている間だけ残る */
export const TRACES = new TraceBuffer();
