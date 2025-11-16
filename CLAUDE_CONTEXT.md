# Nexus - Context Document for Claude Instances

This document provides complete context for Claude AI instances working on the Nexus project. Read this to understand the full system architecture, current implementation, and how to extend it.

## Table of Contents
1. [What is Nexus?](#what-is-nexus)
2. [Problem & Solution](#problem--solution)
3. [Architecture Overview](#architecture-overview)
4. [Complete File Breakdown](#complete-file-breakdown)
5. [Type System](#type-system)
6. [Agent System](#agent-system)
7. [Workflow Orchestration](#workflow-orchestration)
8. [UI Components](#ui-components)
9. [How to Extend](#how-to-extend)
10. [Current State & Known Issues](#current-state--known-issues)
11. [Testing Scenarios](#testing-scenarios)

---

## What is Nexus?

**Nexus** is a multi-agent workflow orchestrator for university operations. It's a Next.js web application that uses AI agents to automatically plan complex cross-departmental workflows.

**Tech Stack:**
- Next.js 16.0.3 (App Router)
- TypeScript (strict mode)
- Tailwind CSS
- Mermaid.js (DAG visualization)
- Anthropic Claude API / Ollama (LLM)
- Server-Sent Events (real-time streaming)

**Current Status:** Working MVP with live demo at http://localhost:3000

---

## Problem & Solution

### The Problem: Integration Hell

Large universities have 12+ administrative systems that don't talk to each other:
- Banner (Student Information System)
- Canvas (Learning Management System)
- Workday (HR)
- SAP (Finance)
- ServiceNow (IT Service Management)
- Facilities Management systems
- etc.

When a request comes in (e.g., "Onboard new faculty member"), staff must:
1. Figure out which departments are involved
2. Determine the correct order of tasks
3. Manually coordinate across systems
4. Re-enter the same data multiple times
5. Track status via email chains and spreadsheets

### The Solution: Multi-Agent Orchestration

Nexus creates AI agents for each department (IT, HR, Facilities, Registrar). When a request comes in:

1. **Coordinator** identifies which agents are relevant (keyword matching)
2. **Agents participate in group chat** to propose tasks and identify dependencies
3. **Coordinator builds DAG** (directed acyclic graph) showing all tasks
4. **User reviews workflow** visually before anything executes
5. **User manually completes tasks** with AI guidance

**Key Insight:** We're not replacing humans or integrating systems. We're using AI to handle the routing, dependency detection, and workflow planning that currently happens in people's heads.

---

## Architecture Overview

### Request Flow

```
HTTP POST /api/workflow
    ↓
Coordinator.orchestrateWorkflow()
    ↓
getRelevantAgents(request) → [IT Agent, HR Agent, ...]
    ↓
simulateGroupChat(request, agents, onMessage)
    ├─ Coordinator: "Who can help with this request?"
    ├─ IT Agent: "I can create AD account, provision laptop..."
    ├─ HR Agent: "I can create employee record, setup payroll..."
    └─ Returns chatHistory[]
    ↓
buildDAGFromChat(chatHistory)
    ├─ LLM extracts structured JSON from natural language
    ├─ Validates nodes and edges
    └─ Returns WorkflowDAG
    ↓
Stream to client via Server-Sent Events
    ├─ "message" events → chat panel updates
    ├─ "dag" event → graph renders
    └─ "done" event → enable approval
    ↓
User clicks "Approve & Start"
    ↓
User manually completes tasks (checkboxes)
```

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────┐
│                   Next.js Frontend                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ ChatHistory  │  │DAGVisualization│ │  TaskList    │  │
│  │  Component   │  │   Component    │  │  Component   │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
└─────────────────────────────────────────────────────────┘
                           │
                           │ SSE Stream
                           ↓
┌─────────────────────────────────────────────────────────┐
│                  Next.js API Route                       │
│              /app/api/workflow/route.ts                  │
│        (Handles SSE streaming to frontend)               │
└─────────────────────────────────────────────────────────┘
                           │
                           ↓
┌─────────────────────────────────────────────────────────┐
│                   Coordinator Class                      │
│                  /lib/coordinator.ts                     │
│  ┌────────────────────────────────────────────────┐     │
│  │  orchestrateWorkflow(request, onMessage)       │     │
│  │    1. Get relevant agents                       │     │
│  │    2. Simulate group chat                       │     │
│  │    3. Build DAG from chat                       │     │
│  └────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────┘
         │                        │
         │                        │
         ↓                        ↓
┌──────────────────┐    ┌──────────────────┐
│   Agent Profiles │    │   LLM Abstraction│
│  /lib/agents.ts  │    │   /lib/llm.ts    │
│                  │    │                  │
│  - IT Agent      │    │  - Claude API    │
│  - HR Agent      │    │  - Ollama API    │
│  - Facilities    │    │                  │
│  - Registrar     │    └──────────────────┘
└──────────────────┘
```

---

## Complete File Breakdown

### `/lib/types.ts` - Type Definitions

**Purpose:** Central type definitions for the entire application

**Key Types:**

```typescript
// Node types for tasks
export type NodeType = "action" | "record" | "communicate";

// Edge types for dependencies
export type EdgeType = "dependency" | "alternative";

// Capability metadata - agents declare what they can do
export interface Capability {
  name: string;                  // e.g., "create_ad_account"
  type: NodeType;                // Agents define the type for each capability
  description: string;           // What this capability does
  // FUTURE: requirements (what data is needed) and outputs (what data is produced)
}

// Agent profile
export interface Agent {
  id: string;                    // e.g., "it_agent"
  name: string;                  // e.g., "IT Services Agent"
  description: string;           // What this agent does
  capabilities: Capability[];    // Structured capabilities with types and descriptions
  accomplishedTasks: string[];   // Recent history (for context)
}

// Chat message from an agent
export interface ChatMessage {
  agentId: string;              // Who said it
  agentName: string;            // Display name
  message: string;              // What they said
  timestamp: number;            // When (milliseconds)
}

// Task node in workflow
export interface DAGNode {
  id: string;                   // Unique ID
  type: NodeType;               // action | record | communicate
  label: string;                // Short name
  description: string;          // Full description
  assignedAgent?: string;       // Which agent owns this
  completed: boolean;           // Checkbox state
}

// Dependency/alternative edge
export interface DAGEdge {
  id: string;                   // Unique ID
  from: string;                 // Source node ID
  to: string;                   // Target node ID
  type: EdgeType;               // dependency | alternative
  condition?: string;           // For alternatives: "if approved", "if available"
}

// Complete workflow
export interface WorkflowDAG {
  nodes: DAGNode[];
  edges: DAGEdge[];
}
```

**Important Notes:**
- `NodeType`: Describes the semantic type of task (what kind of work is it?)
- `EdgeType`: "dependency" = must happen first (solid arrow), "alternative" = conditional path (dotted arrow)
- Parallel tasks have NO edges between them (siblings are parallel by default)

---

### `/lib/agents.ts` - Agent Profiles

**Purpose:** Define the 4 agent profiles and implement agent selection logic

**Key Functions:**

```typescript
// Static agent definitions
export const AGENTS: Agent[] = [
  {
    id: "it_agent",
    name: "IT Services Agent",
    description: "Manages user accounts, hardware, and technical infrastructure",
    capabilities: [
      {
        name: "create_ad_account",
        type: "action",
        description: "Create Active Directory account for new user"
      },
      {
        name: "provision_laptop",
        type: "action",
        description: "Set up and provision laptop with necessary software and configurations"
      },
      {
        name: "grant_system_access",
        type: "action",
        description: "Grant access to university systems and resources"
      },
      "setup_email",
      "configure_vpn_access",
      "install_software",
      "provision_mobile_device",
      "setup_printer_access",
      "create_network_share",
      "manage_software_licenses"
    ],
    accomplishedTasks: [
      "Created 47 AD accounts this month",
      "Provisioned 23 laptops this week",
      // ...
    ]
  },
  // ... Facilities Agent, HR Agent, Registrar Agent
];

// Get agent by ID
export function getAgentById(id?: string): Agent | undefined

// Select relevant agents based on keyword matching
export function getRelevantAgents(request: string): Agent[]
```

**Agent Selection Algorithm:**

```typescript
// Keywords for each department
const itKeywords = ["computer", "laptop", "account", "email", "vpn", ...];
const facilityKeywords = ["office", "room", "space", "building", ...];
const hrKeywords = ["employee", "hire", "payroll", "benefits", ...];
const registrarKeywords = ["course", "class", "classroom", "schedule", ...];

// Score each agent
for (const agent of AGENTS) {
  let score = 0;

  // IT Agent scoring
  if (agent.id === "it_agent") {
    score = itKeywords.filter(kw => requestLower.includes(kw)).length;
  }

  // ... similar for other agents

  if (score > 0) {
    scores.set(agent.id, score);
  }
}

// Return top 3 agents sorted by score
```

**How to Add New Agent:**
1. Add agent definition to `AGENTS` array
2. Add keywords for that agent
3. Add scoring logic in `getRelevantAgents()`
4. Add color scheme in UI components (`TaskList.tsx`, `DAGVisualization.tsx`)

---

### `/lib/llm.ts` - LLM Abstraction Layer

**Purpose:** Provide a unified interface for calling Claude or Ollama

**Key Class:**

```typescript
export interface LLMConfig {
  provider: "claude" | "ollama";
  model: string;
  apiKey?: string;        // For Claude
  baseUrl?: string;       // For Ollama
}

export interface LLMMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export class LLMClient {
  private config: LLMConfig;
  private anthropic?: Anthropic;

  constructor(config?: Partial<LLMConfig>)

  async chat(
    messages: LLMMessage[],
    options?: { temperature?: number; maxTokens?: number }
  ): Promise<string>

  private async chatClaude(...): Promise<string>
  private async chatOllama(...): Promise<string>
}
```

**Usage:**

```typescript
const llm = new LLMClient(); // Reads from env vars

const response = await llm.chat([
  { role: "system", content: "You are a helpful assistant" },
  { role: "user", content: "Hello!" }
], { temperature: 0.7, maxTokens: 1000 });
```

**Environment Variables:**
- `LLM_PROVIDER`: "claude" or "ollama"
- `LLM_MODEL`: Model name
- `ANTHROPIC_API_KEY`: For Claude
- `OLLAMA_BASE_URL`: For Ollama (default: http://localhost:11434)

**Important:** The Ollama implementation wraps responses in markdown code blocks (````json ... ```), which is handled by the coordinator's JSON parser.

---

### `/lib/coordinator.ts` - Orchestration Engine

**Purpose:** Core orchestration logic. Runs group chat and builds DAG.

**Key Class:**

```typescript
export type MessageCallback = (message: ChatMessage) => void;

export class Coordinator {
  private llm: LLMClient;

  constructor(llmConfig?: Partial<LLMConfig>)

  // Main entry point
  async orchestrateWorkflow(
    request: string,
    onMessage?: MessageCallback  // For streaming chat to UI
  ): Promise<{
    chatHistory: ChatMessage[];
    dag: WorkflowDAG;
  }>

  // Run multi-turn agent discussion
  private async simulateGroupChat(
    request: string,
    agents: Agent[],
    onMessage?: MessageCallback
  ): Promise<ChatMessage[]>

  // Extract structured DAG from chat
  private async buildDAGFromChat(
    request: string,
    chatHistory: ChatMessage[],
    agents: Agent[]
  ): Promise<WorkflowDAG>
}
```

**Group Chat Implementation:**

```typescript
// Turn 1: Coordinator asks for input
systemPrompt = `You are the Coordinator...`
userPrompt = `Request: "${request}"\n\nPlease analyze and respond.`
coordinatorResponse = await llm.chat([system, user], { temp: 0.5, tokens: 1500 })

// Turn 2: Each agent responds
for (const agent of agents) {
  systemPrompt = `You are ${agent.name}. Your capabilities: ${capabilities}...`
  userPrompt = `Coordinator said: "${coordinatorResponse}"\n\nWhat tasks can you handle?`
  agentResponse = await llm.chat([system, user], { temp: 0.5, tokens: 1500 })

  chatHistory.push({
    agentId: agent.id,
    agentName: agent.name,
    message: agentResponse,
    timestamp: Date.now()
  });

  onMessage?.(chatHistory[chatHistory.length - 1]); // Stream to UI
}
```

**DAG Building:**

```typescript
// System prompt explains the structure
systemPrompt = `
You are a workflow coordinator. Build a DAG from this discussion.

Node types:
- "action": Concrete action (create account, book room)
- "record": Documentation (create employee record, log in system)
- "communicate": Communication (send email, notify department)

Edge types:
- "dependency": Task B requires task A to complete first (solid arrow)
- "alternative": Task B is one possible path based on outcome from task A (dotted arrow)

Return JSON:
{
  "nodes": [{ id, type, label, description, assignedAgent }],
  "edges": [{ id, from, to, type, condition }]
}
`;

userPrompt = `Available agents: ${agentIds}\n\nDiscussion:\n${chatHistory}\n\nExtract the DAG:`;

response = await llm.chat([system, user], { temp: 0.3, tokens: 4000 });

// Parse JSON (handle markdown wrapping from Ollama)
let jsonStr = response.trim();
if (jsonStr.startsWith("```")) {
  // Strip markdown code blocks
  jsonStr = jsonStr.substring(jsonStr.indexOf("\n") + 1);
  jsonStr = jsonStr.substring(0, jsonStr.lastIndexOf("```"));
}
const dag = JSON.parse(jsonStr);

// Add completed: false to all nodes
dag.nodes = dag.nodes.map(node => ({ ...node, completed: false }));

// Backward compatibility: convert "conditional" to "alternative"
dag.edges = dag.edges.map(edge => ({
  ...edge,
  type: edge.type === "conditional" ? "alternative" : edge.type
}));
```

**Token Limits:**
- Group chat: 1500 tokens per message
- DAG generation: 4000 tokens (increased from 2000 to handle large workflows)

---

### `/app/api/workflow/route.ts` - API Endpoint

**Purpose:** Handle HTTP requests and stream responses via Server-Sent Events

**Implementation:**

```typescript
export async function POST(request: NextRequest) {
  const { request: userRequest, stream } = await request.json();

  if (stream) {
    // SSE streaming mode
    const encoder = new TextEncoder();

    const customReadable = new ReadableStream({
      async start(controller) {
        try {
          const coordinator = new Coordinator();

          // Stream chat messages as they arrive
          const result = await coordinator.orchestrateWorkflow(
            userRequest,
            (message: ChatMessage) => {
              const data = JSON.stringify({ type: "message", data: message });
              controller.enqueue(encoder.encode(`data: ${data}\n\n`));
            }
          );

          // Send final DAG
          const dagData = JSON.stringify({ type: "dag", data: result.dag });
          controller.enqueue(encoder.encode(`data: ${dagData}\n\n`));

          // Send completion
          const doneData = JSON.stringify({ type: "done" });
          controller.enqueue(encoder.encode(`data: ${doneData}\n\n`));

          controller.close();
        } catch (error) {
          const errorData = JSON.stringify({
            type: "error",
            data: error.message
          });
          controller.enqueue(encoder.encode(`data: ${errorData}\n\n`));
          controller.close();
        }
      }
    });

    return new NextResponse(customReadable, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive"
      }
    });
  }

  // Non-streaming mode (not currently used)
  const result = await coordinator.orchestrateWorkflow(userRequest);
  return NextResponse.json({ success: true, ...result });
}
```

**SSE Event Types:**
- `"message"`: Chat message from an agent (streamed during planning)
- `"dag"`: Complete workflow DAG (sent once after planning)
- `"done"`: Planning complete, enable approval button
- `"error"`: Error occurred, show error message

---

### `/app/page.tsx` - Main UI

**Purpose:** React component with form, chat panel, graph, and task list

**Key State:**

```typescript
const [request, setRequest] = useState("");
const [loading, setLoading] = useState(false);
const [error, setError] = useState<string | null>(null);
const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
const [dag, setDag] = useState<WorkflowDAG | null>(null);
const [status, setStatus] = useState<"idle" | "planning" | "ready" | "executing">("idle");
```

**SSE Handling:**

```typescript
const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();

  setLoading(true);
  setStatus("planning");
  setChatHistory([]);
  setDag(null);

  const response = await fetch("/api/workflow", {
    method: "POST",
    body: JSON.stringify({ request, stream: true })
  });

  const reader = response.body?.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || ""; // Keep incomplete line

    for (const line of lines) {
      if (line.startsWith("data: ")) {
        const event = JSON.parse(line.slice(6));

        if (event.type === "message") {
          setChatHistory(prev => [...prev, event.data]);
        } else if (event.type === "dag") {
          setDag(event.data);
        } else if (event.type === "done") {
          setStatus("ready");
          setLoading(false);
        } else if (event.type === "error") {
          throw new Error(event.data);
        }
      }
    }
  }
};
```

**Task Completion:**

```typescript
const handleTaskToggle = (nodeId: string) => {
  setDag({
    ...dag,
    nodes: dag.nodes.map(node =>
      node.id === nodeId ? { ...node, completed: !node.completed } : node
    )
  });
};
```

---

### `/components/ChatHistory.tsx` - Agent Discussion Panel

**Purpose:** Display live agent chat with auto-scroll

**Implementation:**

```typescript
export default function ChatHistory({ messages }: { messages: ChatMessage[] }) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="space-y-4 max-h-[600px] overflow-y-auto">
      {messages.map((msg, idx) => (
        <div key={idx} className={
          msg.agentId === "coordinator"
            ? "bg-blue-50 rounded-lg p-4 border border-blue-200"
            : "bg-slate-50 rounded-lg p-4 border border-slate-200"
        }>
          <div className="flex items-center gap-2 mb-2">
            <span className="font-semibold text-slate-900">
              {msg.agentName}
            </span>
            <span className="text-xs text-slate-500">
              {new Date(msg.timestamp).toLocaleTimeString()}
            </span>
          </div>
          <p className="text-slate-700">{msg.message}</p>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
```

**Styling:**
- Coordinator messages: Blue background
- Agent messages: Slate background
- Max height: 600px with overflow scroll
- Auto-scroll to bottom on new messages

---

### `/components/DAGVisualization.tsx` - Workflow Graph

**Purpose:** Render DAG using Mermaid.js

**Mermaid Code Generation:**

```typescript
function generateMermaidCode(dag: WorkflowDAG): string {
  const lines: string[] = ["graph TB"]; // Top to Bottom (vertical layout)

  // Add nodes
  dag.nodes.forEach((node) => {
    const agent = getAgentById(node.assignedAgent);
    const agentName = agent ? agent.name.replace(" Agent", "") : "Unknown";
    const label = node.label.replace(/"/g, "'");
    const labelWithAgent = `${label}<br/><small>[${agentName}]</small>`;

    let nodeDeclaration = "";
    if (node.type === "action") {
      nodeDeclaration = `${node.id}["${labelWithAgent}"]`; // Rounded rectangle
    } else if (node.type === "record") {
      nodeDeclaration = `${node.id}(["${labelWithAgent}"])`; // Stadium shape
    } else if (node.type === "communicate") {
      nodeDeclaration = `${node.id}>"${labelWithAgent}"]`; // Asymmetric shape
    }

    lines.push(`  ${nodeDeclaration}`);

    // Style completed nodes green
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
```

**Rendering:**

```typescript
useEffect(() => {
  if (dag && mermaidContainerRef.current) {
    const mermaidCode = generateMermaidCode(dag);
    mermaid.render("mermaid-graph", mermaidCode).then(({ svg }) => {
      if (mermaidContainerRef.current) {
        mermaidContainerRef.current.innerHTML = svg;
      }
    });
  }
}, [dag]);
```

**Legend:**
- Node types: Action (rounded), Record (stadium), Communicate (asymmetric)
- Edge types: Dependency (solid arrow), Alternative (dotted arrow)
- Department colors: IT (purple), Facilities (orange), HR (pink), Registrar (cyan)

---

### `/components/TaskList.tsx` - Task Completion Interface

**Purpose:** List of tasks with checkboxes and department badges

**Implementation:**

```typescript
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

export default function TaskList({ dag, onTaskToggle }: TaskListProps) {
  return (
    <div className="space-y-3">
      {dag.nodes.map((node) => (
        <div key={node.id} className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg">
          <input
            type="checkbox"
            checked={node.completed}
            onChange={() => onTaskToggle(node.id)}
            className="mt-1"
          />
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-medium text-slate-900">{node.label}</span>
              {node.assignedAgent && (
                <span className={`text-xs px-2 py-0.5 rounded-full border ${getAgentColor(node.assignedAgent)}`}>
                  {getAgentById(node.assignedAgent)?.name.replace(" Agent", "")}
                </span>
              )}
            </div>
            <p className="text-sm text-slate-600">{node.description}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
```

---

## Type System

### Complete Type Hierarchy

```typescript
// Primitive types
type NodeType = "action" | "record" | "communicate"
type EdgeType = "dependency" | "alternative"

// Entities
interface Agent {
  id: string
  name: string
  description: string
  capabilities: string[]
  accomplishedTasks: string[]
}

interface ChatMessage {
  agentId: string
  agentName: string
  message: string
  timestamp: number
}

interface DAGNode {
  id: string
  type: NodeType
  label: string
  description: string
  assignedAgent?: string
  completed: boolean
}

interface DAGEdge {
  id: string
  from: string
  to: string
  type: EdgeType
  condition?: string
}

interface WorkflowDAG {
  nodes: DAGNode[]
  edges: DAGEdge[]
}

interface WorkflowSession {
  id: string
  request: string
  chatHistory: ChatMessage[]
  dag: WorkflowDAG | null
  status: "planning" | "ready" | "executing" | "completed"
  createdAt: number
}
```

### Node Types Explained

- **action**: Physical or system actions that change state
  - Examples: "Create AD account", "Book conference room", "Install software"
  - Mermaid shape: Rounded rectangle `[label]`

- **record**: Documentation or logging tasks
  - Examples: "Create employee record", "Log in ServiceNow", "Update database"
  - Mermaid shape: Stadium `([label])`

- **communicate**: Communication with people or systems
  - Examples: "Send welcome email", "Notify department", "Schedule meeting"
  - Mermaid shape: Asymmetric `>label]`

### Edge Types Explained

- **dependency**: Task B cannot start until task A completes
  - Example: "Create AD account" → "Grant system access"
  - Visualization: Solid arrow `-->`
  - No condition label needed

- **alternative**: Task B is one possible path based on outcome from task A
  - Example: "Background check" -.->|if passed| "Schedule orientation"
  - Example: "Background check" -.->|if failed| "Send rejection notice"
  - Visualization: Dotted arrow `-.->` with condition label
  - Condition MUST be specified (e.g., "if approved", "if available")

**Important:** Tasks with no edges between them can happen in parallel. Don't create "parallel" edges - just leave tasks unconnected if they're independent.

---

## Agent System

### Current Agents (4)

**IMPORTANT:** Each capability is now a structured object with `name`, `type` (action/record/communicate), and `description`. This ensures agents explicitly declare the node type for each capability, leading to more consistent workflow generation.

1. **IT Services Agent** (`it_agent`)
   - **Keywords**: computer, laptop, account, email, vpn, network, software, install, meeting, conference
   - **Capabilities (10 total)**:
     - **Actions (9)**: create_ad_account, provision_laptop, provision_phone, grant_system_access, reset_password, install_software, setup_email, configure_vpn_access, book_video_conference_equipment
     - **Records (1)**: create_it_ticket
   - Each capability includes detailed description (e.g., "Create Active Directory account for new user")

2. **Facilities Management Agent** (`facilities_agent`)
   - **Keywords**: office, room, space, building, maintenance, furniture, hvac, key, badge, meeting, conference
   - **Capabilities (10 total)**:
     - **Actions (9)**: assign_office_space, book_meeting_room, request_furniture, schedule_building_access, order_keys_badges, handle_hvac_issues, manage_parking_permits, schedule_room_setup, coordinate_moves
     - **Records (1)**: create_maintenance_ticket

3. **HR Agent** (`hr_agent`)
   - **Keywords**: employee, hire, payroll, benefits, onboard, orientation, hr, personnel
   - **Capabilities (10 total)**:
     - **Actions (7)**: setup_payroll, enroll_benefits, schedule_orientation, process_background_check, setup_retirement_account, assign_employee_id, setup_direct_deposit
     - **Records (3)**: create_employee_record, submit_i9_verification, create_personnel_file

4. **Registrar Agent** (`registrar_agent`)
   - **Keywords**: course, class, classroom, schedule, canvas, exam, enrollment, book, reserve
   - **Capabilities (10 total)**:
     - **Actions (7)**: assign_classroom, create_course_section, grant_canvas_access, schedule_exam_room, handle_enrollment_caps, manage_waitlists, coordinate_class_times
     - **Records (3)**: register_course_in_sis, setup_course_roster, process_grade_submission

### Agent Selection Algorithm

```
Input: "Onboard new faculty member Dr. Jane Smith in Commerce School, starting January 15th"

Step 1: Convert to lowercase
  requestLower = "onboard new faculty member dr. jane smith in commerce school, starting january 15th"

Step 2: Score each agent
  IT Agent:
    - "laptop" ✗ (not in request)
    - "account" ✗
    - ...
    - Score: 0

  Facilities Agent:
    - "office" ✗
    - "room" ✗
    - ...
    - Score: 0

  HR Agent:
    - "employee" ✗
    - "hire" ✗
    - "onboard" ✓ (match!)
    - ...
    - Score: 1

  Registrar Agent:
    - "course" ✗
    - "class" ✗
    - ...
    - Score: 0

Step 3: Sort by score (descending)
  [HR Agent: 1, IT Agent: 0, Facilities: 0, Registrar: 0]

Step 4: Take top 3 with score > 0
  Result: [HR Agent]

Note: The system is lenient - even if scoring is weak, the coordinator and agents can still discuss and figure out the right tasks during group chat.
```

---

## Workflow Orchestration

### Group Chat Phase

**Purpose:** Generate natural language task proposals from agents

**Prompts:**

```typescript
// Turn 1: Coordinator analyzes request
systemPrompt = `You are the Coordinator agent in a multi-agent workflow system.
Your role is to analyze incoming requests and coordinate with specialized agents
to break down the request into concrete tasks.

You work with the following agents:
${agents.map(a => `- ${a.name}: ${a.description}`).join("\n")}

Analyze the request and identify what needs to be done. Be concise and clear.`

userPrompt = `Request: "${request}"\n\nPlease analyze this request and identify the key tasks.`

// Turn 2: Each agent proposes tasks
systemPrompt = `You are ${agent.name}, a specialized agent with the following capabilities:
${agent.capabilities.join(", ")}

Your description: ${agent.description}

Recently accomplished tasks:
${agent.accomplishedTasks.join("\n")}

Based on the request and the coordinator's analysis, identify which tasks YOU can
handle from your capabilities. Propose specific tasks with dependencies if needed.
Be concise and focus only on your domain.`

userPrompt = `Coordinator's analysis: "${coordinatorResponse}"\n\nWhat tasks can you handle? List them clearly.`
```

**Output Example:**

```
Coordinator: "This request requires HR onboarding, IT account setup, facilities office assignment, and registrar Canvas access. Let's coordinate."

HR Agent: "I can handle: 1) Create employee record 2) Assign employee ID 3) Setup payroll 4) Enroll benefits 5) Submit I-9 verification 6) Schedule orientation. The employee record must be created first."

IT Agent: "I can provide: 1) Create AD account (depends on employee ID) 2) Provision laptop 3) Setup email (depends on AD account) 4) Configure VPN access 5) Grant system access."

Registrar Agent: "I can: 1) Grant Canvas access (requires employee ID) 2) Assign faculty CRN."
```

### DAG Building Phase

**Purpose:** Extract structured JSON from natural language discussion

**System Prompt:**

```
You are a workflow coordinator. Extract a structured DAG from the agent discussion.

Node types:
- "action": Concrete actions (create account, book room)
- "record": Documentation (create employee record, log in system)
- "communicate": Communication (send email, notify department)

Edge types:
- "dependency": Task B requires task A to complete first (solid arrow)
- "alternative": Task B is one possible path based on outcome from task A (dotted arrow)

Tasks with no edges can run in parallel.

Return JSON:
{
  "nodes": [{
    "id": "unique_id",
    "type": "action" | "record" | "communicate",
    "label": "Short task name",
    "description": "Detailed description",
    "assignedAgent": "agent_id"
  }],
  "edges": [{
    "id": "edge_id",
    "from": "node_id",
    "to": "node_id",
    "type": "dependency" | "alternative",
    "condition": "required for alternative edges (e.g., 'if approved', 'if available')"
  }]
}
```

**Parsing Logic:**

```typescript
// Raw LLM response might be wrapped in markdown (Ollama does this)
let jsonStr = response.trim();

// Remove markdown code blocks
if (jsonStr.startsWith("```")) {
  // Find first newline after ```
  const firstNewline = jsonStr.indexOf("\n");
  if (firstNewline !== -1) {
    jsonStr = jsonStr.substring(firstNewline + 1);
  }

  // Find last ```
  const lastBackticks = jsonStr.lastIndexOf("```");
  if (lastBackticks !== -1) {
    jsonStr = jsonStr.substring(0, lastBackticks);
  }
}

jsonStr = jsonStr.trim();

// Parse JSON
const dag = JSON.parse(jsonStr);

// Add completed: false to all nodes
dag.nodes = dag.nodes.map(node => ({
  ...node,
  completed: false
}));

// Backward compatibility: convert "conditional" to "alternative"
dag.edges = dag.edges.map(edge => ({
  ...edge,
  type: edge.type === "conditional" ? "alternative" : edge.type
}));

return dag as WorkflowDAG;
```

---

## UI Components

### Layout Structure

```
┌─────────────────────────────────────────────────────────┐
│                        Header                            │
│                        "Nexus"                           │
│         Multi-Agent Workflow Orchestrator                │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│                    Request Input Form                    │
│  ┌────────────────────────────────────────────────────┐ │
│  │ Textarea: "Describe your request"                  │ │
│  └────────────────────────────────────────────────────┘ │
│  [Example 1] [Example 2]                                │
│  [Generate Workflow Button]                              │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│             Status: ● Planning workflow...               │
└─────────────────────────────────────────────────────────┘
┌──────────────────────┬──────────────────────────────────┐
│  Agent Discussion    │     Workflow Visualization       │
│  (ChatHistory)       │     (DAGVisualization)           │
│                      │                                  │
│  Coordinator:        │         [Mermaid Graph]          │
│  "This requires..."  │                                  │
│                      │                                  │
│  HR Agent:           │                                  │
│  "I can handle..."   │                                  │
│                      │                                  │
│  IT Agent:           │                                  │
│  "I can provide..."  │                                  │
│                      ├──────────────────────────────────┤
│                      │       Task List                  │
│                      │       (TaskList)                 │
│                      │                                  │
│                      │  ☐ Create employee record [HR]   │
│                      │  ☐ Create AD account [IT]        │
│                      │  ...                             │
└──────────────────────┴──────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│                  [Approve & Start Button]                │
└─────────────────────────────────────────────────────────┘
```

### Color Scheme

**Department Colors:**
- IT: Purple (`bg-purple-100 text-purple-800 border-purple-300`)
- Facilities: Orange (`bg-orange-100 text-orange-800 border-orange-300`)
- HR: Pink (`bg-pink-100 text-pink-800 border-pink-300`)
- Registrar: Cyan (`bg-cyan-100 text-cyan-800 border-cyan-300`)

**Message Colors:**
- Coordinator: Blue (`bg-blue-50 border-blue-200`)
- Agents: Slate (`bg-slate-50 border-slate-200`)

**Node Colors (in graph):**
- Default: Light blue (`fill:#dbeafe`)
- Completed: Green (`fill:#d1fae5 stroke:#10b981 stroke-width:3px`)

---

## How to Extend

### Adding a New Agent

**Example: Financial Services Agent**

**Step 1:** Edit `lib/agents.ts` - Add agent definition

```typescript
export const AGENTS: Agent[] = [
  // ... existing agents
  {
    id: "financial_agent",
    name: "Financial Services Agent",
    description: "Handles budget codes, purchase orders, reimbursements, and financial approvals",
    capabilities: [
      {
        name: "create_budget_code",
        type: "action",
        description: "Create new budget code for department or grant funding"
      },
      {
        name: "process_purchase_order",
        type: "action",
        description: "Process and submit purchase order to procurement"
      },
      {
        name: "submit_reimbursement",
        type: "record",
        description: "Submit employee reimbursement request with receipts"
      },
      {
        name: "approve_expense",
        type: "action",
        description: "Review and approve expense report"
      },
      {
        name: "setup_procurement_card",
        type: "action",
        description: "Issue and configure procurement card for employee"
      },
      {
        name: "process_invoice",
        type: "record",
        description: "Process vendor invoice for payment"
      },
      {
        name: "verify_funding_source",
        type: "action",
        description: "Verify budget availability for purchase"
      },
      {
        name: "close_financial_period",
        type: "action",
        description: "Close accounting period and generate reports"
      }
    ],
    accomplishedTasks: [
      "Processed 200 purchase orders this month",
      "Approved 45 reimbursements this week",
      "Created 12 new budget codes"
    ]
  }
];
```

**Important:** Each capability must specify:
- `name`: The capability identifier (snake_case)
- `type`: One of "action", "record", or "communicate"
- `description`: Clear explanation of what this capability does

**Step 2:** Edit `lib/agents.ts` - Add keyword matching

```typescript
export function getRelevantAgents(request: string): Agent[] {
  // ... existing keyword arrays

  const financialKeywords = [
    "budget", "purchase", "order", "po", "reimbursement", "invoice",
    "payment", "expense", "procurement", "card", "pcard", "funding"
  ];

  // ... in the scoring loop

  if (agent.id === "financial_agent") {
    for (const keyword of financialKeywords) {
      if (requestLower.includes(keyword)) {
        score++;
      }
    }
  }

  if (score > 0) {
    scores.set(agent.id, score);
  }
}
```

**Step 3:** Edit `components/TaskList.tsx` - Add color scheme

```typescript
const getAgentColor = (agentId: string) => {
  switch (agentId) {
    // ... existing cases
    case "financial_agent":
      return "bg-green-100 text-green-800 border-green-300";
    default:
      return "bg-slate-100 text-slate-800 border-slate-300";
  }
};
```

**Step 4:** Edit `components/DAGVisualization.tsx` - Add to legend

```typescript
<div className="flex items-center gap-2">
  <div className="w-8 h-6 bg-green-100 border border-green-300 rounded"></div>
  <span className="text-slate-900">Financial</span>
</div>
```

**That's it!** The agent will now participate in group chats and be assigned tasks.

### Adding a New Node Type

**Example: "approval" node type for tasks requiring manager sign-off**

**Step 1:** Edit `lib/types.ts`

```typescript
export type NodeType = "action" | "record" | "communicate" | "approval";
```

**Step 2:** Edit `lib/coordinator.ts` - Update system prompt

```typescript
Node types:
- "action": Concrete actions (create account, book room)
- "record": Documentation (create employee record, log in system)
- "communicate": Communication (send email, notify department)
- "approval": Requires manager/admin approval
```

**Step 3:** Edit `components/DAGVisualization.tsx` - Add Mermaid shape

```typescript
if (node.type === "action") {
  nodeDeclaration = `${node.id}["${labelWithAgent}"]`; // Rounded
} else if (node.type === "record") {
  nodeDeclaration = `${node.id}(["${labelWithAgent}"])`; // Stadium
} else if (node.type === "communicate") {
  nodeDeclaration = `${node.id}>"${labelWithAgent}"]`; // Asymmetric
} else if (node.type === "approval") {
  nodeDeclaration = `${node.id}{{"${labelWithAgent}"}}`; // Hexagon
}
```

**Step 4:** Update legend in `DAGVisualization.tsx`

```typescript
<div className="flex items-center gap-2">
  <div className="w-8 h-6 bg-yellow-100 border border-yellow-500 rounded" style={{clipPath: "polygon(30% 0%, 70% 0%, 100% 50%, 70% 100%, 30% 100%, 0% 50%)"}}></div>
  <span className="text-slate-900">Approval</span>
</div>
```

### Adding a New LLM Provider

**Example: OpenAI GPT-4**

**Step 1:** Edit `lib/llm.ts` - Update types

```typescript
export interface LLMConfig {
  provider: "claude" | "ollama" | "openai";
  model: string;
  apiKey?: string;
  baseUrl?: string;
}
```

**Step 2:** Add OpenAI client method

```typescript
private async chatOpenAI(
  messages: LLMMessage[],
  options?: { temperature?: number; maxTokens?: number }
): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${this.config.apiKey}`
    },
    body: JSON.stringify({
      model: this.config.model,
      messages: messages.map(m => ({
        role: m.role,
        content: m.content
      })),
      temperature: options?.temperature ?? 0.7,
      max_tokens: options?.maxTokens ?? 1000
    })
  });

  const data = await response.json();
  return data.choices[0].message.content;
}
```

**Step 3:** Add case to chat() method

```typescript
async chat(
  messages: LLMMessage[],
  options?: { temperature?: number; maxTokens?: number }
): Promise<string> {
  if (this.config.provider === "claude") {
    return this.chatClaude(messages, options);
  } else if (this.config.provider === "ollama") {
    return this.chatOllama(messages, options);
  } else if (this.config.provider === "openai") {
    return this.chatOpenAI(messages, options);
  }

  throw new Error(`Unsupported LLM provider: ${this.config.provider}`);
}
```

**Step 4:** Update `.env.local`

```env
LLM_PROVIDER=openai
LLM_MODEL=gpt-4-turbo-preview
OPENAI_API_KEY=your_key_here
```

---

## Current State & Known Issues

### What's Working

✅ Agent selection via keyword matching
✅ Multi-turn group chat with streaming
✅ DAG generation from natural language
✅ Mermaid visualization with vertical layout
✅ Task list with department badges
✅ Manual task completion (checkboxes)
✅ Server-Sent Events for real-time updates
✅ Claude API integration
✅ Ollama integration
✅ Markdown code block removal for Ollama
✅ Alternative edges with condition labels
✅ Auto-scrolling chat panel
✅ Color-coded departments

### Known Issues & Fixes

**Issue 1: JSON parsing errors with Ollama**
- **Cause**: Ollama wraps JSON in markdown code blocks
- **Fix**: Already implemented in `coordinator.ts` - strips ` ``` ` before parsing
- **Status**: ✅ Fixed

**Issue 2: Truncated JSON responses**
- **Cause**: Token limit too low (was 2000)
- **Fix**: Increased to 4000 tokens in `coordinator.ts:176`
- **Status**: ✅ Fixed

**Issue 3: Alternative vs conditional naming**
- **Cause**: Edge type was called "conditional" but "alternative" is clearer
- **Fix**: Renamed throughout codebase, added backward compatibility
- **Status**: ✅ Fixed

**Issue 4: Legend font too small**
- **Cause**: `text-xs` was hard to read
- **Fix**: Changed to `text-sm` with darker colors in `DAGVisualization.tsx`
- **Status**: ✅ Fixed

**Issue 5: Parallel edges don't make sense**
- **Cause**: Originally had "parallel" edge type
- **Fix**: Removed it - tasks are parallel by default if no edges connect them
- **Status**: ✅ Fixed

### Current Limitations

⚠️ **No actual system integration** - Tasks are completed manually (checkbox only)
⚠️ **No persistence** - Workflows lost on page refresh
⚠️ **No workflow templates** - Every request generates from scratch
⚠️ **Basic agent matching** - Keywords only, no semantic understanding
⚠️ **No contingency planning** - No alternative flows if tasks fail
⚠️ **No analytics** - Can't track time saved, task completion rates, etc.

### Environment Setup

```env
# Required
LLM_PROVIDER=ollama
LLM_MODEL=llama3.2
OLLAMA_BASE_URL=http://localhost:11434

# OR for Claude
# LLM_PROVIDER=claude
# LLM_MODEL=claude-3-5-sonnet-20241022
# ANTHROPIC_API_KEY=your_key_here
```

### Running the App

```bash
cd nexus
npm install
npm run dev
# Open http://localhost:3000
```

---

## Testing Scenarios

### Test Case 1: Faculty Onboarding

**Input:**
```
Onboard new faculty member Dr. Jane Smith in Commerce School, starting January 15th
```

**Expected Agents:**
- HR Agent (creates employee record, payroll, benefits)
- IT Agent (creates AD account, provisions laptop, sets up email)
- Facilities Agent (assigns office space, issues keys)
- Registrar Agent (grants Canvas access, assigns CRN)

**Expected Tasks:**
- HR: Create employee record, Assign employee ID, Setup payroll, Enroll benefits, Submit I-9, Schedule orientation
- IT: Create AD account (depends on employee ID), Provision laptop, Setup email (depends on AD account), Configure VPN
- Facilities: Assign office space, Issue building keys
- Registrar: Grant Canvas access (depends on employee ID)

**Expected Dependencies:**
- Employee record → Employee ID
- Employee ID → AD account creation
- AD account → Email setup
- AD account → System access grants

### Test Case 2: Equipment Repair

**Input:**
```
Fix broken projector in Monroe Hall room 204
```

**Expected Agents:**
- Facilities Agent only

**Expected Tasks:**
- Schedule maintenance technician
- Diagnose projector issue
- Order replacement parts (if needed)
- Complete repair
- Test equipment
- Update maintenance log

**Expected Dependencies:**
- Diagnose → Order parts (if needed)
- Order parts → Complete repair
- Repair → Test equipment

### Test Case 3: Room Booking

**Input:**
```
Book a conference room for department meeting next Tuesday 2-4pm
```

**Expected Agents:**
- Facilities Agent OR Registrar Agent

**Expected Tasks:**
- Check room availability
- Reserve room (if available)
- Setup AV equipment (if needed)
- Send confirmation

**Expected Alternatives:**
- Check availability -.->|if available| Reserve room
- Check availability -.->|if not available| Find alternative room

### Test Case 4: Purchase Order

**Input:**
```
Purchase 10 new laptops for the biology department using grant funding
```

**Expected Agents:**
- IT Agent (technical specs)
- Financial Agent (if implemented - budget approval, PO processing)

**Expected Tasks:**
- Verify grant funding available
- Get technical specifications
- Get vendor quotes
- Create purchase order
- Approve purchase (department head)
- Submit to procurement
- Track order

**Expected Dependencies:**
- Verify funding → Get specs
- Get specs → Get quotes
- Quotes → Create PO
- Create PO → Approve
- Approve → Submit

---

## Quick Reference

### File Locations

- Types: `/lib/types.ts`
- Agents: `/lib/agents.ts`
- LLM: `/lib/llm.ts`
- Orchestrator: `/lib/coordinator.ts`
- API: `/app/api/workflow/route.ts`
- UI: `/app/page.tsx`
- Components: `/components/*.tsx`

### Environment Variables

```env
LLM_PROVIDER=ollama
LLM_MODEL=llama3.2
OLLAMA_BASE_URL=http://localhost:11434
```

### Common Commands

```bash
npm run dev          # Start dev server
npm run build        # Build for production
npm run start        # Run production build
npm run lint         # Run ESLint
```

### Adding Capabilities to Existing Agent

Edit `lib/agents.ts`:

```typescript
{
  id: "it_agent",
  capabilities: [
    // ... existing
    "new_capability_name",
    "another_new_capability"
  ]
}
```

### Debugging Tips

1. **Check server logs** in terminal running `npm run dev`
2. **Check browser console** for client-side errors
3. **Use Network tab** to inspect SSE events
4. **Add console.log()** in coordinator for debugging agent selection
5. **Try Claude instead of Ollama** if getting weird JSON errors

### Key Decisions Made

- **Group chat over function calling**: More transparent reasoning
- **Human-in-the-loop**: Staff manually execute tasks (no automation)
- **Keyword matching over embeddings**: Simpler, faster, good enough for MVP
- **Server-Sent Events over WebSockets**: Simpler protocol, one-way stream
- **Mermaid over D3**: Declarative, easier to maintain
- **Alternative over conditional**: Clearer terminology for diverging paths
- **Vertical layout**: Requested by user for better readability

---

## Planned Enhancements

### Immediate TODOs

1. **Capability Requirements and Outputs Metadata**
   - **Goal**: Add `requirements` and `outputs` fields to the Capability interface
   - **Requirements**: Array of data/prerequisites needed (e.g., `["employee_id", "department_name"]`)
   - **Outputs**: Array of data produced (e.g., `["ad_account_username", "temporary_password"]`)
   - **Benefit**: Better automatic dependency detection - coordinator can link tasks where one's output matches another's requirement
   - **Example**:
   ```typescript
   {
     name: "create_ad_account",
     type: "action",
     description: "Create Active Directory account for new user",
     requirements: ["employee_id", "first_name", "last_name", "department"],
     outputs: ["ad_username", "temporary_password", "email_address"]
   }
   ```

2. **UI for Workflow Editing/Correction**
   - **Goal**: Allow users to modify AI-generated workflows before execution
   - **Features**:
     - Drag nodes to reorder tasks
     - Add/remove tasks manually
     - Edit task descriptions
     - Modify dependencies (add/remove edges)
     - Change task assignments (reassign to different agent)
   - **UI Location**: Between workflow approval and execution
   - **Design Pattern**: Interactive graph editor (similar to Mermaid Live Editor)
   - **Benefit**: Humans can fix AI mistakes without regenerating entire workflow

### Near-term Features

- Export workflow as PDF/JSON for documentation
- Save/load workflows from database
- Workflow templates for common scenarios (new hire, equipment repair, room booking)
- More agent types (Financial, Legal, Communications, Student Services)
- Alternative path execution UI (handle conditional branches during execution)
- Analytics dashboard (time saved, task completion rates, bottlenecks)

### Long-term Vision

- Actual system integration via APIs (Banner, Canvas, ServiceNow, etc.)
- Form auto-fill using extracted data from requests
- Async execution engine for automated task execution
- Real-time status updates from integrated systems
- Multi-user collaboration on workflows
- Agent learning from user feedback
- Natural language queries over historical workflows

---

## Summary for Parallel Claude Instances

**If you're a Claude instance reading this to work on agent expansion:**

1. **Your task**: Expand agent profiles with more capabilities and better task descriptions
2. **What to modify**: Primarily `/lib/agents.ts`
3. **What to preserve**: Type system, orchestration logic, UI components
4. **How to test**: Run `npm run dev`, try test cases from "Testing Scenarios" section
5. **Coordination**: Each instance should work on different agents to avoid conflicts

**IMPORTANT - New Capability Structure:**
Capabilities are now structured objects, not strings:
```typescript
{
  name: "capability_name",
  type: "action" | "record" | "communicate",  // Required!
  description: "Clear description of what this does"
  // Future: requirements: [...], outputs: [...]
}
```

**Key files to understand:**
- `/lib/agents.ts` - Where agent definitions live (use structured capabilities!)
- `/lib/types.ts` - Type constraints including Capability interface
- `/lib/coordinator.ts` - How agents are selected and used

**Don't modify without good reason:**
- LLM abstraction layer
- Coordinator orchestration logic
- SSE streaming implementation
- UI components (unless adding features)
- Capability structure (must include name, type, description)

Good luck! 🚀
