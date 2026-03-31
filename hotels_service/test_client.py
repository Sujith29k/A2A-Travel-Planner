"""
Test Client for Hotels Service (Official a2a-sdk)

This script tests the Hotels Agent using the official A2A client.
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

BASE_URL = "http://localhost:8002"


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


async def test_hotel_search(agent_card):
    """Test 2: Search for hotels in New York"""
    print("\n" + "=" * 60)
    print("TEST 2: Hotel Search (New York, luxury)")
    print("=" * 60)
    
    async with httpx.AsyncClient(timeout=120.0) as httpx_client:
        client = A2AClient(
            httpx_client=httpx_client,
            agent_card=agent_card,
        )
        
        search_params = {
            "location": "New York",
            "star_rating": 4,
            "amenities": ["gym"]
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
            
            if hasattr(response, 'result') and response.result:
                result = response.result
                if hasattr(result, 'status'):
                    print(f"   Status: {result.status}")
                
                if hasattr(result, 'artifacts') and result.artifacts:
                    for artifact in result.artifacts:
                        if hasattr(artifact, 'parts'):
                            for part in artifact.parts:
                                if hasattr(part, 'root') and hasattr(part.root, 'text'):
                                    print(f"\n   Response:\n{part.root.text[:500]}...")
                elif hasattr(result, 'parts') and result.parts:
                    for part in result.parts:
                        if hasattr(part, 'root') and hasattr(part.root, 'text'):
                            print(f"\n   Response:\n{part.root.text[:800]}...")
            else:
                print(f"   Raw response: {response}")
                
        except Exception as e:
            print(f"[ERROR] {e}")
            import traceback
            traceback.print_exc()


async def test_budget_search(agent_card):
    """Test 3: Search for budget hotels"""
    print("\n" + "=" * 60)
    print("TEST 3: Budget Hotel Search")
    print("=" * 60)
    
    async with httpx.AsyncClient(timeout=120.0) as httpx_client:
        client = A2AClient(
            httpx_client=httpx_client,
            agent_card=agent_card,
        )
        
        message = Message(
            role=Role.user,
            messageId=str(uuid.uuid4()),
            parts=[Part(root=TextPart(text="Find budget hotels in Los Angeles under $100"))],
        )
        
        request = SendMessageRequest(
            id=str(uuid.uuid4()),
            params=MessageSendParams(message=message),
        )
        
        print(f"Sending: budget hotels in Los Angeles")
        
        try:
            response = await client.send_message(request)
            print(f"[OK] Response received!")
            if hasattr(response, 'result') and response.result:
                result = response.result
                if hasattr(result, 'parts') and result.parts:
                    for part in result.parts:
                        if hasattr(part, 'root') and hasattr(part.root, 'text'):
                            print(f"\n   Response:\n{part.root.text[:500]}...")
        except Exception as e:
            print(f"[ERROR] {e}")


async def test_no_results(agent_card):
    """Test 4: Search with no matching hotels"""
    print("\n" + "=" * 60)
    print("TEST 4: No Results (Invalid Location)")
    print("=" * 60)
    
    async with httpx.AsyncClient(timeout=120.0) as httpx_client:
        client = A2AClient(
            httpx_client=httpx_client,
            agent_card=agent_card,
        )
        
        search_params = {
            "location": "Antarctica"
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
    print("\n--- Testing Hotels Service (Official A2A SDK) ---\n")
    
    agent_card = await test_agent_card()
    
    if agent_card:
        await test_hotel_search(agent_card)
        await test_budget_search(agent_card)
        await test_no_results(agent_card)
    
    print("\n" + "=" * 60)
    print("[OK] All tests completed!")
    print("=" * 60)


if __name__ == "__main__":
    asyncio.run(main())
