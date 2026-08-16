"""
Cars Service - A2A Agent Server using CrewAI

This module creates and runs the Cars Agent server using the official A2A SDK.
The agent uses CrewAI for its internal logic, demonstrating cross-framework interoperability.
Port: 8003
"""
import uvicorn
from a2a.server.apps import A2AStarletteApplication
from a2a.server.request_handlers import DefaultRequestHandler
from a2a.server.tasks import InMemoryTaskStore
from a2a.types import AgentCard, AgentSkill, AgentCapabilities

from agent_executor import CarsAgentExecutor


def create_agent_card() -> AgentCard:
    """Create the agent card that describes this agent's capabilities."""
    return AgentCard(
        name="Cars Agent",
        description="A car rental specialist that finds and evaluates rental car options using CrewAI and LLM-powered reasoning",
        version="1.0.0",
        url="http://localhost:8003",
        defaultInputModes=["text"],
        defaultOutputModes=["text"],
        skills=[
            AgentSkill(
                id="search_cars",
                name="Search Cars",
                description="Search for rental cars by location, dates, and vehicle type. Returns assessed options with scores and recommendations.",
                tags=["car", "cars", "rental", "travel", "booking"],
                examples=[
                    "Find rental cars in Los Angeles",
                    "Search for SUV rentals in Miami",
                    "Budget car rentals near JFK airport"
                ],
            )
        ],
        capabilities=AgentCapabilities(
            streaming=False,
            pushNotifications=False,
        ),
    )


def create_app():
    """Create the A2A Starlette application."""
    agent_card = create_agent_card()
    
    request_handler = DefaultRequestHandler(
        agent_executor=CarsAgentExecutor(),
        task_store=InMemoryTaskStore(),
    )
    
    a2a_app = A2AStarletteApplication(
        agent_card=agent_card,
        http_handler=request_handler,
    )
    
    return a2a_app.build()


app = create_app()


if __name__ == "__main__":
    print("Starting Cars Agent on http://localhost:8003")
    print("Agent Card: http://localhost:8003/.well-known/agent-card.json")
    uvicorn.run(app, host="0.0.0.0", port=8003)
