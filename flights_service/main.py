"""
Flights Service - A2A Server Entry Point (Official a2a-sdk)

This is the main entry point for the Flights Agent service.
It uses the official Google A2A SDK (a2a-sdk) to create a compliant A2A server.

Run with: python -m uvicorn main:app --port 8001 --reload
Or simply: python main.py
"""
import uvicorn
from a2a.server.apps import A2AStarletteApplication
from a2a.server.request_handlers import DefaultRequestHandler
from a2a.server.tasks import InMemoryTaskStore
from a2a.types import AgentCapabilities, AgentCard, AgentSkill

from agent_executor import FlightsAgentExecutor


def create_agent_card() -> AgentCard:
    """
    Create the Agent Card that describes this agent's capabilities.
    
    The Agent Card is served at /.well-known/agent.json and tells
    other agents/clients what this agent can do.
    """
    # Define the skills this agent offers
    skill = AgentSkill(
        id="search_flights",
        name="Search Flights",
        description="Find and evaluate flight options between airports with intelligent recommendations",
        tags=["flight", "flights", "travel", "search", "booking"],
        examples=[
            "Find flights from JFK to LAX",
            "Search for business class flights to Miami",
            '{"origin": "JFK", "destination": "LAX", "travel_class": "economy"}',
        ],
    )
    
    # Create the agent card
    agent_card = AgentCard(
        name="Flights Agent",
        description="A flight search specialist that finds and evaluates flight options using LLM-powered reasoning",
        url="http://localhost:8001/",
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
    """
    Create the A2A Starlette application.
    
    This sets up:
    1. The agent executor (handles message processing)
    2. The task store (manages task state)
    3. The request handler (routes requests to executor)
    4. The A2A application (serves the agent)
    """
    # Create the agent executor that will process requests
    agent_executor = FlightsAgentExecutor()
    
    # Create an in-memory task store for managing tasks
    task_store = InMemoryTaskStore()
    
    # Create the request handler that routes requests to our executor
    request_handler = DefaultRequestHandler(
        agent_executor=agent_executor,
        task_store=task_store,
    )
    
    # Create the A2A application
    a2a_app = A2AStarletteApplication(
        http_handler=request_handler,
        agent_card=create_agent_card(),
    )
    
    # Build and return the Starlette app
    return a2a_app.build()


# Create the app instance for uvicorn
app = create_app()


if __name__ == "__main__":
    # Run the server directly
    print("Starting Flights Agent on http://localhost:8001")
    print("Agent Card: http://localhost:8001/.well-known/agent-card.json")
    uvicorn.run(app, host="0.0.0.0", port=8001)
