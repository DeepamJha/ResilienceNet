import { PlaybookNode, PlaybookEdge } from "../src/types/contracts";

export const DEFAULT_PLAYBOOK_NODES: PlaybookNode[] = [
  {
    id: "node-1-trigger",
    type: "TRIGGER",
    position: { x: 50, y: 120 },
    data: {
      label: "500 Error Spike Detected",
      requiresApproval: false,
      config: { threshold: 25, windowSeconds: 60 },
    },
  },
  {
    id: "node-2-logs",
    type: "LOG_QUERY",
    position: { x: 300, y: 120 },
    data: {
      label: "Fetch Last 50 Anomaly Logs",
      requiresApproval: false,
      config: { limit: 50, statusCode: 500 },
    },
  },
  {
    id: "node-3-triage",
    type: "TRIAGE",
    position: { x: 550, y: 120 },
    data: {
      label: "Evaluate Severity Score (Rule/AI)",
      requiresApproval: false,
      config: { strategy: "RULE_BASED_V1" },
    },
  },
  {
    id: "node-4-condition",
    type: "CONDITION",
    position: { x: 800, y: 120 },
    data: {
      label: "Is Severity Score > 8?",
      requiresApproval: false,
      config: { minScore: 8 },
    },
  },
  {
    id: "node-5-action",
    type: "ACTION",
    position: { x: 1050, y: 120 },
    data: {
      label: "Replay DLQ Webhooks & Alert On-Call",
      requiresApproval: true,
      config: { actionType: "REPLAY_DLQ_BATCH", maxBatchSize: 500 },
    },
  },
];

export const DEFAULT_PLAYBOOK_EDGES: PlaybookEdge[] = [
  { id: "e1-2", source: "node-1-trigger", target: "node-2-logs", conditionBranch: "ALWAYS" },
  { id: "e2-3", source: "node-2-logs", target: "node-3-triage", conditionBranch: "ALWAYS" },
  { id: "e3-4", source: "node-3-triage", target: "node-4-condition", conditionBranch: "ALWAYS" },
  { id: "e4-5", source: "node-4-condition", target: "node-5-action", conditionBranch: "TRUE" },
];
