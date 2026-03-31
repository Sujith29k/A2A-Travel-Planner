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
            error_message = f"Error processing car search: {str(e)}"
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
        """Format the car search result as a readable response."""
        if result.get("status") == "error":
            return f"Error: {result.get('error', 'Unknown error')}"
        
        cars = result.get("results", [])
        reasoning = result.get("reasoning", "")
        
        if not cars:
            return f"No cars found.\n\n{reasoning}"
        
        # Build a formatted response
        lines = [f"Found {len(cars)} rental car(s):\n"]
        
        for i, car in enumerate(cars[:5], 1):  # Show top 5
            recommended = " [RECOMMENDED]" if car.get("recommended") else ""
            lines.append(
                f"{i}. {car.get('company', 'Unknown')} - {car.get('vehicle_type', 'Unknown')}{recommended}\n"
                f"   Model: {car.get('model', 'N/A')}\n"
                f"   Price: ${car.get('price_per_day', 0)}/day\n"
                f"   Location: {car.get('location', 'N/A')}\n"
                f"   Score: {car.get('score', 'N/A')}/10"
            )
            if car.get("assessment"):
                lines.append(f"   Assessment: {car['assessment']}")
            lines.append("")
        
        if reasoning:
            lines.append(f"\n>> Reasoning: {reasoning}")
        
        # Include raw JSON for programmatic access
        lines.append(f"\n---\nRaw JSON:\n{json.dumps(result, indent=2)}")
        
        return "\n".join(lines)
