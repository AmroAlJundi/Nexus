// Core type definitions for Nexus

export type NodeType = "action" | "record" | "communicate";
export type EdgeType = "dependency" | "alternative";

export interface Capability {
  name: string;
  type: NodeType;
  description: string;
}

export interface Agent {
  id: string;
  name: string;
  description: string;
  capabilities: Capability[];
  accomplishedTasks: string[];
}

export interface ChatMessage {
  agentId: string;
  agentName: string;
  message: string;
  timestamp: number;
}

export interface DAGNode {
  id: string;
  type: NodeType;
  label: string;
  description: string;
  assignedAgent?: string;
  completed: boolean;
}

export interface DAGEdge {
  id: string;
  from: string;
  to: string;
  type: EdgeType;
  condition?: string; // For alternative edges - describes the case (e.g., "if approved", "if available")
}

export interface WorkflowDAG {
  nodes: DAGNode[];
  edges: DAGEdge[];
}

export interface WorkflowSession {
  id: string;
  request: string;
  chatHistory: ChatMessage[];
  dag: WorkflowDAG | null;
  status: "planning" | "ready" | "executing" | "completed";
  createdAt: number;
}
