# A2A Travel Planner

A multi-agent travel planning system built with Google's A2A (Agent-to-Agent) protocol. This project demonstrates cross-framework interoperability between LangGraph and CrewAI agents.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│              Client (React frontend/ or A2A NL client)           │
└────────────────────────────┬────────────────────────────────────┘
                             │ A2A Protocol (JSON or NL text)
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Orchestrator (8000)                           │
│   - Dual-path routing: JSON skill tags vs NL LLM router         │
│   - Cached agent-card discovery (~60s TTL)                      │
│   - Parallel A2A calls to backend services                      │
│   - JSON results envelope (flights / hotels / cars)             │
└────────┬──────────────────┬──────────────────┬──────────────────┘
         │ A2A              │ A2A              │ A2A
         ▼                  ▼                  ▼
┌────────────────┐  ┌────────────────┐  ┌────────────────┐
│ Flights (8001) │  │ Hotels (8002)  │  │  Cars (8003)   │
│   LangGraph    │  │   LangGraph    │  │    CrewAI      │
└────────────────┘  └────────────────┘  └────────────────┘
```

## Services

| Service      | Port | Framework | Description                          |
| ------------ | ---- | --------- | ------------------------------------ |
| Orchestrator | 8000 | A2A SDK   | Coordinates travel planning requests |
| Flights      | 8001 | LangGraph | Flight search and recommendations    |
| Hotels       | 8002 | LangGraph | Hotel search and recommendations     |
| Cars         | 8003 | CrewAI    | Car rental search with AI reasoning  |
| Frontend     | 3000 | React/Vite | Search UI (proxies `/api` to 8000)  |

## Request and response shapes

The orchestrator accepts **two** request shapes on the same A2A `message/send` text part.

### JSON (React app)

Send a JSON object (dates optional, ISO `YYYY-MM-DD`):

```json
{
  "origin": "BLR",
  "destination": "SFO",
  "departureDate": "2026-08-21",
  "returnDate": "2026-09-04",
  "passengers": 1,
  "cabinClass": "economy",
  "hotelStyle": "mid-range",
  "carType": "compact",
  "rawQuery": "..."
}
```

JSON requests are routed from cached agent-card skill tags (`flight` / `hotel` / `car`) — no LLM router call.

Mapped specialist params:

| Service | Fields |
| ------- | ------ |
| Flights | `origin`, `destination`, `travel_class` (from `cabinClass`), `num_travelers` (from `passengers`), `departure_date`, `return_date` |
| Hotels  | `location` = destination, `check_in` / `check_out` from dates, `star_rating` from `hotelStyle` when mappable (`luxury`→5, `mid-range`→3, `budget`→2) |
| Cars    | `location` = destination, `vehicle_type` from `carType`, `check_in` / `check_out` when present |

### Natural language (A2A test clients)

```
Plan a trip from New York to Miami. I need an SUV rental.
```

NL still uses the LLM `ROUTING_PROMPT`. Service responses are parsed as JSON and aggregated into the same envelope.

### Results envelope

`final_response` is always a JSON string keyed by skill tag (not agent name):

```json
{
  "flights": { "status": "success", "results": [] },
  "hotels": { "status": "success", "results": [] },
  "cars": { "status": "success", "results": [] }
}
```

Each category keeps the specialist payload (`results` items include `score`, `recommended`, `assessment`; the category may include `top_recommendation` and `reasoning`). If a service fails, that key is still present:

```json
{ "status": "error", "error": "...", "results": [] }
```

## Quick Start

### Prerequisites

- [uv](https://docs.astral.sh/uv/) on PATH (Python 3.12)
- Node.js 18+ (for the frontend)
- OpenAI API key

### Setup

1. **Set up environment variables:**

    ```bash
    # Copy .env to each service directory
    echo "OPENAI_API_KEY=your-key-here" > flights_service/.env
    cp flights_service/.env hotels_service/
    cp flights_service/.env cars_service/
    cp flights_service/.env orchestrator/
    ```

2. **Start the full stack** (one script):

    ```powershell
    .\start_all.ps1
    ```

    `start_all.ps1` creates each service `.venv` with `uv` if missing (`uv venv --python 3.12` and `uv pip install -r requirements.txt`), then starts everything with `uv run --no-project python main.py` from each service directory plus `npm run dev` in `frontend/` (runs `npm install` first if `node_modules` is missing).

    UI: [http://localhost:3000](http://localhost:3000) (Vite proxies `/api` to the orchestrator).

    Or start manually:

    ```bash
    # Terminal 1 - Flights
    cd flights_service && uv run --no-project python main.py

    # Terminal 2 - Hotels
    cd hotels_service && uv run --no-project python main.py

    # Terminal 3 - Cars
    cd cars_service && uv run --no-project python main.py

    # Terminal 4 - Orchestrator
    cd orchestrator && uv run --no-project python main.py

    # Terminal 5 - Frontend
    cd frontend && npm run dev
    ```

### Testing

```bash
# Test orchestrator NL path (requires all services running)
cd orchestrator
python test_client.py

# Test individual services
cd flights_service && python test_client.py
cd hotels_service && python test_client.py
cd cars_service && python test_client.py
```

## A2A Protocol

Each service exposes an A2A-compliant endpoint:

- **Agent Card:** `http://localhost:{port}/.well-known/agent-card.json`
- **API Endpoint:** `http://localhost:{port}/`

Streaming is not enabled. Specialist calls use a 90s HTTP timeout; the three A2A POSTs run in parallel.

## Project Structure

```
A2A-Travel-Planner/
├── frontend/                 # React + Vite search UI
├── flights_service/          # LangGraph-based flight search
│   ├── main.py              # A2A server entry point
│   ├── agent_executor.py    # A2A → LangGraph bridge (JSON out)
│   ├── agent.py             # LangGraph flight agent
│   ├── flights.json         # Mock flight data
│   └── test_client.py
├── hotels_service/           # LangGraph-based hotel search
│   ├── main.py
│   ├── agent_executor.py
│   ├── agent.py
│   ├── hotels.json          # Mock hotel data
│   └── test_client.py
├── cars_service/             # CrewAI-based car rental search
│   ├── main.py
│   ├── agent_executor.py
│   ├── crew.py              # CrewAI agent with tools
│   ├── cars.json            # Mock car rental data
│   └── test_client.py
├── orchestrator/             # Central coordination service
│   ├── main.py
│   ├── agent_executor.py
│   ├── langgraph_orchestrator.py
│   ├── prompts.py           # ROUTING_PROMPT (NL path)
│   └── test_client.py
├── start_all.ps1            # Start all services + frontend (uv + npm)
└── README.md
```

## Key Concepts Demonstrated

1. **A2A Protocol Implementation** - Using Google's official a2a-sdk
2. **Cross-Framework Interop** - LangGraph and CrewAI agents communicating
3. **Dual-path routing** - JSON skill-tag routing for the UI; LLM routing for NL clients
4. **Parallel Service Calls** - Orchestrator calls multiple backends simultaneously
5. **LLM-Powered Reasoning** - Each specialist agent uses GPT-4o-mini for ranking
6. **Agent Cards** - Standardized capability discovery with an in-process cache

## License

MIT
