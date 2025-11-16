# Nexus

**Multi-Agent Workflow Orchestrator for University Operations**

Nexus solves the "integration hell" problem in large universities where 12+ administrative systems (SIS, LMS, HR, Financial, Facilities, ITSM) don't communicate with each other. Staff spend hours manually routing requests, re-entering data, and coordinating across departments. Nexus uses AI-powered agents to orchestrate complex cross-departmental workflows automatically.

## The Problem

At large universities like University of Virginia, administrative staff deal with:
- **12+ disconnected systems**: Banner (SIS), Canvas (LMS), Workday (HR), SAP (Finance), ServiceNow (ITSM), Facilities Management systems, etc.
- **Manual routing**: Staff must figure out which departments to contact and in what order
- **Data re-entry**: Same information entered multiple times across systems
- **Hidden dependencies**: Tasks blocked because prerequisites weren't identified
- **Coordination overhead**: Email chains, phone calls, status tracking spreadsheets

## The Solution

Nexus uses a multi-agent architecture where each university service is represented by an AI agent with defined capabilities. When a request comes in:

1. **Intelligent routing**: Coordinator identifies which agents are relevant
2. **Collaborative planning**: Agents discuss via group chat to propose tasks and identify dependencies
3. **Workflow generation**: Coordinator builds a directed acyclic graph (DAG) showing all tasks and relationships
4. **Visual approval**: Staff see the complete workflow before anything executes
5. **Human-in-the-loop**: Staff manually complete tasks with AI guidance
6. **Transparent reasoning**: Every decision is explained via agent discussion logs

## Features

### Core Capabilities
- **Multi-Agent Group Chat**: Specialized agents collaborate to plan workflows
- **Intelligent Workflow Planning**: Automatic DAG generation with dependency detection
- **Real-time Streaming**: Watch agent discussion unfold live via Server-Sent Events
- **Visual Workflow Graph**: Interactive Mermaid-based visualization with vertical layout
- **Typed Task Nodes**: Actions, Records, and Communications with clear semantics
- **Edge Types**: Dependencies and alternatives with labeled conditions
- **Human-in-the-Loop**: Manual approval and task completion tracking
- **LLM Abstraction**: Seamlessly switch between Claude (Anthropic) and Ollama

### User Experience
- **Live Agent Discussion Panel**: See agents reasoning in real-time
- **Color-coded departments**: Visual distinction between IT, HR, Facilities, Registrar
- **Auto-scrolling chat**: Always see the latest agent messages
- **Interactive task list**: Check off tasks as you complete them
- **Example requests**: Quick-start with common scenarios

## Architecture

### Technology Stack
- **Framework**: Next.js 16.0.3 with App Router
- **Language**: TypeScript (full type safety)
- **Styling**: Tailwind CSS
- **Visualization**: Mermaid.js for DAG rendering
- **LLM Support**: Anthropic Claude API, Ollama (local)
- **Streaming**: Server-Sent Events (SSE) for real-time updates

### Agent System

Nexus includes four specialized agents representing core university departments:

#### 1. IT Services Agent
**Capabilities (10 total):**
- **Actions**: create_ad_account, provision_laptop, provision_phone, grant_system_access, reset_password, install_software, setup_email, configure_vpn_access, book_video_conference_equipment
- **Records**: create_it_ticket

Each capability includes a detailed description and explicit type declaration (action/record/communicate), ensuring consistent workflow generation.

**Keywords:** computer, laptop, account, email, vpn, network, software, install, meeting, conference

#### 2. Facilities Management Agent
**Capabilities (10 total):**
- **Actions**: assign_office_space, book_meeting_room, request_furniture, schedule_building_access, order_keys_badges, handle_hvac_issues, manage_parking_permits, schedule_room_setup, coordinate_moves
- **Records**: create_maintenance_ticket

**Keywords:** office, room, space, building, maintenance, furniture, hvac, key, badge, meeting, conference

#### 3. HR Agent
**Capabilities (10 total):**
- **Actions**: setup_payroll, enroll_benefits, schedule_orientation, process_background_check, setup_retirement_account, assign_employee_id, setup_direct_deposit
- **Records**: create_employee_record, submit_i9_verification, create_personnel_file

**Keywords:** employee, hire, payroll, benefits, onboard, orientation, hr, personnel

#### 4. Registrar Agent
**Capabilities (10 total):**
- **Actions**: assign_classroom, create_course_section, grant_canvas_access, schedule_exam_room, handle_enrollment_caps, manage_waitlists, coordinate_class_times
- **Records**: register_course_in_sis, setup_course_roster, process_grade_submission

**Keywords:** course, class, classroom, schedule, canvas, exam, enrollment, book, reserve

### System Components

#### `/lib/coordinator.ts` - Orchestration Engine
- **orchestrateWorkflow()**: Main entry point for workflow generation
- **simulateGroupChat()**: Runs multi-turn agent discussion with streaming callbacks
- **buildDAGFromChat()**: Extracts structured DAG from natural language discussion
- **Capability matching**: Uses keyword-based relevance scoring to select agents
- **Token limits**: 1500 tokens for chat, 4000 for DAG generation
- **JSON parsing**: Robust markdown removal for Ollama compatibility

#### `/lib/llm.ts` - LLM Abstraction Layer
- **Provider-agnostic interface**: Same API for Claude and Ollama
- **chat()**: Unified method for LLM calls with temperature/maxTokens control
- **Anthropic integration**: Uses official @anthropic-ai/sdk
- **Ollama integration**: REST API calls to local Ollama instance
- **Error handling**: Graceful fallbacks and informative error messages

#### `/lib/agents.ts` - Agent Profiles
- **Agent definitions**: Static profiles with capabilities and history
- **getRelevantAgents()**: Keyword matching algorithm to find applicable agents
- **Scoring system**: Case-insensitive keyword search with frequency counting
- **Top-k selection**: Returns up to 3 most relevant agents

#### `/lib/types.ts` - Type Definitions
```typescript
export type NodeType = "action" | "record" | "communicate";
export type EdgeType = "dependency" | "alternative";

export interface Capability {
  name: string;
  type: NodeType;  // Agents declare the type for each capability
  description: string;
  // TODO: Add requirements and outputs metadata
}

export interface Agent {
  id: string;
  name: string;
  description: string;
  capabilities: Capability[];  // Changed from string[] to structured capabilities
  accomplishedTasks: string[];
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
  condition?: string; // For alternative edges - describes the case
}

export interface WorkflowDAG {
  nodes: DAGNode[];
  edges: DAGEdge[];
}
```

#### `/app/api/workflow/route.ts` - API Endpoint
- **POST /api/workflow**: Main endpoint for workflow generation
- **Streaming mode**: Uses ReadableStream with Server-Sent Events
- **Event types**: "message" (chat), "dag" (workflow), "done" (completion), "error" (failures)
- **Non-streaming mode**: Returns full result as JSON
- **Error handling**: Detailed error responses with stack traces in development

#### `/app/page.tsx` - Main UI
- **State management**: React hooks for request, loading, error, chat, dag, status
- **SSE parsing**: Line-by-line buffer processing for streaming events
- **Progressive updates**: Chat history builds in real-time
- **Auto-scroll**: Chat panel automatically scrolls to latest message
- **Task completion**: Click to toggle task checkboxes

#### `/components/ChatHistory.tsx` - Agent Discussion Panel
- **Auto-scroll**: useRef + useEffect to scroll to bottom on new messages
- **Color coding**: Blue background for coordinator, slate for agents
- **Timestamps**: Display message timing information
- **Max height**: 600px with overflow scroll

#### `/components/DAGVisualization.tsx` - Workflow Graph
- **Mermaid rendering**: Converts DAG to Mermaid syntax and renders
- **Vertical layout**: "graph TB" (Top to Bottom) with max 3 nodes width
- **Node shapes**: Different shapes for action (rounded), record (stadium), communicate (asymmetric)
- **Edge styling**: Solid arrows (dependency), dotted arrows (alternative)
- **Edge labels**: Shows conditions for alternative paths
- **Department badges**: Each node shows assigned agent
- **Color states**: Green for completed, blue for assigned, default for pending
- **Comprehensive legend**: Node types, edge types, department colors

#### `/components/TaskList.tsx` - Task Completion Interface
- **Department badges**: Color-coded pills showing which agent owns each task
- **Checkboxes**: Interactive toggles for task completion
- **Descriptions**: Detailed explanations of each task
- **Legend**: Department color reference guide

### Workflow Flow

```
1. User enters request
   ↓
2. POST /api/workflow with stream=true
   ↓
3. Coordinator.orchestrateWorkflow()
   ├─ getRelevantAgents(request) → [IT, HR, ...]
   ├─ simulateGroupChat(request, agents, onMessage)
   │  ├─ Coordinator asks agents for input
   │  ├─ Each agent proposes tasks (streamed via callback)
   │  └─ Returns chatHistory[]
   └─ buildDAGFromChat(chatHistory)
      ├─ Extracts structured DAG from discussion
      ├─ Parses JSON (handles Ollama markdown wrapping)
      ├─ Validates node/edge types
      └─ Returns WorkflowDAG
   ↓
4. API streams events to client
   ├─ "message" events → Build chat panel
   ├─ "dag" event → Render workflow graph
   └─ "done" event → Enable approval
   ↓
5. User reviews workflow
   ├─ Reads agent discussion
   ├─ Examines DAG visualization
   └─ Checks task list
   ↓
6. User clicks "Approve & Start"
   ↓
7. User manually completes tasks
   └─ Checks off items as finished
```

### Task Types

- **Action**: Concrete actions that modify state (create account, book room, install software)
- **Record**: Documentation/logging tasks (create employee record, log in system, update database)
- **Communicate**: Communication tasks (send email, notify department, schedule meeting)

### Edge Types

- **Dependency**: Task B requires task A to complete first (solid arrow)
  - Example: "Create AD account" must happen before "Grant system access"
- **Alternative**: Task B is one possible path based on outcome from task A (dotted arrow)
  - Example: Background check → Orientation (if passed) OR Rejection notice (if failed)
  - Each alternative edge is labeled with its condition (e.g., "if approved", "if available")

Note: Tasks with no edges between them can run in parallel (siblings are parallel by default)

## Setup

### Prerequisites

- Node.js 18+ and npm
- **Either:** Anthropic API key (for Claude) **OR** local Ollama installation

### Installation

1. Navigate to the project directory:
```bash
cd nexus
```

2. Install dependencies:
```bash
npm install
```

3. Create environment file:
```bash
cp .env.local.example .env.local
```

4. Configure your LLM provider:

**Option A: Using Claude (Anthropic)**
```env
LLM_PROVIDER=claude
LLM_MODEL=claude-3-5-sonnet-20241022
ANTHROPIC_API_KEY=your_api_key_here
```

**Option B: Using Ollama (Local)**
```env
LLM_PROVIDER=ollama
LLM_MODEL=llama3.2
OLLAMA_BASE_URL=http://localhost:11434
```

### Running

Start the development server:
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

### Example Requests

**Faculty Onboarding:**
```
Onboard new faculty member Dr. Jane Smith in Commerce School, starting January 15th
```
This generates a workflow with tasks like:
- HR: Create employee record, assign ID, setup payroll, enroll benefits
- IT: Create AD account, provision laptop, setup email, configure VPN
- Facilities: Assign office space, issue building keys
- Registrar: Grant Canvas access, assign faculty CRN

**Equipment Issue:**
```
Fix broken projector in Monroe Hall room 204
```
This routes to Facilities agent for maintenance scheduling.

**Room Booking:**
```
Book a conference room for department meeting next Tuesday 2-4pm
```
This routes to Facilities or Registrar agents depending on room type.

### Workflow Review Process

1. **Submit request**: Enter natural language description
2. **Watch planning**: See agents discuss in real-time (left panel)
3. **Review graph**: Examine workflow DAG (right panel top)
4. **Check tasks**: Review detailed task list (right panel bottom)
5. **Approve**: Click "Approve & Start" when satisfied
6. **Execute**: Check off tasks as you complete them manually

## Development

### Project Structure

```
nexus/
├── app/
│   ├── api/
│   │   └── workflow/
│   │       └── route.ts          # API endpoint with SSE streaming
│   ├── globals.css               # Tailwind imports
│   ├── layout.tsx                # Root layout
│   └── page.tsx                  # Main UI page
├── components/
│   ├── ChatHistory.tsx          # Live agent discussion panel
│   ├── DAGVisualization.tsx     # Mermaid workflow graph
│   └── TaskList.tsx             # Task completion interface
├── lib/
│   ├── types.ts                 # TypeScript type definitions
│   ├── agents.ts                # Agent profiles and capabilities
│   ├── llm.ts                   # LLM abstraction layer (Claude/Ollama)
│   └── coordinator.ts           # Orchestration logic and DAG builder
├── .env.local                   # Environment configuration (gitignored)
├── .env.local.example           # Example environment file
├── package.json                 # Dependencies
├── tsconfig.json                # TypeScript configuration
├── tailwind.config.ts           # Tailwind CSS configuration
└── README.md                    # This file
```

### Adding New Agents

To add a new agent (e.g., "Financial Services Agent"):

1. Edit `lib/agents.ts`:
```typescript
export const AGENTS: Agent[] = [
  // ... existing agents
  {
    id: "financial_agent",
    name: "Financial Services Agent",
    description: "Handles budget codes, purchase orders, reimbursements",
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
      // ... more capabilities
    ],
    accomplishedTasks: [
      "Processed 200 POs this month",
      "Approved 85 reimbursements this week",
      // ...
    ]
  }
];
```

**Key points:**
- Each capability is now an object with `name`, `type`, and `description`
- `type` must be one of: "action", "record", or "communicate"
- Descriptions help the LLM understand when to use each capability

2. Add keywords for matching:
```typescript
const financialKeywords = ["budget", "purchase", "order", "reimbursement", "invoice", "payment"];
```

3. Update `getRelevantAgents()` to include keyword matching:
```typescript
if (financialKeywords.some(keyword => requestLower.includes(keyword))) {
  scores.set(agent.id, (scores.get(agent.id) || 0) + 1);
}
```

4. Add color scheme in `components/TaskList.tsx`:
```typescript
case "financial_agent":
  return "bg-green-100 text-green-800 border-green-300";
```

### Extending Capabilities

The system is designed for easy extension:

- **New task types**: Add to `NodeType` in `lib/types.ts`
- **New edge types**: Add to `EdgeType` in `lib/types.ts`
- **New LLM providers**: Add provider case in `lib/llm.ts`
- **Custom prompts**: Modify system prompts in `lib/coordinator.ts`
- **UI themes**: Adjust Tailwind classes in components

## Configuration

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `LLM_PROVIDER` | Yes | - | "claude" or "ollama" |
| `LLM_MODEL` | Yes | - | Model name (e.g., "claude-3-5-sonnet-20241022", "llama3.2") |
| `ANTHROPIC_API_KEY` | If using Claude | - | Anthropic API key |
| `OLLAMA_BASE_URL` | If using Ollama | http://localhost:11434 | Ollama server URL |

### Ollama Setup

1. Install Ollama: https://ollama.ai
2. Pull a model:
```bash
ollama pull llama3.2
# or
ollama pull mistral
```

3. Verify Ollama is running:
```bash
curl http://localhost:11434/api/tags
```

4. Update `.env.local` to use Ollama

Note: Ollama models may produce lower-quality DAGs than Claude. Recommended models: llama3.2, mistral, codellama.

## Design Philosophy

### Human-in-the-Loop

Nexus is designed to **augment**, not replace, human administrative staff. Core principles:

1. **Transparent reasoning**: Show why the AI made decisions via agent discussion
2. **Human approval required**: No automatic execution without review
3. **Easy overrides**: Staff can modify any part of the workflow
4. **Audit trail**: Track all decisions and actions (chat history + DAG)
5. **Learning from feedback**: System improves from human corrections
6. **Progressive disclosure**: Show summary first, details on demand
7. **Graceful degradation**: System remains usable even if AI fails

### Augmentation, Not Automation

- AI handles routing, dependency detection, workflow planning
- Humans handle execution, edge cases, policy decisions
- Staff expertise is captured in agent profiles and capabilities
- System learns from how staff modify/reject AI suggestions

## Troubleshooting

### "Failed to parse workflow DAG from LLM response"

**Cause**: LLM generated invalid JSON or response was truncated

**Solutions**:
1. Check server logs for the raw LLM response
2. Increase `maxTokens` in `lib/coordinator.ts` (currently 4000)
3. Simplify the request (fewer tasks)
4. Switch to Claude if using Ollama (Claude generates more reliable JSON)

### Chat history shows but no DAG appears

**Cause**: DAG parsing failed or wasn't sent via SSE

**Solutions**:
1. Check browser console for errors
2. Verify "dag" event was received in network tab
3. Check that Mermaid.js loaded correctly
4. Try a simpler request first

### Agents not being selected correctly

**Cause**: Keyword matching isn't finding relevant agents

**Solutions**:
1. Add more keywords to agent profiles in `lib/agents.ts`
2. Check spelling/phrasing in request
3. Manually review `getRelevantAgents()` logic
4. Add logging to see agent scores

### Ollama responses wrapped in markdown

**Cause**: Ollama adds markdown code blocks around JSON

**Solutions**:
- Already handled! The coordinator strips markdown automatically
- If still failing, check `buildDAGFromChat()` in `lib/coordinator.ts`

## Future Enhancements

### Near-term (MVP+)
- [ ] **Capability requirements and outputs**: Add `requirements` (what data/prerequisites each capability needs) and `outputs` (what data it produces) to Capability interface for better dependency detection
- [ ] **UI for workflow editing**: Interface to correct/modify workflow options before execution (drag nodes, add/remove tasks, edit dependencies)
- [ ] Export workflow as PDF/JSON
- [ ] Save/load workflows
- [ ] More agent types (Financial, Legal, Communications, Student Services)
- [ ] Workflow templates for common scenarios
- [ ] Alternative path execution UI (handle conditional branches)

### Mid-term (Production)
- [ ] Actual system integration via APIs (Banner, Canvas, ServiceNow, etc.)
- [ ] Form auto-fill using extracted data from requests
- [ ] Async execution engine for automated task execution
- [ ] Real-time status updates from integrated systems
- [ ] Multi-user collaboration on workflows
- [ ] Role-based access control
- [ ] Analytics dashboard (time saved, tasks completed, bottlenecks)

### Long-term (Scale)
- [ ] More sophisticated agent matching using embeddings
- [ ] Contingency plan execution when tasks fail
- [ ] Agent learning from user feedback
- [ ] Natural language queries over historical workflows
- [ ] Mobile app for task completion
- [ ] Integration with university mobile apps

## Performance

### Typical Response Times

- **Agent selection**: <100ms
- **Group chat (3 agents, 2 rounds)**: 10-20s (Claude), 15-30s (Ollama)
- **DAG generation**: 5-10s (Claude), 8-15s (Ollama)
- **Total workflow planning**: 15-30s (Claude), 25-45s (Ollama)

### Optimization Opportunities

- Cache agent profiles in Redis
- Precompute keyword embeddings for semantic matching
- Stream DAG nodes as they're generated (incremental rendering)
- Parallel LLM calls for independent agents
- Use smaller/faster models for simple requests

## Contributing

This is a hackathon prototype. To contribute:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly (both Claude and Ollama)
5. Submit a pull request

## License

MIT

## Credits

Built during the Claude Hackathon 2025. Solves the "integration hell" problem faced by university operations staff who manually coordinate across 12+ disconnected administrative systems.
