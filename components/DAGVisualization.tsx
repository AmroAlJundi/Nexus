"use client";

import { useEffect, useRef } from "react";
import mermaid from "mermaid";
import { WorkflowDAG } from "@/lib/types";
import { getAgentById } from "@/lib/agents";

interface DAGVisualizationProps {
  dag: WorkflowDAG;
}

export default function DAGVisualization({ dag }: DAGVisualizationProps) {
  const mermaidRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    mermaid.initialize({
      startOnLoad: true,
      theme: "default",
      securityLevel: "loose",
      flowchart: {
        useMaxWidth: true,
        htmlLabels: true,
        rankSpacing: 80,
        nodeSpacing: 50,
      },
    });
  }, []);

  useEffect(() => {
    if (mermaidRef.current && dag) {
      const mermaidCode = generateMermaidCode(dag);
      mermaidRef.current.innerHTML = `<pre class="mermaid">${mermaidCode}</pre>`;
      mermaid.run({
        querySelector: ".mermaid",
      });
    }
  }, [dag]);

  return (
    <div className="space-y-4">
      {/* Legend */}
      <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
        <h3 className="text-sm font-bold text-slate-900 mb-3">Legend</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="font-semibold text-slate-900 mb-2">Node Types:</p>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-blue-100 border-2 border-blue-500 rounded"></div>
                <span className="text-slate-900">Action</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-yellow-100 border-2 border-yellow-500 rounded-full"></div>
                <span className="text-slate-900">Record</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-green-100 border-2 border-green-500" style={{ borderRadius: '2px' }}></div>
                <span className="text-slate-900">Communicate</span>
              </div>
            </div>
          </div>
          <div>
            <p className="font-semibold text-slate-900 mb-2">Edge Types:</p>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-10 h-0.5 bg-slate-800"></div>
                <span className="text-slate-900">Dependency</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-10 h-0.5 border-b-2 border-dotted border-slate-800"></div>
                <span className="text-slate-900">Alternative</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Graph */}
      <div className="overflow-x-auto">
        <div ref={mermaidRef} className="flex justify-center" />
      </div>
    </div>
  );
}

function generateMermaidCode(dag: WorkflowDAG): string {
  const lines: string[] = ["graph TB"]; // TB = Top to Bottom for vertical layout

  // Define node styles based on type
  const nodeStyles: Record<string, string> = {
    action: "fill:#dbeafe,stroke:#3b82f6,stroke-width:2px",
    record: "fill:#fef3c7,stroke:#f59e0b,stroke-width:2px",
    communicate: "fill:#dcfce7,stroke:#22c55e,stroke-width:2px",
  };

  // Add nodes
  dag.nodes.forEach((node) => {
    const shape = node.type === "action" ? "[]" : node.type === "record" ? "[()]" : "{}";
    const status = node.completed ? "✓ " : "";

    // Get agent name for display
    const agent = node.assignedAgent ? getAgentById(node.assignedAgent) : null;
    const agentName = agent ? agent.name.replace(" Agent", "") : "Unknown";

    // Create multi-line label with agent name
    const label = `${status}${node.label.replace(/"/g, "'")}`;
    const labelWithAgent = `${label}<br/><small>[${agentName}]</small>`;

    if (shape === "[]") {
      lines.push(`  ${node.id}["${labelWithAgent}"]`);
    } else if (shape === "[()]") {
      lines.push(`  ${node.id}[("${labelWithAgent}")]`);
    } else {
      lines.push(`  ${node.id}{"${labelWithAgent}"}`);
    }

    // Add styling
    lines.push(`  style ${node.id} ${nodeStyles[node.type]}`);

    if (node.completed) {
      lines.push(`  style ${node.id} fill:#d1fae5,stroke:#10b981,stroke-width:3px`);
    }
  });

  // Add edges
  dag.edges.forEach((edge) => {
    let edgeStyle = "";
    if (edge.type === "dependency") {
      edgeStyle = "-->"; // Solid arrow
    } else if (edge.type === "alternative") {
      edgeStyle = "-.->"; // Dotted arrow
    }

    const label = edge.condition ? `|${edge.condition}|` : "";
    lines.push(`  ${edge.from} ${edgeStyle}${label} ${edge.to}`);
  });

  return lines.join("\n");
}
