"""
Orchestrator Service - A2A Server Entry Point

This is the central orchestrator that:
1. Accepts natural language travel requests
2. Parses requests to extract travel parameters
3. Calls flights, hotels, and cars services in parallel
4. Aggregates results into a unified travel plan

Run with: python main.py
"""
import uvicorn
from a2a.server.apps import A2AStarletteApplication
from a2a.server.request_handlers import DefaultRequestHandler
from a2a.server.tasks import InMemoryTaskStore
from a2a.types import AgentCapabilities, AgentCard, AgentSkill

from agent_executor import OrchestratorAgentExecutor


def create_agent_card() -> AgentCard:
    """Create the Agent Card describing the orchestrator's capabilities."""
    skill = AgentSkill(
        id="plan_trip",
        name="Plan Trip",
        description="Plan a complete trip including flights, hotels, and car rentals using natural language",
        tags=["travel", "planning", "orchestration", "trip"],
        examples=[
            "Plan a trip from New York to Miami from Dec 20-25",
            "I need to travel from LAX to JFK next week, find me options",
            "Book a beach vacation to Miami with an SUV rental",
        ],
    )
    
    agent_card = AgentCard(
        name="Travel Planner Orchestrator",
        description="A multi-agent travel planner that coordinates flights, hotels, and car rentals to create comprehensive travel plans",
        url="http://localhost:8000/",
        version="1.0.0",
        defaultInputModes=["text"],
        defaultOutputModes=["text"],
        skills=[skill],
        capabilities=AgentCapabilities(
            streaming=False,
            pushNotifications=False,
        ),
    )
    
    return agent_card


def create_app():
    """Create the A2A Starlette application."""
    agent_executor = OrchestratorAgentExecutor()
    task_store = InMemoryTaskStore()
    request_handler = DefaultRequestHandler(
        agent_executor=agent_executor,
        task_store=task_store,
    )
    
    app = A2AStarletteApplication(
        agent_card=create_agent_card(),
        http_handler=request_handler,
    )
    
    return app.build()


app = create_app()

if __name__ == "__main__":
    print("Starting Travel Planner Orchestrator on http://localhost:8000")
    print("Agent Card: http://localhost:8000/.well-known/agent-card.json")
    uvicorn.run(app, host="0.0.0.0", port=8000)
