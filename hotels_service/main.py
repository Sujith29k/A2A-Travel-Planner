"""
Hotels Service - A2A Agent Server

This module creates and runs the Hotels Agent server using the official A2A SDK.
Port: 8002
"""
import uvicorn
from a2a.server.apps import A2AStarletteApplication
from a2a.server.request_handlers import DefaultRequestHandler
from a2a.server.tasks import InMemoryTaskStore
from a2a.types import AgentCard, AgentSkill, AgentCapabilities

from agent_executor import HotelsAgentExecutor


def create_agent_card() -> AgentCard:
    """Create the agent card that describes this agent's capabilities."""
    return AgentCard(
        name="Hotels Agent",
        description="A hotel search specialist that finds and evaluates accommodation options using LLM-powered reasoning",
        version="1.0.0",
        url="http://localhost:8002",
        defaultInputModes=["text"],
        defaultOutputModes=["text"],
        skills=[
            AgentSkill(
                id="search_hotels",
                name="Search Hotels",
                description="Search for hotels by location, dates, and preferences. Returns assessed options with scores and recommendations.",
                tags=["hotel", "hotels", "accommodation", "travel", "booking"],
                examples=[
                    "Find hotels in New York for 3 nights",
                    "Search for luxury hotels in Paris",
                    "Budget hotels near Times Square"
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
        agent_executor=HotelsAgentExecutor(),
        task_store=InMemoryTaskStore(),
    )
    
    a2a_app = A2AStarletteApplication(
        agent_card=agent_card,
        http_handler=request_handler,
    )
    
    return a2a_app.build()


app = create_app()


if __name__ == "__main__":
    print("Starting Hotels Agent on http://localhost:8002")
    print("Agent Card: http://localhost:8002/.well-known/agent-card.json")
    uvicorn.run(app, host="0.0.0.0", port=8002)
