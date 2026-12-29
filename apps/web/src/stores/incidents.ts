import { IncidentDetector } from "../model/incident.ts";

/** 今の通信から見つけた障害。過去を見ているあいだも、今の通信で判定を続ける */
export const INCIDENTS = new IncidentDetector();
