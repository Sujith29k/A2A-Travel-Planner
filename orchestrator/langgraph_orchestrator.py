"""
LangGraph Dynamic Orchestrator

This module implements a LangGraph workflow that dynamically discovers
A2A agent capabilities and routes requests based on agent card skills.

Workflow: discover_services → route_request → call_services → aggregate_results
"""
import os
import json
from typing import TypedDict, List, Dict, Any, Optional
from dataclasses import dataclass

import httpx
from langgraph.graph import StateGraph, END
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage
from dotenv import load_dotenv

import uuid

from prompts import ROUTING_PROMPT, AGGREGATE_RESULTS_PROMPT

load_dotenv()

# ANSI color codes for terminal output
class Colors:
    HEADER = '\033[95m'
    BLUE = '\033[94m'
    CYAN = '\033[96m'
    GREEN = '\033[92m'
    YELLOW = '\033[93m'
    RED = '\033[91m'
    BOLD = '\033[1m'
    END = '\033[0m'

def log(msg: str, color: str = Colors.CYAN):
    """Print a colored log message."""
    try:
        print(f"{color}[Orchestrator]{Colors.END} {msg}")
    except UnicodeEncodeError:
        # Fallback for Windows console encoding issues
        safe_msg = msg.encode('ascii', 'replace').decode('ascii')
        print(f"{color}[Orchestrator]{Colors.END} {safe_msg}")


# ============================================================================
# State Schema
# ============================================================================

@dataclass
class DiscoveredAgent:
    """Represents a discovered A2A agent with its capabilities."""
    url: str
    name: str
    description: str
    skills: List[Dict[str, Any]]
    agent_card: Any  # Full AgentCard object for A2AClient


class OrchestratorState(TypedDict):
    """State that flows through the LangGraph workflow."""
    user_input: str
    discovered_agents: List[Dict[str, Any]]  # Serialized DiscoveredAgent info
    routing_decision: List[Dict[str, Any]]   # Which agents to call with what params
    service_results: Dict[str, str]          # Results keyed by agent name
    final_response: str
    error: Optional[str]


# ============================================================================
# LLM Configuration
# ============================================================================

def get_llm() -> ChatOpenAI:
    """Get configured ChatOpenAI instance."""
    return ChatOpenAI(
        model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        temperature=0,
    )


# ============================================================================
# Node: Discover Services
# ============================================================================

def discover_services(state: OrchestratorState) -> OrchestratorState:
    """
    Fetch agent cards from all configured service URLs.
    
    Reads SERVICE_URLS from environment and fetches /.well-known/agent-card.json
    from each URL to discover available capabilities.
    """
    service_urls_str = os.getenv("SERVICE_URLS", "")
    if not service_urls_str:
        state["error"] = "No SERVICE_URLS configured"
        state["discovered_agents"] = []
        return state
    
    service_urls = [url.strip() for url in service_urls_str.split(",") if url.strip()]
    discovered_agents = []
    
    log(f"{Colors.BOLD}[DISCOVER SERVICES]{Colors.END}", Colors.HEADER)
    log(f"Checking {len(service_urls)} service URLs...", Colors.CYAN)
    
    with httpx.Client(timeout=10.0) as client:
        for url in service_urls:
            try:
                # Fetch agent card directly
                agent_card_url = f"{url.rstrip('/')}/.well-known/agent-card.json"
                response = client.get(agent_card_url)
                response.raise_for_status()
                agent_card = response.json()
                
                # Extract skill info for routing
                skills = []
                for skill in agent_card.get("skills", []):
                    skills.append({
                        "id": skill.get("id", ""),
                        "name": skill.get("name", ""),
                        "description": skill.get("description", ""),
                        "tags": skill.get("tags", []),
                        "examples": skill.get("examples", []),
                    })
                
                discovered_agents.append({
                    "url": url,
                    "name": agent_card.get("name", "Unknown"),
                    "description": agent_card.get("description", ""),
                    "skills": skills,
                    "_agent_card_url": agent_card.get("url", url),
                })
                skill_names = [s["name"] for s in skills]
                log(f"  [+] {Colors.GREEN}{agent_card.get('name', 'Unknown')}{Colors.END} @ {url}", Colors.CYAN)
                log(f"      Skills: {skill_names}", Colors.CYAN)
                
            except Exception as e:
                log(f"  [X] {Colors.RED}Failed{Colors.END} @ {url}: {e}", Colors.RED)
                continue
    
    log(f"Discovered {Colors.BOLD}{len(discovered_agents)}{Colors.END} agents total", Colors.GREEN)
    state["discovered_agents"] = discovered_agents
    return state


# ============================================================================
# Node: Route Request
# ============================================================================

def route_request(state: OrchestratorState) -> OrchestratorState:
    """
    Use LLM to decide which agents to call based on user request
    and discovered agent capabilities.
    """
    log(f"{Colors.BOLD}[ROUTE REQUEST]{Colors.END}", Colors.HEADER)
    log(f"User request: \"{state['user_input'][:80]}{'...' if len(state['user_input']) > 80 else ''}\"", Colors.CYAN)
    
    if not state["discovered_agents"]:
        state["error"] = "No agents discovered"
        state["routing_decision"] = []
        return state
    
    log(f"Asking LLM to match request to {len(state['discovered_agents'])} agent capabilities...", Colors.YELLOW)
    
    # Format agents for prompt
    agents_for_prompt = []
    for agent in state["discovered_agents"]:
        agents_for_prompt.append({
            "url": agent["url"],
            "name": agent["name"],
            "description": agent["description"],
            "skills": agent["skills"],
        })
    
    prompt = ROUTING_PROMPT.format(
        user_request=state["user_input"],
        agents_json=json.dumps(agents_for_prompt, indent=2),
    )
    
    llm = get_llm()
    
    try:
        response = llm.invoke([HumanMessage(content=prompt)])
        response_text = response.content.strip()
        
        # Parse JSON response
        # Handle markdown code blocks if present
        if response_text.startswith("```"):
            lines = response_text.split("\n")
            response_text = "\n".join(lines[1:-1])
        
        routing_decision = json.loads(response_text)
        
        # Filter to only agents we should call
        state["routing_decision"] = [
            r for r in routing_decision 
            if r.get("should_call", False)
        ]
        
        # Log routing decision
        for r in state["routing_decision"]:
            log(f"  -> {Colors.GREEN}{r.get('name', r['url'])}{Colors.END} with params: {r.get('params', {})}", Colors.CYAN)
        
        if not state["routing_decision"]:
            log(f"  {Colors.YELLOW}No services matched the request{Colors.END}", Colors.YELLOW)
        
    except json.JSONDecodeError as e:
        log(f"Failed to parse LLM routing response: {e}", Colors.RED)
        # Fallback: call all discovered agents with basic params
        state["routing_decision"] = [
            {
                "url": agent["url"],
                "name": agent["name"],
                "should_call": True,
                "params": {"query": state["user_input"]},
            }
            for agent in state["discovered_agents"]
        ]
    except Exception as e:
        print(f"[Orchestrator] Routing error: {e}")
        state["error"] = str(e)
        state["routing_decision"] = []
    
    return state


# ============================================================================
# Node: Call Services
# ============================================================================

def call_single_service(url: str, params: Dict[str, Any]) -> Dict[str, Any]:
    """Call a single A2A service using httpx."""
    payload = {
        "jsonrpc": "2.0",
        "id": str(uuid.uuid4()),
        "method": "message/send",
        "params": {
            "message": {
                "role": "user",
                "messageId": str(uuid.uuid4()),
                "parts": [{"text": json.dumps(params)}]
            }
        }
    }
    
    try:
        with httpx.Client(timeout=120.0) as client:
            response = client.post(url, json=payload)
            data = response.json()
        
        if "result" in data:
            result_obj = data["result"]
            parts = result_obj.get("parts", [])
            texts = [p.get("text", "") for p in parts if "text" in p]
            return {"status": "success", "response": "\n".join(texts)}
        elif "error" in data:
            return {"status": "error", "error": data["error"].get("message", str(data["error"]))}
        
        return {"status": "error", "error": "Invalid response format"}
    except Exception as e:
        return {"status": "error", "error": str(e)}


def call_services(state: OrchestratorState) -> OrchestratorState:
    """Call all routed services."""
    log(f"{Colors.BOLD}CALL SERVICES{Colors.END}", Colors.HEADER)
    
    if not state["routing_decision"]:
        log("No services to call", Colors.YELLOW)
        state["service_results"] = {}
        return state
    
    log(f"Calling {len(state['routing_decision'])} services...", Colors.CYAN)
    
    service_results = {}
    for routing in state["routing_decision"]:
        url = routing["url"]
        params = routing.get("params", {})
        name = routing.get("name", url)
        
        log(f"  Calling {name}...", Colors.CYAN)
        result = call_single_service(url, params)
        
        if result.get("status") == "success":
            service_results[name] = result.get("response", "")
            log(f"  [+] {Colors.GREEN}{name}{Colors.END}: Received response", Colors.GREEN)
        else:
            service_results[name] = json.dumps(result)
            log(f"  [!] {Colors.YELLOW}{name}{Colors.END}: {result.get('status', 'unknown')}", Colors.YELLOW)
    
    state["service_results"] = service_results
    return state


# ============================================================================
# Node: Aggregate Results
# ============================================================================

def aggregate_results(state: OrchestratorState) -> OrchestratorState:
    """
    Merge all service responses into a final formatted response.
    """
    log(f"{Colors.BOLD}[AGGREGATE RESULTS]{Colors.END}", Colors.HEADER)
    
    results = state.get("service_results", {})
    
    if not results:
        if state.get("error"):
            state["final_response"] = f"Error: {state['error']}"
        else:
            state["final_response"] = "No results available. No services were called or all services failed."
        return state
    
    # Build markdown response with sections for each service
    sections = []
    sections.append(f"# Travel Plan Results\n")
    sections.append(f"**Your request:** {state['user_input']}\n")
    
    # Add results by service type (detect from agent name)
    for agent_name, response in results.items():
        agent_name_lower = agent_name.lower()
        
        if "flight" in agent_name_lower:
            sections.append("## ✈️ Flights")
        elif "hotel" in agent_name_lower:
            sections.append("## 🏨 Hotels")
        elif "car" in agent_name_lower:
            sections.append("## 🚗 Cars")
        else:
            sections.append(f"## {agent_name}")
        
        sections.append(response)
        sections.append("")  # Empty line between sections
    
    state["final_response"] = "\n".join(sections)
    log(f"Aggregated {len(results)} service responses into final response", Colors.GREEN)
    log(f"{Colors.BOLD}[REQUEST COMPLETE]{Colors.END}", Colors.GREEN)
    return state


# ============================================================================
# LangGraph Workflow
# ============================================================================

def create_orchestrator_graph() -> StateGraph:
    """
    Create the LangGraph workflow for dynamic orchestration.
    
    Flow: discover_services → route_request → call_services → aggregate_results → END
    """
    workflow = StateGraph(OrchestratorState)
    
    # Add nodes
    workflow.add_node("discover_services", discover_services)
    workflow.add_node("route_request", route_request)
    workflow.add_node("call_services", call_services)
    workflow.add_node("aggregate_results", aggregate_results)
    
    # Set entry point
    workflow.set_entry_point("discover_services")
    
    # Add edges (linear flow)
    workflow.add_edge("discover_services", "route_request")
    workflow.add_edge("route_request", "call_services")
    workflow.add_edge("call_services", "aggregate_results")
    workflow.add_edge("aggregate_results", END)
    
    return workflow.compile()


# Lazy initialization of the graph
_orchestrator_graph = None

def get_orchestrator_graph():
    """Get or create the orchestrator graph (lazy initialization)."""
    global _orchestrator_graph
    if _orchestrator_graph is None:
        _orchestrator_graph = create_orchestrator_graph()
    return _orchestrator_graph


# ============================================================================
# Entry Point
# ============================================================================

def process_travel_request(user_input: str) -> str:
    """
    Main entry point for processing travel requests through the LangGraph workflow.
    
    Args:
        user_input: Natural language travel request from user
        
    Returns:
        Formatted response with travel options
    """
    initial_state: OrchestratorState = {
        "user_input": user_input,
        "discovered_agents": [],
        "routing_decision": [],
        "service_results": {},
        "final_response": "",
        "error": None,
    }
    
    # Run the graph
    graph = get_orchestrator_graph()
    final_state = graph.invoke(initial_state)
    
    return final_state.get("final_response", "An error occurred processing your request.")


# ============================================================================
# For testing
# ============================================================================

if __name__ == "__main__":
    # Test the orchestrator
    test_query = "I need to fly from Bangalore to San Francisco next week and need a hotel and rental car"
    print(f"Query: {test_query}\n")
    result = process_travel_request(test_query)
    print(result)
