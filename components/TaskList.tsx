import { DAGNode, DAGEdge } from "@/lib/types";
import { getAgentById } from "@/lib/agents";

interface TaskListProps {
  nodes: DAGNode[];
  edges: DAGEdge[];
  onTaskToggle: (nodeId: string) => void;
  allowEditing: boolean;
}

export default function TaskList({ nodes, edges, onTaskToggle, allowEditing }: TaskListProps) {
  const getNodeDependencies = (nodeId: string): string[] => {
    return edges
      .filter(edge => edge.to === nodeId && edge.type === "dependency")
      .map(edge => edge.from);
  };

  const getNodeLabel = (nodeId: string): string => {
    const node = nodes.find(n => n.id === nodeId);
    return node ? node.label : nodeId;
  };

  const getNodeTypeColor = (type: string) => {
    switch (type) {
      case "action":
        return "bg-blue-100 text-blue-800 border-blue-300";
      case "record":
        return "bg-yellow-100 text-yellow-800 border-yellow-300";
      case "communicate":
        return "bg-green-100 text-green-800 border-green-300";
      default:
        return "bg-slate-100 text-slate-800 border-slate-300";
    }
  };

  const getAgentColor = (agentId: string) => {
    switch (agentId) {
      case "it_agent":
        return "bg-purple-100 text-purple-800 border-purple-300";
      case "facilities_agent":
        return "bg-orange-100 text-orange-800 border-orange-300";
      case "hr_agent":
        return "bg-pink-100 text-pink-800 border-pink-300";
      case "registrar_agent":
        return "bg-cyan-100 text-cyan-800 border-cyan-300";
      default:
        return "bg-slate-100 text-slate-800 border-slate-300";
    }
  };

  const completedCount = nodes.filter(n => n.completed).length;
  const totalCount = nodes.length;
  const progress = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  return (
    <div className="space-y-4">
      {/* Progress Bar */}
      <div className="mb-6">
        <div className="flex justify-between text-sm text-slate-600 mb-2">
          <span>Progress</span>
          <span>{completedCount} / {totalCount} tasks completed</span>
        </div>
        <div className="w-full bg-slate-200 rounded-full h-3">
          <div
            className="bg-green-600 h-3 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Legend */}
      <div className="grid grid-cols-2 gap-4 text-sm mb-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
        <div>
          <p className="font-bold text-slate-900 mb-2">Task Types:</p>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-blue-500 rounded" />
              <span className="text-slate-900">Action</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-yellow-500 rounded" />
              <span className="text-slate-900">Record</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-green-500 rounded" />
              <span className="text-slate-900">Communicate</span>
            </div>
          </div>
        </div>
        <div>
          <p className="font-bold text-slate-900 mb-2">Departments:</p>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-purple-500 rounded" />
              <span className="text-slate-900">IT Services</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-orange-500 rounded" />
              <span className="text-slate-900">Facilities</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-pink-500 rounded" />
              <span className="text-slate-900">HR</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-cyan-500 rounded" />
              <span className="text-slate-900">Registrar</span>
            </div>
          </div>
        </div>
      </div>

      {/* Task Items */}
      <div className="space-y-3">
        {nodes.map((node) => {
          const dependencies = getNodeDependencies(node.id);
          const allDependenciesComplete = dependencies.every(depId => {
            const depNode = nodes.find(n => n.id === depId);
            return depNode?.completed;
          });

          const canExecute = allowEditing && (dependencies.length === 0 || allDependenciesComplete);

          return (
            <div
              key={node.id}
              className={`border rounded-lg p-4 transition-all ${
                node.completed
                  ? "bg-green-50 border-green-300"
                  : canExecute
                  ? "bg-white border-slate-300"
                  : "bg-slate-50 border-slate-200 opacity-60"
              }`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={node.completed}
                  onChange={() => onTaskToggle(node.id)}
                  disabled={!allowEditing || (!canExecute && !node.completed)}
                  className="mt-1 w-5 h-5 text-green-600 rounded focus:ring-2 focus:ring-green-500"
                />

                <div className="flex-1">
                  <div className="flex items-center flex-wrap gap-2 mb-2">
                    <h3 className={`font-semibold ${node.completed ? "line-through text-slate-500" : "text-slate-900"}`}>
                      {node.label}
                    </h3>
                    {node.assignedAgent && (
                      <span className={`text-xs px-2 py-1 rounded border font-medium ${getAgentColor(node.assignedAgent)}`}>
                        {getAgentById(node.assignedAgent)?.name.replace(" Agent", "") || node.assignedAgent}
                      </span>
                    )}
                    <span className={`text-xs px-2 py-1 rounded border ${getNodeTypeColor(node.type)}`}>
                      {node.type}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600 mb-2">{node.description}</p>

                  {dependencies.length > 0 && (
                    <div className="mt-2 text-xs text-slate-500">
                      <span className="font-medium">Dependencies:</span>{" "}
                      {dependencies.map((depId, idx) => (
                        <span key={depId}>
                          {getNodeLabel(depId)}
                          {idx < dependencies.length - 1 ? ", " : ""}
                        </span>
                      ))}
                    </div>
                  )}

                  {!canExecute && !node.completed && dependencies.length > 0 && (
                    <div className="mt-2 text-xs text-amber-600 font-medium">
                      Waiting for dependencies to complete
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
