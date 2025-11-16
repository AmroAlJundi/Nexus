"use client";

import { useState } from "react";
import { ChatMessage, WorkflowDAG, DAGNode } from "@/lib/types";
import ChatHistory from "@/components/ChatHistory";
import DAGVisualization from "@/components/DAGVisualization";
import TaskList from "@/components/TaskList";

export default function Home() {
  const [request, setRequest] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [dag, setDag] = useState<WorkflowDAG | null>(null);
  const [status, setStatus] = useState<"idle" | "planning" | "ready" | "executing">("idle");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!request.trim()) return;

    setLoading(true);
    setError(null);
    setStatus("planning");
    setChatHistory([]);
    setDag(null);

    try {
      const response = await fetch("/api/workflow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request, stream: true }),
      });

      if (!response.ok) {
        throw new Error("Failed to process request");
      }

      // Read streaming response
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error("No response body");
      }

      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Process complete messages (lines starting with "data: ")
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const jsonStr = line.slice(6);
            try {
              const event = JSON.parse(jsonStr);

              if (event.type === "message") {
                setChatHistory((prev) => [...prev, event.data]);
              } else if (event.type === "dag") {
                setDag(event.data);
              } else if (event.type === "done") {
                setStatus("ready");
                setLoading(false);
              } else if (event.type === "error") {
                throw new Error(event.data);
              }
            } catch (parseError) {
              console.error("Failed to parse event:", jsonStr);
            }
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      setStatus("idle");
      setLoading(false);
    }
  };

  const handleTaskToggle = (nodeId: string) => {
    if (!dag) return;

    setDag({
      ...dag,
      nodes: dag.nodes.map(node =>
        node.id === nodeId ? { ...node, completed: !node.completed } : node
      ),
    });
  };

  const handleStartExecution = () => {
    setStatus("executing");
  };

  const exampleRequests = [
    "Onboard new faculty member Dr. Jane Smith in Commerce School, starting January 15th",
    "Fix broken projector in Monroe Hall room 204",
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-5xl font-bold text-slate-900 mb-2">Nexus</h1>
          <p className="text-lg text-slate-600">
            Multi-Agent Workflow Orchestrator for University Operations
          </p>
        </div>

        {/* Request Input */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="request" className="block text-sm font-medium text-slate-700 mb-2">
                Describe your request
              </label>
              <textarea
                id="request"
                value={request}
                onChange={(e) => setRequest(e.target.value)}
                className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                rows={3}
                placeholder="E.g., Onboard new faculty member or Fix broken equipment..."
                disabled={loading}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="text-sm text-slate-600">Examples:</span>
              {exampleRequests.map((example, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setRequest(example)}
                  className="text-sm px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-full transition-colors"
                  disabled={loading}
                >
                  {example.length > 50 ? example.substring(0, 50) + "..." : example}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={loading || !request.trim()}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-medium py-3 px-6 rounded-lg transition-colors"
            >
              {loading ? "Processing..." : "Generate Workflow"}
            </button>
          </form>

          {error && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
              <strong>Error:</strong> {error}
            </div>
          )}
        </div>

        {/* Status Indicator */}
        {status !== "idle" && (
          <div className="mb-6 flex items-center justify-center gap-3">
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${status === "planning" ? "bg-yellow-500 animate-pulse" : "bg-green-500"}`} />
              <span className="text-sm font-medium text-slate-700">
                {status === "planning" && "Planning workflow..."}
                {status === "ready" && "Workflow ready for approval"}
                {status === "executing" && "Executing workflow..."}
              </span>
            </div>
          </div>
        )}

        {/* Results */}
        {chatHistory.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Live Chat Panel - Always show during planning */}
            <div className="bg-white rounded-lg shadow-lg p-6">
              <div className="flex items-center gap-2 mb-4">
                <h2 className="text-xl font-bold text-slate-900">Agent Discussion</h2>
                {status === "planning" && (
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse" />
                    <span className="text-sm text-yellow-600 font-medium">Live</span>
                  </div>
                )}
              </div>
              <ChatHistory messages={chatHistory} />
            </div>

            {/* DAG Visualization - Only show when ready */}
            {dag && (
              <div className="bg-white rounded-lg shadow-lg p-6">
                <h2 className="text-xl font-bold text-slate-900 mb-4">Workflow Graph</h2>
                <DAGVisualization dag={dag} />
              </div>
            )}

            {/* Placeholder during planning */}
            {!dag && status === "planning" && (
              <div className="bg-white rounded-lg shadow-lg p-6 flex items-center justify-center">
                <div className="text-center text-slate-500">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                  <p className="text-sm">Building workflow graph...</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Task List */}
        {dag && (
          <div className="mt-6 bg-white rounded-lg shadow-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-slate-900">Task Execution</h2>
              {status === "ready" && (
                <button
                  onClick={handleStartExecution}
                  className="bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
                >
                  Approve & Start
                </button>
              )}
            </div>
            <TaskList
              nodes={dag.nodes}
              edges={dag.edges}
              onTaskToggle={handleTaskToggle}
              allowEditing={status === "executing"}
            />
          </div>
        )}
      </div>
    </div>
  );
}
