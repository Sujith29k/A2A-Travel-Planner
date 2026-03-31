# A2A Travel Planner

A multi-agent travel planning system built with Google's A2A (Agent-to-Agent) protocol. This project demonstrates cross-framework interoperability between LangGraph and CrewAI agents.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Client                                   │
└────────────────────────────┬────────────────────────────────────┘
                             │ A2A Protocol
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Orchestrator (8000)                           │
│   - NLP parsing of travel requests                              │
│   - Parallel A2A calls to backend services                      │
│   - Result aggregation                                          │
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

## Quick Start

### Prerequisites

- Python 3.12
- OpenAI API key
- Install dependencies for each service

### Setup

1. **Set up environment variables:**

    ```bash
    # Copy .env to each service directory
    echo "OPENAI_API_KEY=your-key-here" > flights_service/.env
    cp flights_service/.env hotels_service/
    cp flights_service/.env cars_service/
    cp flights_service/.env orchestrator/
    ```

2. **Install dependencies:**

    ```bash
    pip install a2a-sdk[http-server] langchain langchain-openai crewai crewai-tools python-dotenv
    ```

3. **Start all services:**

    ```powershell
    .\start_all.ps1
    ```

    Or start manually:

    ```bash
    # Terminal 1 - Flights
    cd flights_service && python main.py

    # Terminal 2 - Hotels
    cd hotels_service && python main.py

    # Terminal 3 - Cars
    cd cars_service && python main.py

    # Terminal 4 - Orchestrator
    cd orchestrator && python main.py
    ```

### Testing

```bash
# Test orchestrator (requires all services running)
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

Example natural language queries to the orchestrator:

- "Plan a trip from New York to Miami"
- "Find flights from JFK to LAX with an SUV rental"
- "I need a beach vacation to Miami with a convertible"

## Project Structure

```
A2A_travel_planner/
├── flights_service/          # LangGraph-based flight search
│   ├── main.py              # A2A server entry point
│   ├── agent_executor.py    # A2A → LangGraph bridge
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
│   ├── nlp_parser.py        # LLM-based request parsing
│   ├── service_client.py    # A2A client for backend calls
│   └── test_client.py
├── start_all.ps1            # Start all services script
└── README.md
```

## Key Concepts Demonstrated

1. **A2A Protocol Implementation** - Using Google's official a2a-sdk
2. **Cross-Framework Interop** - LangGraph and CrewAI agents communicating
3. **Parallel Service Calls** - Orchestrator calls multiple backends simultaneously
4. **LLM-Powered Reasoning** - Each agent uses GPT-4o-mini for intelligent responses
5. **Agent Cards** - Standardized capability discovery

## License

MIT
