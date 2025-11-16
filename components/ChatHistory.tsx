import { ChatMessage } from "@/lib/types";
import { useEffect, useRef } from "react";

interface ChatHistoryProps {
  messages: ChatMessage[];
}

export default function ChatHistory({ messages }: ChatHistoryProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="space-y-4 max-h-[600px] overflow-y-auto">
      {messages.map((msg, idx) => (
        <div
          key={idx}
          className={`p-4 rounded-lg ${
            msg.agentId === "coordinator"
              ? "bg-blue-50 border border-blue-200"
              : "bg-slate-50 border border-slate-200"
          }`}
        >
          <div className="flex items-center gap-2 mb-2">
            <div
              className={`w-2 h-2 rounded-full ${
                msg.agentId === "coordinator" ? "bg-blue-500" : "bg-slate-500"
              }`}
            />
            <span className="font-semibold text-slate-900">{msg.agentName}</span>
            <span className="text-xs text-slate-500">
              {new Date(msg.timestamp).toLocaleTimeString()}
            </span>
          </div>
          <p className="text-sm text-slate-700 whitespace-pre-wrap">{msg.message}</p>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
