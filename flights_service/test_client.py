"""
Test Client for Flights Service (Official a2a-sdk)

This script tests the Flights Agent using the official A2A client.
Run with: python test_client.py
"""
import uuid
import asyncio
import httpx
from a2a.client import A2ACardResolver, A2AClient
from a2a.types import (
    MessageSendParams,
    Part,
    Role,
    SendMessageRequest,
    TextPart,
    Message,
)

BASE_URL = "http://localhost:8001"


async def test_agent_card():
    """Test 1: Fetch and display the agent card"""
    print("=" * 60)
    print("TEST 1: Fetch Agent Card")
    print("=" * 60)
    
    async with httpx.AsyncClient() as httpx_client:
        resolver = A2ACardResolver(
            httpx_client=httpx_client,
            base_url=BASE_URL,
        )
        
        try:
            agent_card = await resolver.get_agent_card()
            print(f"[OK] Agent Card fetched successfully!")
            print(f"   Name: {agent_card.name}")
            print(f"   Description: {agent_card.description}")
            print(f"   Version: {agent_card.version}")
            print(f"   Skills: {[s.name for s in agent_card.skills]}")
            return agent_card
        except Exception as e:
            print(f"[ERROR] Error fetching agent card: {e}")
            return None


async def test_flight_search(agent_card):
    """Test 2: Search for flights JFK to LAX"""
    print("\n" + "=" * 60)
    print("TEST 2: Flight Search (JFK to LAX)")
    print("=" * 60)
    
    async with httpx.AsyncClient(timeout=120.0) as httpx_client:  # Extended timeout
        client = A2AClient(
            httpx_client=httpx_client,
            agent_card=agent_card,
        )
        
        # Create the search request as JSON
        search_params = {
            "origin": "JFK",
            "destination": "LAX",
            "travel_class": "economy",
            "num_travelers": 2
        }
        
        message = Message(
            role=Role.user,
            messageId=str(uuid.uuid4()),
            parts=[Part(root=TextPart(text=str(search_params).replace("'", '"')))],
        )
        
        request = SendMessageRequest(
            id=str(uuid.uuid4()),
            params=MessageSendParams(message=message),
        )
        
        print(f"Sending: {search_params}")
        
        try:
            response = await client.send_message(request)
            print(f"[OK] Response received!")
            
            # Extract the response text
            if hasattr(response, 'result') and response.result:
                result = response.result
                if hasattr(result, 'status'):
                    print(f"   Status: {result.status}")
                
                # Try to get the message content
                if hasattr(result, 'artifacts') and result.artifacts:
                    for artifact in result.artifacts:
                        if hasattr(artifact, 'parts'):
                            for part in artifact.parts:
                                if hasattr(part, 'root') and hasattr(part.root, 'text'):
                                    print(f"\n   Response:\n{part.root.text[:500]}...")
            else:
                print(f"   Raw response: {response}")
                
        except Exception as e:
            print(f"[ERROR] {e}")
            import traceback
            traceback.print_exc()


async def test_no_results(agent_card):
    """Test 3: Search with no matching flights"""
    print("\n" + "=" * 60)
    print("TEST 3: No Results (Invalid Route)")
    print("=" * 60)
    
    async with httpx.AsyncClient(timeout=120.0) as httpx_client:  # Extended timeout
        client = A2AClient(
            httpx_client=httpx_client,
            agent_card=agent_card,
        )
        
        search_params = {
            "origin": "XYZ",
            "destination": "ABC"
        }
        
        message = Message(
            role=Role.user,
            messageId=str(uuid.uuid4()),
            parts=[Part(root=TextPart(text=str(search_params).replace("'", '"')))],
        )
        
        request = SendMessageRequest(
            id=str(uuid.uuid4()),
            params=MessageSendParams(message=message),
        )
        
        print(f"Sending: {search_params}")
        
        try:
            response = await client.send_message(request)
            print(f"[OK] Response received!")
            if hasattr(response, 'result'):
                print(f"   Result type: {type(response.result)}")
        except Exception as e:
            print(f"[ERROR] {e}")


async def main():
    print("\n--- Testing Flights Service (Official A2A SDK) ---\n")
    
    # Test 1: Get agent card
    agent_card = await test_agent_card()
    
    if agent_card:
        # Test 2: Flight search
        await test_flight_search(agent_card)
        
        # Test 3: No results
        await test_no_results(agent_card)
    
    print("\n" + "=" * 60)
    print("[OK] All tests completed!")
    print("=" * 60)


if __name__ == "__main__":
    asyncio.run(main())
