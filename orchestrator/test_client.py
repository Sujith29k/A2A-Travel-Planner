"""
Test Client for Orchestrator Service

Tests the Travel Planner Orchestrator using the official A2A client.
Run with: python test_client.py
"""
import uuid
import json
import asyncio
import httpx
import warnings
import os
from dotenv import load_dotenv

warnings.filterwarnings("ignore", category=DeprecationWarning)
load_dotenv()

from a2a.client import A2ACardResolver, A2AClient
from a2a.types import (
    MessageSendParams,
    Part,
    Role,
    SendMessageRequest,
    TextPart,
    Message,
)

BASE_URL = "http://localhost:8000"


def print_json_summary(text: str) -> None:
    """Print per-category counts from the orchestrator JSON envelope."""
    print("\n" + "-" * 50)
    try:
        data = json.loads(text)
    except (json.JSONDecodeError, TypeError):
        print(text)
        print("-" * 50)
        return

    if not isinstance(data, dict) or not any(k in data for k in ("flights", "hotels", "cars")):
        print(text)
        print("-" * 50)
        return

    print("JSON envelope summary:")
    for key in ("flights", "hotels", "cars"):
        block = data.get(key) or {}
        status = block.get("status", "missing")
        count = len(block.get("results") or [])
        line = f"  {key}: {status} ({count})"
        if status == "error":
            err = block.get("error", "")
            if err:
                line += f" — {err}"
        print(line)
    print("-" * 50)


async def test_agent_card():
    """Fetch and display the orchestrator agent card."""
    print("=" * 70)
    print("TEST 1: Fetch Agent Card")
    print("=" * 70)
    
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


async def test_natural_language_trip(agent_card):
    """Test natural language trip planning."""
    print("\n" + "=" * 70)
    print("TEST 2: Natural Language Trip Planning")
    print("=" * 70)
    
    query = "Plan a trip from New York to Miami. I need an SUV rental."
    
    async with httpx.AsyncClient(timeout=180.0) as httpx_client:
        client = A2AClient(
            httpx_client=httpx_client,
            agent_card=agent_card,
        )
        
        message = Message(
            role=Role.user,
            messageId=str(uuid.uuid4()),
            parts=[Part(root=TextPart(text=query))],
        )
        
        request = SendMessageRequest(
            id=str(uuid.uuid4()),
            params=MessageSendParams(message=message),
        )
        
        print(f"Query: '{query}'")
        print("Processing... (this may take a minute)")
        
        try:
            response = await client.send_message(request)
            print("\n[OK] Response received!")
            
            # Extract response text
            if hasattr(response, 'root') and hasattr(response.root, 'result'):
                result = response.root.result
                if hasattr(result, 'parts'):
                    for part in result.parts:
                        if hasattr(part, 'root') and hasattr(part.root, 'text'):
                            print_json_summary(part.root.text)
        except Exception as e:
            print(f"[ERROR] {e}")


async def test_specific_destination(agent_card):
    """Test trip to specific destination."""
    print("\n" + "=" * 70)
    print("TEST 3: Trip to Los Angeles")
    print("=" * 70)
    
    query = "I want to fly from JFK to LAX and need a convertible car"
    
    async with httpx.AsyncClient(timeout=180.0) as httpx_client:
        client = A2AClient(
            httpx_client=httpx_client,
            agent_card=agent_card,
        )
        
        message = Message(
            role=Role.user,
            messageId=str(uuid.uuid4()),
            parts=[Part(root=TextPart(text=query))],
        )
        
        request = SendMessageRequest(
            id=str(uuid.uuid4()),
            params=MessageSendParams(message=message),
        )
        
        print(f"Query: '{query}'")
        print("Processing...")
        
        try:
            response = await client.send_message(request)
            print("\n[OK] Response received!")
            
            if hasattr(response, 'root') and hasattr(response.root, 'result'):
                result = response.root.result
                if hasattr(result, 'parts'):
                    for part in result.parts:
                        if hasattr(part, 'root') and hasattr(part.root, 'text'):
                            print_json_summary(part.root.text)
        except Exception as e:
            print(f"[ERROR] {e}")


async def check_backend_services():
    """Check if backend services are running."""
    print("\n" + "=" * 70)
    print("Checking Backend Services...")
    print("=" * 70)
    
    # Read service URLs from environment variable
    service_urls_str = os.getenv("SERVICE_URLS", "")
    if not service_urls_str:
        print("  [WARNING] No SERVICE_URLS configured in .env")
        return
    
    service_urls = [url.strip() for url in service_urls_str.split(",") if url.strip()]
    
    async with httpx.AsyncClient(timeout=5.0) as client:
        for url in service_urls:
            try:
                response = await client.get(f"{url}/.well-known/agent-card.json")
                if response.status_code == 200:
                    agent_card = response.json()
                    print(f"  [+] {agent_card.get('name', 'Unknown')}: Online ({url})")
                else:
                    print(f"  [X] {url}: Error {response.status_code}")
            except httpx.ConnectError:
                print(f"  [X] {url}: Offline")
            except Exception as e:
                print(f"  [X] {url}: {e}")


async def main():
    """Run all tests."""
    print("\n--- Testing Travel Planner Orchestrator ---\n")
    
    # Check backend services
    await check_backend_services()
    
    # Get agent card
    agent_card = await test_agent_card()
    
    if agent_card:
        # Run trip planning tests
        await test_natural_language_trip(agent_card)
        # Uncomment the next line to run additional tests
        # await test_specific_destination(agent_card)
    
    print("\n" + "=" * 70)
    print("[OK] All tests completed!")
    print("=" * 70)


if __name__ == "__main__":
    asyncio.run(main())
