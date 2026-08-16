"""
Cars Agent Executor - A2A SDK Implementation with CrewAI

This module implements the AgentExecutor interface required by A2A SDK.
It bridges A2A protocol with CrewAI-based car search logic.
"""
import asyncio
import json
from a2a.server.agent_execution import AgentExecutor
from a2a.server.events import EventQueue
from a2a.types import Message
from a2a.utils import new_agent_text_message

from crew import process_car_request


class CarsAgentExecutor(AgentExecutor):
    """
    A2A-compliant agent executor for the Cars Agent.
    
    This class bridges the A2A protocol with our CrewAI-based car search agent.
    """

    async def execute(
        self,
        context,
        event_queue: EventQueue,
    ) -> None:
        """
        Execute the agent logic for a given request.
        
        Args:
            context: Contains the user's message and request context
            event_queue: Queue to send response events back to the client
        """
        try:
            # Extract the user's message text from the request
            user_message = self._extract_message_text(context.message)
            
            # Parse the request (JSON or natural language)
            try:
                request_data = json.loads(user_message) if user_message else {}
            except json.JSONDecodeError:
                request_data = {"query": user_message}
            
            # Run the CrewAI agent in a thread pool (CrewAI is synchronous)
            result = await asyncio.to_thread(process_car_request, request_data)
            
            # Format and send the response
            response_text = self._format_response(result)
            await event_queue.enqueue_event(new_agent_text_message(response_text))
            
        except Exception as e:
            error_message = json.dumps({
                "status": "error",
                "error": f"Error processing car search: {str(e)}",
                "results": [],
            })
            await event_queue.enqueue_event(new_agent_text_message(error_message))

    async def cancel(self, context, event_queue: EventQueue) -> None:
        """Handle cancellation of an in-progress request."""
        pass

    def _extract_message_text(self, message: Message) -> str:
        """Extract text content from an A2A Message."""
        if message and message.parts:
            for part in message.parts:
                if hasattr(part, 'root') and hasattr(part.root, 'text'):
                    return part.root.text
        return ""

    def _format_response(self, result: dict) -> str:
        """Serialize the car search result as JSON (including error dicts)."""
        if not isinstance(result, dict):
            result = {"status": "error", "error": str(result), "results": []}
        if result.get("status") == "error" and "results" not in result:
            result = {**result, "results": []}
        return json.dumps(result)
