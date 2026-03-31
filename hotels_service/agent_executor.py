"""
Hotels Agent Executor - A2A SDK Implementation

This module implements the AgentExecutor interface required by A2A SDK.
"""
import asyncio
from typing import AsyncIterable

from a2a.server.agent_execution import AgentExecutor
from a2a.server.events import EventQueue
from a2a.types import (
    Message,
    Part,
    Role,
    TextPart,
)
from a2a.utils import new_agent_text_message

from agent import process_hotel_request


class HotelsAgentExecutor(AgentExecutor):
    """
    A2A-compliant agent executor for the Hotels Agent.
    
    This class bridges the A2A protocol with our LangGraph-based hotel search agent.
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
        # Extract the user's message text from the request
        user_message = self._extract_message_text(context.message)
        
        # Run the synchronous LangGraph agent in a thread pool
        # This prevents blocking the async event loop
        result = await asyncio.to_thread(process_hotel_request, user_message)
        
        # Create the response message
        response_message = new_agent_text_message(result)
        
        # Enqueue the response event (must await in a2a-sdk v0.3.x)
        await event_queue.enqueue_event(response_message)

    async def cancel(self, context, event_queue: EventQueue) -> None:
        """
        Handle cancellation of an in-progress request.
        """
        pass

    def _extract_message_text(self, message: Message) -> str:
        """
        Extract text content from an A2A Message.
        
        Args:
            message: The A2A Message object
            
        Returns:
            The extracted text content
        """
        if message and message.parts:
            for part in message.parts:
                if hasattr(part, 'root') and hasattr(part.root, 'text'):
                    return part.root.text
        return ""
