import { Agent, ChatMessage, WorkflowDAG, DAGNode, DAGEdge } from "./types";
import { getLLMClient, LLMMessage } from "./llm";
import { getRelevantAgents, AGENTS } from "./agents";

export type MessageCallback = (message: ChatMessage) => void;

export class Coordinator {
  private llm = getLLMClient();

  async orchestrateWorkflow(
    request: string,
    onMessage?: MessageCallback
  ): Promise<{
    chatHistory: ChatMessage[];
    dag: WorkflowDAG;
  }> {
    // Step 1: Identify relevant agents
    const relevantAgents = getRelevantAgents(request);

    if (relevantAgents.length === 0) {
      throw new Error("No relevant agents found for this request");
    }

    // Step 2: Simulate group chat discussion
    const chatHistory = await this.simulateGroupChat(request, relevantAgents, onMessage);

    // Step 3: Build DAG from the discussion
    const dag = await this.buildDAGFromChat(request, chatHistory, relevantAgents);

    return { chatHistory, dag };
  }

  private async simulateGroupChat(request: string, agents: Agent[], onMessage?: MessageCallback): Promise<ChatMessage[]> {
    const chatHistory: ChatMessage[] = [];

    // Coordinator introduces the request
    const introMessage: ChatMessage = {
      agentId: "coordinator",
      agentName: "Coordinator",
      message: `New request received: "${request}"\n\nRelevant agents identified: ${agents.map(a => a.name).join(", ")}\n\nLet's discuss what needs to be done.`,
      timestamp: Date.now(),
    };
    chatHistory.push(introMessage);
    onMessage?.(introMessage);

    // Each agent proposes tasks
    for (const agent of agents) {
      const agentResponse = await this.getAgentProposal(request, agent, agents);
      const agentMessage: ChatMessage = {
        agentId: agent.id,
        agentName: agent.name,
        message: agentResponse,
        timestamp: Date.now(),
      };
      chatHistory.push(agentMessage);
      onMessage?.(agentMessage);
    }

    // Coordinator synthesizes
    const synthesis = await this.synthesizeDiscussion(request, chatHistory, agents);
    const synthesisMessage: ChatMessage = {
      agentId: "coordinator",
      agentName: "Coordinator",
      message: synthesis,
      timestamp: Date.now(),
    };
    chatHistory.push(synthesisMessage);
    onMessage?.(synthesisMessage);

    return chatHistory;
  }

  private async getAgentProposal(request: string, agent: Agent, allAgents: Agent[]): Promise<string> {
    const capabilitiesText = agent.capabilities
      .map(cap => `${cap.name} (${cap.type}): ${cap.description}`)
      .join("\n");

    const systemPrompt = `You are the ${agent.name} in a university administrative system.

Your capabilities:
${capabilitiesText}

Recent accomplishments: ${agent.accomplishedTasks.join("; ")}

Other agents in this discussion: ${allAgents.filter(a => a.id !== agent.id).map(a => a.name).join(", ")}

Your role is to propose specific tasks YOU can accomplish to help fulfill the request. Be concrete and specific. Mention any dependencies on other agents' tasks. When proposing tasks, use the capability names and types listed above.`;

    const userPrompt = `Request: "${request}"

Based on your capabilities, what tasks can you accomplish to help with this request? List specific actions you can take, and note any dependencies on tasks from other agents.`;

    const response = await this.llm.chat([
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ], { temperature: 0.7, maxTokens: 500 });

    return response;
  }

  private async synthesizeDiscussion(request: string, chatHistory: ChatMessage[], agents: Agent[]): Promise<string> {
    const systemPrompt = `You are the Coordinator agent responsible for synthesizing the group discussion and creating a clear execution plan.

Review what each agent has proposed and create a summary of the complete workflow.`;

    const discussion = chatHistory
      .filter(msg => msg.agentId !== "coordinator")
      .map(msg => `${msg.agentName}: ${msg.message}`)
      .join("\n\n");

    const userPrompt = `Request: "${request}"

Agent proposals:
${discussion}

Synthesize this into a clear summary of what will be done, highlighting task dependencies and the overall workflow.`;

    const response = await this.llm.chat([
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ], { temperature: 0.5, maxTokens: 600 });

    return response;
  }

  private async buildDAGFromChat(request: string, chatHistory: ChatMessage[], agents: Agent[]): Promise<WorkflowDAG> {
    const systemPrompt = `You are a workflow DAG builder. Based on a group chat discussion between agents, you need to extract a structured directed acyclic graph (DAG) of tasks.

Node types:
- "action": A concrete action to be performed (e.g., create account, book room, configure system)
- "record": Recording or documenting something (e.g., create employee record, log in system, submit form)
- "communicate": Communication with a person or system (e.g., send email, notify department)

IMPORTANT: When agents mentioned capabilities in their proposals, they included the capability type (action/record/communicate). Use those types when creating nodes for those capabilities. This ensures consistency between what agents proposed and the final workflow.

Edge types:
- "dependency": Task B depends on task A completing first (solid arrow)
- "alternative": Task B is one possible path based on outcome from task A (dotted arrow)

Note: Tasks that can happen simultaneously should simply have no edges between them (they are parallel by default).

Return a JSON object with this exact structure:
{
  "nodes": [
    {
      "id": "unique_id",
      "type": "action" | "record" | "communicate",
      "label": "Short label",
      "description": "Detailed description",
      "assignedAgent": "agent_id"
    }
  ],
  "edges": [
    {
      "id": "edge_id",
      "from": "node_id",
      "to": "node_id",
      "type": "dependency" | "alternative",
      "condition": "required condition description for alternative edges (e.g., 'if approved', 'if room available')"
    }
  ]
}

IMPORTANT: Return ONLY valid JSON, no markdown formatting or code blocks.`;

    const discussion = chatHistory
      .map(msg => `${msg.agentName}: ${msg.message}`)
      .join("\n\n");

    const userPrompt = `Request: "${request}"

Available agents and their IDs:
${agents.map(a => `- ${a.id}: ${a.name}`).join("\n")}

Discussion:
${discussion}

Extract the workflow DAG as JSON:`;

    const response = await this.llm.chat([
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ], { temperature: 0.3, maxTokens: 4000 });

    // Parse JSON response
    try {
      // Remove markdown code blocks if present
      let jsonStr = response.trim();

      // Check if response is wrapped in markdown code blocks
      if (jsonStr.startsWith("```")) {
        // Find the first newline after opening ```
        const firstNewline = jsonStr.indexOf("\n");
        if (firstNewline !== -1) {
          jsonStr = jsonStr.substring(firstNewline + 1);
        }

        // Remove closing ```
        const lastBackticks = jsonStr.lastIndexOf("```");
        if (lastBackticks !== -1) {
          jsonStr = jsonStr.substring(0, lastBackticks);
        }
      }

      jsonStr = jsonStr.trim();

      const dag = JSON.parse(jsonStr);

      // Add completed: false to all nodes
      dag.nodes = dag.nodes.map((node: DAGNode) => ({
        ...node,
        completed: false,
      }));

      // Fix any edges that still use "conditional" instead of "alternative"
      dag.edges = dag.edges.map((edge: DAGEdge) => ({
        ...edge,
        type: edge.type === "conditional" ? "alternative" : edge.type,
      }));

      return dag as WorkflowDAG;
    } catch (error) {
      console.error("Failed to parse DAG JSON. Error:", error instanceof Error ? error.message : error);
      console.error("Raw LLM response:", response);
      console.error("Processed JSON string:", jsonStr);
      throw new Error(`Failed to parse workflow DAG from LLM response: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}
