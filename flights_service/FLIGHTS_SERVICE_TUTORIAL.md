# Flights Service - Complete A2A Agent Tutorial

This comprehensive tutorial explains every aspect of the Flights Service, an A2A (Agent-to-Agent) compliant flight search agent built with Google's official A2A SDK and LangGraph.

---

## Table of Contents

1. [What is A2A Protocol?](#1-what-is-a2a-protocol)
2. [Architecture Overview](#2-architecture-overview)
3. [Project Structure](#3-project-structure)
4. [Flow Diagrams](#4-flow-diagrams)
5. [Component Deep Dive](#5-component-deep-dive)
6. [Step-by-Step Implementation Guide](#6-step-by-step-implementation-guide)
7. [Request/Response Lifecycle](#7-requestresponse-lifecycle)
8. [FAQ & Troubleshooting](#8-faq--troubleshooting)
9. [How to Replicate](#9-how-to-replicate)

---

## 1. What is A2A Protocol?

### Definition
A2A (Agent-to-Agent) is an **open protocol developed by Google** that enables AI agents to communicate with each other in a standardized way. Think of it as HTTP for AI agents - just like web servers speak HTTP, AI agents speak A2A.

### Key Concepts

| Concept | Description |
|---------|-------------|
| **Agent Card** | A JSON document describing what an agent can do (like a business card) |
| **AgentExecutor** | The interface your agent implements to process requests |
| **Task** | A unit of work that can be tracked (submitted, working, completed, failed) |
| **Message** | The communication unit containing text, files, or structured data |
| **Skill** | A specific capability an agent advertises |

### Why A2A?
- **Interoperability**: Any A2A-compliant agent can talk to any other A2A agent
- **Discoverability**: Agents can discover each other's capabilities via Agent Cards
- **Standardization**: Common patterns for request/response, streaming, and errors

### Protocol Details
- **Transport**: HTTP/HTTPS
- **Format**: JSON-RPC 2.0
- **Discovery**: `/.well-known/agent.json` (or newer: `/.well-known/agent-card.json`)

---

## 2. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           FLIGHTS SERVICE                                    │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────┐     ┌──────────────────┐     ┌─────────────────────────┐  │
│  │             │     │                  │     │                         │  │
│  │  A2A CLIENT │────▶│  A2A SERVER      │────▶│  LANGGRAPH WORKFLOW     │  │
│  │  (test_     │     │  (main.py)       │     │  (agent.py)             │  │
│  │  client.py) │     │                  │     │                         │  │
│  │             │◀────│  - Starlette App │◀────│  - parse_request        │  │
│  └─────────────┘     │  - Agent Card    │     │  - search_flights       │  │
│                      │  - Request Router│     │  - evaluate_with_llm    │  │
│                      └──────────────────┘     │  - format_response      │  │
│                              │                └─────────────────────────┘  │
│                              │                           │                  │
│                              ▼                           ▼                  │
│                      ┌──────────────────┐     ┌─────────────────────────┐  │
│                      │ AGENT EXECUTOR   │     │ LLM CLIENT              │  │
│                      │ (agent_          │     │ (llm.py)                │  │
│                      │  executor.py)    │     │                         │  │
│                      │                  │     │ OpenAI gpt-4o-mini      │  │
│                      │ Bridges A2A ↔    │     └─────────────────────────┘  │
│                      │ LangGraph        │                                   │
│                      └──────────────────┘                                   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Layer Responsibilities

| Layer | File | Responsibility |
|-------|------|----------------|
| Server | `main.py` | HTTP server, Agent Card, routing |
| Bridge | `agent_executor.py` | Converts A2A ↔ LangGraph formats |
| Logic | `agent.py` | Business logic (search, evaluate) |
| LLM | `llm.py` | OpenAI API wrapper |
| Prompts | `prompts.py` | LLM prompt templates |
| Data | `flights.json` | Mock flight database |

---

## 3. Project Structure

```
flights_service/
├── main.py              # Entry point - A2A server setup
├── agent_executor.py    # AgentExecutor implementation (A2A interface)
├── agent.py             # LangGraph workflow (business logic)
├── llm.py               # OpenAI client wrapper
├── prompts.py           # LLM prompt templates
├── flights.json         # Mock flight data (12 flights)
├── test_client.py       # A2A client for testing
├── .env                 # Environment variables (API keys)
└── .env.example         # Template for .env
```

### File Size & Complexity

| File | Lines | Complexity | Purpose |
|------|-------|------------|---------|
| `main.py` | ~95 | Low | Server bootstrap |
| `agent_executor.py` | ~115 | Medium | Protocol bridge |
| `agent.py` | ~210 | High | Core logic |
| `llm.py` | ~62 | Low | API wrapper |
| `prompts.py` | ~55 | Low | Templates |

---

## 4. Flow Diagrams

### 4.1 Architecture Diagram (Mermaid)

```mermaid
graph TB
    subgraph Client["Client Layer"]
        TC[test_client.py<br/>A2A Client]
    end
    
    subgraph Server["A2A Server Layer - main.py"]
        AC[Agent Card<br/>/.well-known/agent.json]
        SA[Starlette App<br/>HTTP Server]
        RH[DefaultRequestHandler<br/>JSON-RPC Router]
    end
    
    subgraph Executor["Executor Layer - agent_executor.py"]
        AE[FlightsAgentExecutor<br/>A2A Protocol Bridge]
    end
    
    subgraph Logic["Business Logic - agent.py"]
        PR[parse_request<br/>Extract Parameters]
        SF[search_flights<br/>Query Mock DB]
        EL[evaluate_with_llm<br/>LLM Scoring]
        FR[format_response<br/>Build Output]
    end
    
    subgraph LLM["LLM Layer"]
        LL[llm.py<br/>OpenAI Client]
        PM[prompts.py<br/>Templates]
    end
    
    subgraph Data["Data Layer"]
        FJ[flights.json<br/>12 Mock Flights]
    end
    
    TC -->|HTTP POST| SA
    SA --> AC
    SA --> RH
    RH --> AE
    AE -->|asyncio.to_thread| PR
    PR --> SF
    SF --> EL
    EL --> FR
    SF -.->|Read| FJ
    EL -->|API Call| LL
    LL -.->|Uses| PM
    FR -->|Response| AE
    AE -->|event_queue| RH
    RH -->|JSON-RPC| TC
```

### 4.2 LangGraph Workflow Diagram (Mermaid)

```mermaid
graph TD
    START((START)) --> PR
    
    PR[parse_request<br/><br/>Extracts:<br/>- origin<br/>- destination<br/>- travel_class<br/>- num_travelers]
    
    PR --> SF
    
    SF[search_flights<br/><br/>Queries flights.json<br/>Filters by criteria<br/>Returns matching flights]
    
    SF --> EL
    
    EL[evaluate_with_llm<br/><br/>Sends to OpenAI:<br/>- Flight data<br/>- User criteria<br/><br/>Receives:<br/>- Scores 1-10<br/>- Assessments<br/>- Recommendation]
    
    EL --> FR
    
    FR[format_response<br/><br/>Builds final output:<br/>- Merges flight + eval<br/>- Sorts by score<br/>- Creates JSON response]
    
    FR --> END((END))
    
    style START fill:#90EE90
    style END fill:#FFB6C1
    style PR fill:#87CEEB
    style SF fill:#87CEEB
    style EL fill:#DDA0DD
    style FR fill:#87CEEB
```

### 4.3 High-Level Request Flow (ASCII)

```
┌────────────┐     HTTP POST      ┌────────────────┐
│   Client   │ ──────────────────▶│  A2A Server    │
│            │     JSON-RPC       │  (port 8001)   │
└────────────┘                    └───────┬────────┘
                                          │
                                          ▼
                                  ┌───────────────┐
                                  │ DefaultRequest│
                                  │ Handler       │
                                  └───────┬───────┘
                                          │
                                          ▼
                                  ┌───────────────┐
                                  │ AgentExecutor │
                                  │ .execute()    │
                                  └───────┬───────┘
                                          │
                                          ▼
                                  ┌───────────────┐
                                  │  LangGraph    │
                                  │  Workflow     │
                                  └───────┬───────┘
                                          │
                                          ▼
                                  ┌───────────────┐
                                  │  OpenAI LLM   │
                                  │  Evaluation   │
                                  └───────┬───────┘
                                          │
                                          ▼
┌────────────┐     HTTP Response  ┌───────────────┐
│   Client   │ ◀──────────────────│  Formatted    │
│            │     JSON-RPC       │  Response     │
└────────────┘                    └───────────────┘
```

### 4.4 LangGraph Workflow (ASCII)

```
                    ┌─────────────────┐
                    │   START         │
                    │   (raw_request) │
                    └────────┬────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │  parse_request  │
                    │                 │
                    │  Extract:       │
                    │  - origin       │
                    │  - destination  │
                    │  - travel_class │
                    │  - num_travelers│
                    └────────┬────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │  search_flights │
                    │                 │
                    │  Query mock DB: │
                    │  - Filter by    │
                    │    origin       │
                    │  - Filter by    │
                    │    destination  │
                    │  - Filter by    │
                    │    class        │
                    └────────┬────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │evaluate_with_llm│
                    │                 │
                    │ Send to OpenAI: │
                    │ - Flight data   │
                    │ - User criteria │
                    │                 │
                    │ Receive:        │
                    │ - Scores        │
                    │ - Assessments   │
                    │ - Recommendation│
                    └────────┬────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │ format_response │
                    │                 │
                    │ Build output:   │
                    │ - Merge data    │
                    │ - Sort by score │
                    │ - Create JSON   │
                    └────────┬────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │      END        │
                    │   (response)    │
                    └─────────────────┘
```

### 4.5 State Flow Through LangGraph

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        FlightSearchState                                 │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  INITIAL STATE               AFTER parse_request                        │
│  ┌─────────────────┐         ┌─────────────────┐                       │
│  │ raw_request:    │         │ raw_request: {...}                      │
│  │   {origin:"JFK",│    ──▶  │ origin: "JFK"   │                       │
│  │    dest:"LAX"} │         │ destination: "LAX"                       │
│  │ origin: None   │         │ travel_class: "economy"                  │
│  │ dest: None     │         │ num_travelers: 1│                       │
│  └─────────────────┘         └─────────────────┘                       │
│                                      │                                  │
│                                      ▼                                  │
│  AFTER search_flights         AFTER evaluate_with_llm                   │
│  ┌─────────────────┐         ┌─────────────────┐                       │
│  │ matching_flights:│         │ evaluation: {   │                       │
│  │  [{FL001...},   │    ──▶  │   evaluated_    │                       │
│  │   {FL002...},   │         │   flights: [...],                       │
│  │   {FL004...},   │         │   top_          │                       │
│  │   {FL005...}]   │         │   recommendation│                       │
│  └─────────────────┘         │   : "FL001"    │                       │
│                              └─────────────────┘                       │
│                                      │                                  │
│                                      ▼                                  │
│  FINAL STATE (after format_response)                                    │
│  ┌─────────────────────────────────────────────────────────┐           │
│  │ response: {                                              │           │
│  │   status: "success",                                     │           │
│  │   results: [{...scored flights...}],                     │           │
│  │   top_recommendation: "FL001",                           │           │
│  │   reasoning: "FL001 offers best value..."               │           │
│  │ }                                                        │           │
│  └─────────────────────────────────────────────────────────┘           │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 5. Component Deep Dive

### 5.1 main.py - The Entry Point

This file sets up the A2A HTTP server using the official SDK.

#### Key Components:

```python
# 1. IMPORTS - Official A2A SDK components
from a2a.server.apps import A2AStarletteApplication    # ASGI app builder
from a2a.server.request_handlers import DefaultRequestHandler  # Routes requests
from a2a.server.tasks import InMemoryTaskStore         # Tracks task states
from a2a.types import AgentCard, AgentSkill, AgentCapabilities  # Type definitions
```

#### Agent Card Explained:

```python
AgentCard(
    name="Flights Agent",           # Display name
    description="...",               # What the agent does
    url="http://localhost:8001/",   # Where to reach this agent
    version="1.0.0",                # Semantic version
    defaultInputModes=["text"],     # Accepts text input
    defaultOutputModes=["text"],    # Returns text output
    skills=[skill],                 # List of capabilities
    capabilities=AgentCapabilities(
        streaming=False,            # No streaming support
        pushNotifications=False,    # No push notifications
    ),
)
```

#### Why `.build()`?

```python
a2a_app = A2AStarletteApplication(...)
return a2a_app.build()  # <-- Converts to actual Starlette ASGI app
```

The A2AStarletteApplication is a builder pattern. `.build()` creates the actual ASGI-compatible application that uvicorn can run.

---

### 5.2 agent_executor.py - The A2A Bridge

This is the **most important file** for A2A compliance. It implements the `AgentExecutor` interface.

#### The AgentExecutor Contract:

```python
class AgentExecutor(ABC):
    @abstractmethod
    async def execute(self, context: RequestContext, event_queue: EventQueue) -> None:
        """Process a message and send response via event_queue"""
        pass
    
    @abstractmethod
    async def cancel(self, context: RequestContext, event_queue: EventQueue) -> None:
        """Handle cancellation requests"""
        pass
```

#### Key Pattern - Async to Sync Bridge:

```python
# The problem: LangGraph uses synchronous code, but A2A is async
# The solution: asyncio.to_thread()

result = await asyncio.to_thread(process_flight_request, request_data)
```

This runs the synchronous `process_flight_request` in a thread pool, preventing it from blocking the async event loop.

#### Event Queue Pattern:

```python
# You MUST await this - it's a coroutine in SDK v0.3.x
await event_queue.enqueue_event(new_agent_text_message(response_text))
```

The `event_queue` is how you send responses back to the client. You can enqueue multiple events for streaming responses.

---

### 5.3 agent.py - LangGraph Workflow

This is where the actual business logic lives.

#### State Definition:

```python
class FlightSearchState(TypedDict):
    # Inputs
    raw_request: dict           # Original request from client
    
    # Parsed parameters
    origin: Optional[str]       # e.g., "JFK"
    destination: Optional[str]  # e.g., "LAX"
    travel_class: Optional[str] # e.g., "economy"
    num_travelers: int          # e.g., 2
    
    # Processing
    matching_flights: List[dict]  # Flights matching criteria
    evaluation: Optional[dict]    # LLM assessment
    
    # Output
    response: Optional[dict]    # Final formatted response
    error: Optional[str]        # Error message if failed
```

#### Node Functions:

Each node is a pure function that receives state and returns modified state:

```python
def parse_request(state: FlightSearchState) -> FlightSearchState:
    """Extract search parameters from request"""
    state["origin"] = request.get("origin", "").upper()
    return state  # Always return state

def search_flights(state: FlightSearchState) -> FlightSearchState:
    """Filter flights from mock database"""
    matching = [f for f in FLIGHTS_DATA if matches_criteria(f, state)]
    state["matching_flights"] = matching
    return state
```

#### Graph Construction:

```python
workflow = StateGraph(FlightSearchState)

# Add nodes (order doesn't matter)
workflow.add_node("parse_request", parse_request)
workflow.add_node("search_flights", search_flights)
workflow.add_node("evaluate_with_llm", evaluate_with_llm)
workflow.add_node("format_response", format_response)

# Define the flow (this is what matters)
workflow.set_entry_point("parse_request")
workflow.add_edge("parse_request", "search_flights")
workflow.add_edge("search_flights", "evaluate_with_llm")
workflow.add_edge("evaluate_with_llm", "format_response")
workflow.add_edge("format_response", END)

# Compile once, use many times
compiled_graph = workflow.compile()
```

---

### 5.4 llm.py - OpenAI Integration

Simple wrapper around OpenAI's chat completions API.

```python
def chat_json(prompt: str, system: str = None) -> str:
    response = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": prompt}
        ],
        temperature=0.3,  # Lower = more consistent
        response_format={"type": "json_object"}  # Force JSON output
    )
    return response.choices[0].message.content
```

**Key Points:**
- `response_format={"type": "json_object"}` forces the model to output valid JSON
- Lower temperature (0.3) makes output more consistent
- Always include a system prompt for better results

---

### 5.5 prompts.py - Prompt Engineering

Templates for LLM prompts:

```python
EVALUATE_FLIGHTS_PROMPT = """
Analyze these flight options for a traveler.

Search Criteria:
- Origin: {origin}
- Destination: {destination}
...

Return your analysis as JSON with this format:
{{
    "evaluated_flights": [
        {{
            "id": "flight_id",
            "score": 8,
            ...
        }}
    ],
    ...
}}
"""
```

**Template Variables:**
- Use `{variable}` for Python's `.format()` method
- Use `{{` and `}}` to escape literal braces in template

---

## 6. Step-by-Step Implementation Guide

### Step 1: Set Up Project Structure

```bash
mkdir flights_service
cd flights_service
```

### Step 2: Create Virtual Environment

```bash
python -m venv .venv
.\.venv\Scripts\Activate  # Windows
source .venv/bin/activate  # Linux/Mac
```

### Step 3: Install Dependencies

```bash
pip install "a2a-sdk[http-server]>=0.2.5" langgraph openai python-dotenv uvicorn
```

**Package Purposes:**
| Package | Purpose |
|---------|---------|
| `a2a-sdk[http-server]` | A2A protocol + Starlette server |
| `langgraph` | Workflow orchestration |
| `openai` | LLM API client |
| `python-dotenv` | Load .env files |
| `uvicorn` | ASGI server |

### Step 4: Create .env File

```bash
OPENAI_API_KEY=sk-your-key-here
OPENAI_MODEL=gpt-4o-mini
```

### Step 5: Create Files (in order)

1. **prompts.py** - Define LLM prompts first
2. **llm.py** - Create LLM client
3. **flights.json** - Create mock data
4. **agent.py** - Implement LangGraph workflow
5. **agent_executor.py** - Implement A2A interface
6. **main.py** - Create server entry point
7. **test_client.py** - Create test client

### Step 6: Run the Server

```bash
python main.py
```

### Step 7: Test the Agent

```bash
# Test agent card
curl http://localhost:8001/.well-known/agent.json

# Run test client
python test_client.py
```

---

## 7. Request/Response Lifecycle

### Complete Request Journey:

```
1. CLIENT SENDS REQUEST
   POST http://localhost:8001/
   Content-Type: application/json
   
   {
     "jsonrpc": "2.0",
     "id": "unique-id",
     "method": "message/send",
     "params": {
       "message": {
         "role": "user",
         "messageId": "msg-123",
         "parts": [{
           "kind": "text",
           "text": "{\"origin\":\"JFK\",\"destination\":\"LAX\"}"
         }]
       }
     }
   }

2. A2A SERVER RECEIVES
   └── Starlette receives HTTP request
   └── DefaultRequestHandler parses JSON-RPC
   └── Creates RequestContext with message

3. AGENT EXECUTOR PROCESSES
   └── execute(context, event_queue) called
   └── Extracts user message text
   └── Parses JSON parameters
   └── Calls process_flight_request()

4. LANGGRAPH WORKFLOW RUNS
   └── parse_request: Extract JFK, LAX
   └── search_flights: Find 4 matching flights
   └── evaluate_with_llm: Score each flight
   └── format_response: Build response dict

5. RESPONSE FORMATTED
   └── _format_response() creates text
   └── new_agent_text_message() wraps it
   └── event_queue.enqueue_event() sends it

6. CLIENT RECEIVES RESPONSE
   {
     "jsonrpc": "2.0",
     "id": "unique-id",
     "result": {
       "kind": "message",
       "role": "agent",
       "parts": [{
         "kind": "text",
         "text": "Found 4 flight(s):\n\n1. United Airlines..."
       }]
     }
   }
```

---

## 8. FAQ & Troubleshooting

### Q: Why use A2A instead of just REST API?
**A:** A2A provides standardized discovery (Agent Cards), typed messages, task tracking, and streaming support. It's designed specifically for AI agents, while REST is general-purpose.

### Q: What's the difference between `AgentExecutor` and the LangGraph workflow?
**A:** `AgentExecutor` is the A2A protocol interface (how clients talk to your agent). The LangGraph workflow is your internal business logic (how your agent thinks).

### Q: Why `asyncio.to_thread()` instead of making LangGraph async?
**A:** LangGraph's invoke() is synchronous. Wrapping it in to_thread() runs it in a thread pool without blocking the async event loop that handles HTTP requests.

### Q: Why `.build()` on A2AStarletteApplication?
**A:** The SDK uses a builder pattern. `.build()` converts the configuration object into an actual ASGI application that uvicorn can run.

### Q: How do I add streaming support?
**A:** Set `streaming=True` in capabilities, then use `event_queue.enqueue_event()` multiple times to stream partial responses.

### Q: What if OpenAI API fails?
**A:** The `evaluate_with_llm` function has a try/except that returns a fallback response without scores if the API fails.

---

### Common Errors & Solutions

| Error | Cause | Solution |
|-------|-------|----------|
| `'A2AStarletteApplication' object is not callable` | Missing `.build()` | Add `return a2a_app.build()` |
| `coroutine was never awaited` | Missing `await` on enqueue | Use `await event_queue.enqueue_event()` |
| `Field required: defaultInputModes` | SDK version mismatch | Add `defaultInputModes=["text"]` to AgentCard |
| `UnicodeEncodeError` on Windows | Emojis in print statements | Replace emojis with text |
| `No module named 'a2a'` | SDK not installed | `pip install a2a-sdk[http-server]` |

---

## 9. How to Replicate

### Minimum Viable A2A Agent (Template)

Create these 3 files to have a working A2A agent:

**1. main.py**
```python
import uvicorn
from a2a.server.apps import A2AStarletteApplication
from a2a.server.request_handlers import DefaultRequestHandler
from a2a.server.tasks import InMemoryTaskStore
from a2a.types import AgentCard, AgentSkill, AgentCapabilities
from agent_executor import MyAgentExecutor

def create_agent_card():
    return AgentCard(
        name="My Agent",
        description="Description of what my agent does",
        url="http://localhost:8000/",
        version="1.0.0",
        defaultInputModes=["text"],
        defaultOutputModes=["text"],
        skills=[AgentSkill(
            id="my_skill",
            name="My Skill",
            description="What this skill does",
            tags=["tag1", "tag2"],
            examples=["Example query 1", "Example query 2"],
        )],
        capabilities=AgentCapabilities(streaming=False, pushNotifications=False),
    )

def create_app():
    a2a_app = A2AStarletteApplication(
        http_handler=DefaultRequestHandler(
            agent_executor=MyAgentExecutor(),
            task_store=InMemoryTaskStore(),
        ),
        agent_card=create_agent_card(),
    )
    return a2a_app.build()

app = create_app()

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
```

**2. agent_executor.py**
```python
import asyncio
from a2a.server.agent_execution import AgentExecutor
from a2a.utils import new_agent_text_message

class MyAgentExecutor(AgentExecutor):
    async def execute(self, context, event_queue):
        user_input = context.get_user_input()
        
        # Your logic here (can be sync, just wrap in to_thread)
        result = await asyncio.to_thread(self.process, user_input)
        
        await event_queue.enqueue_event(new_agent_text_message(result))
    
    async def cancel(self, context, event_queue):
        pass
    
    def process(self, input_text):
        # Your synchronous business logic
        return f"Processed: {input_text}"
```

**3. requirements.txt**
```
a2a-sdk[http-server]>=0.2.5
uvicorn
```

### Testing Your Agent

```python
# test_client.py
import asyncio, uuid, httpx
from a2a.client import A2ACardResolver, A2AClient
from a2a.types import Message, Part, Role, TextPart, SendMessageRequest, MessageSendParams

async def main():
    async with httpx.AsyncClient(timeout=60.0) as http:
        card = await A2ACardResolver(httpx_client=http, base_url="http://localhost:8000").get_agent_card()
        client = A2AClient(httpx_client=http, agent_card=card)
        
        response = await client.send_message(SendMessageRequest(
            id=str(uuid.uuid4()),
            params=MessageSendParams(message=Message(
                role=Role.user,
                messageId=str(uuid.uuid4()),
                parts=[Part(root=TextPart(text="Hello"))],
            )),
        ))
        print(response)

asyncio.run(main())
```

---

## Summary

The Flights Service demonstrates a complete A2A agent implementation:

1. **Server Layer** (`main.py`): Exposes the agent via HTTP with an Agent Card
2. **Protocol Layer** (`agent_executor.py`): Bridges A2A protocol with business logic
3. **Logic Layer** (`agent.py`): LangGraph workflow for flight search
4. **LLM Layer** (`llm.py`, `prompts.py`): AI-powered evaluation

The key patterns to remember:
- Use `AgentExecutor` interface for A2A compliance
- Use `asyncio.to_thread()` for sync code in async context
- Always `await event_queue.enqueue_event()`
- Call `.build()` on A2AStarletteApplication

With this knowledge, you can build any A2A-compliant agent by following the same patterns.
