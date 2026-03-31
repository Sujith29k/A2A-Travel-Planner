"""
Orchestrator Agent Executor

Implements the A2A AgentExecutor interface to handle travel planning requests.
Uses LangGraph workflow to dynamically discover and route to backend services.
"""
import asyncio
from a2a.server.agent_execution import AgentExecutor
from a2a.server.agent_execution.context import RequestContext
from a2a.server.events.event_queue import EventQueue
from a2a.utils import new_agent_text_message

from langgraph_orchestrator import process_travel_request
from dotenv import load_dotenv

load_dotenv()


class OrchestratorAgentExecutor(AgentExecutor):
    """
    Agent executor that orchestrates travel planning using LangGraph.
    
    Workflow (via LangGraph):
    1. Discover available services by fetching agent cards
    2. Route request to relevant services based on capabilities
    3. Call services in parallel
    4. Aggregate results into a cohesive travel plan
    """
    
    async def execute(self, context: RequestContext, event_queue: EventQueue) -> None:
        """Execute the travel planning workflow using LangGraph."""
        try:
            # Extract user query from context
            user_query = context.get_user_input() or ""
            
            if not user_query.strip():
                response_text = "Please describe your travel needs. For example: 'Plan a trip from New York to Miami next week'"
            else:
                # Run the LangGraph orchestrator
                response_text = await asyncio.to_thread(process_travel_request, user_query)
            
            # Send the response
            await event_queue.enqueue_event(new_agent_text_message(response_text))
            
        except Exception as e:
            error_text = f"Error processing travel request: {str(e)}"
            await event_queue.enqueue_event(new_agent_text_message(error_text))
    
    async def cancel(self, context: RequestContext, event_queue: EventQueue) -> None:
        """Cancel a running task."""
        pass
