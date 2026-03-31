"""
Flights Agent Executor - A2A Protocol Implementation

This file implements the AgentExecutor interface from the official a2a-sdk.
The executor bridges between the A2A protocol and our LangGraph flight search logic.
"""
import json
import asyncio
from a2a.server.agent_execution import AgentExecutor
from a2a.server.agent_execution.context import RequestContext
from a2a.server.events.event_queue import EventQueue
from a2a.utils import new_agent_text_message

from agent import process_flight_request


class FlightsAgentExecutor(AgentExecutor):
    """
    Executor that handles A2A requests for flight searches.
    
    This class implements the official A2A AgentExecutor interface:
    - execute(): Process incoming messages and return results
    - cancel(): Handle cancellation requests (not supported for this agent)
    """
    
    async def execute(self, context: RequestContext, event_queue: EventQueue) -> None:
        """
        Execute a flight search request.
        
        Args:
            context: Contains the request details including the user's message
            event_queue: Queue to send response events back to the client
        """
        try:
            # Extract the user's message from the request context
            user_message = context.get_user_input()
            
            # Parse the JSON request from the message text
            # The message could be plain text or JSON with search parameters
            try:
                if user_message:
                    request_data = json.loads(user_message)
                else:
                    request_data = {}
            except json.JSONDecodeError:
                # If not valid JSON, treat as natural language (future: parse with LLM)
                request_data = {"query": user_message}
            
            # Process through our LangGraph flight agent
            # Run in thread pool to avoid blocking async event loop
            result = await asyncio.to_thread(process_flight_request, request_data)
            
            # Format the response as a readable message
            response_text = self._format_response(result)
            
            # Enqueue the response event (must await - it's a coroutine)
            await event_queue.enqueue_event(new_agent_text_message(response_text))
            
        except Exception as e:
            # Handle any errors gracefully
            error_message = f"Error processing flight search: {str(e)}"
            await event_queue.enqueue_event(new_agent_text_message(error_message))
    
    async def cancel(self, context: RequestContext, event_queue: EventQueue) -> None:
        """
        Handle cancellation of a flight search request.
        
        This agent doesn't support cancellation since searches are fast.
        """
        raise Exception("Cancellation not supported for flight search")
    
    def _format_response(self, result: dict) -> str:
        """
        Format the flight search result as a readable response.
        
        Args:
            result: The result dictionary from process_flight_request
            
        Returns:
            A formatted string response
        """
        if result.get("status") == "error":
            return f"Error: {result.get('error', 'Unknown error')}"
        
        flights = result.get("results", [])
        reasoning = result.get("reasoning", "")
        
        if not flights:
            return f"No flights found.\n\n{reasoning}"
        
        # Build a formatted response
        lines = [f"Found {len(flights)} flight(s):\n"]
        
        for i, flight in enumerate(flights[:5], 1):  # Show top 5
            recommended = " [RECOMMENDED]" if flight.get("recommended") else ""
            lines.append(
                f"{i}. {flight['carrier']} - ${flight['price']}{recommended}\n"
                f"   {flight['origin']} → {flight['destination']}\n"
                f"   Departure: {flight['departure_time']}, "
                f"Stops: {flight['stops']}, Class: {flight['travel_class']}\n"
                f"   Score: {flight.get('score', 'N/A')}/10"
            )
            if flight.get("assessment"):
                lines.append(f"   Assessment: {flight['assessment']}")
            lines.append("")
        
        if reasoning:
            lines.append(f"\n>> Reasoning: {reasoning}")
        
        # Also include the raw JSON for programmatic access
        lines.append(f"\n---\nRaw JSON:\n{json.dumps(result, indent=2)}")
        
        return "\n".join(lines)
