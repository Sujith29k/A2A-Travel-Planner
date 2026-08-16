"""
LangGraph Dynamic Orchestrator

This module implements a LangGraph workflow that dynamically discovers
A2A agent capabilities and routes requests based on agent card skills.

Workflow: discover_services → route_request → call_services → aggregate_results
"""
import os
import json
import time
import copy
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed
from threading import Lock
from typing import TypedDict, List, Dict, Any, Optional
from dataclasses import dataclass

import httpx
from langgraph.graph import StateGraph, END
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage
from dotenv import load_dotenv

from prompts import ROUTING_PROMPT

load_dotenv()

SERVICE_CALL_TIMEOUT = 90.0
AGENT_CARD_CACHE_TTL_SECONDS = 60.0
ENVELOPE_KEYS = ("flights", "hotels", "cars")

HOTEL_STYLE_TO_STARS = {
    "luxury": 5,
    "mid-range": 3,
    "midrange": 3,
    "mid_range": 3,
    "budget": 2,
}

# City names (and aliases) → mock-inventory IATA codes. Hotels already map IATA→city.
CITY_TO_IATA = {
    "new york": "JFK",
    "nyc": "JFK",
    "manhattan": "JFK",
    "miami": "MIA",
    "los angeles": "LAX",
    "la": "LAX",
    "san francisco": "SFO",
    "sf": "SFO",
    "chicago": "ORD",
    "bangalore": "BLR",
    "bengaluru": "BLR",
}


def to_iata(value: Optional[str]) -> Optional[str]:
    """Map a city name to IATA; leave airport codes and unknown values as-is."""
    if not value:
        return value
    raw = str(value).strip()
    if not raw:
        return value
    mapped = CITY_TO_IATA.get(raw.lower())
    if mapped:
        return mapped
    if len(raw) == 3 and raw.isalpha():
        return raw.upper()
    return raw


def normalize_location_params(params: Dict[str, Any]) -> Dict[str, Any]:
    """Apply city→IATA mapping to origin/destination/location fields."""
    if not params:
        return params
    out = dict(params)
    for key in ("origin", "destination", "location"):
        if out.get(key):
            out[key] = to_iata(str(out[key]))
    return out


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
    service_results: Dict[str, Any]          # Results keyed by skill tag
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
# Agent-card cache (process memory, ~60s TTL)
# ============================================================================

_agent_card_cache_lock = Lock()
_agent_card_cache: Dict[str, Any] = {
    "urls": "",
    "fetched_at": 0.0,
    "agents": [],
}


def _cache_age_seconds() -> float:
    fetched_at = _agent_card_cache.get("fetched_at") or 0.0
    if not fetched_at:
        return float("inf")
    return time.monotonic() - fetched_at


# ============================================================================
# Skill-tag helpers
# ============================================================================

def classify_agent(agent: Dict[str, Any]) -> Optional[str]:
    """Map a discovered agent to an envelope key via skill tags/ids (flight/hotel/car)."""
    parts: List[str] = [
        str(agent.get("name", "")),
        str(agent.get("description", "")),
    ]
    for skill in agent.get("skills") or []:
        parts.append(str(skill.get("id", "")))
        parts.append(str(skill.get("name", "")))
        parts.extend(str(tag) for tag in (skill.get("tags") or []))
    blob = " ".join(parts).lower()
    if "flight" in blob:
        return "flights"
    if "hotel" in blob:
        return "hotels"
    if "car" in blob:
        return "cars"
    return None


def try_parse_json_object(text: str) -> Optional[Dict[str, Any]]:
    """Return a dict if the message is a JSON object; otherwise None (NL path)."""
    stripped = (text or "").strip()
    if not stripped.startswith("{"):
        return None
    try:
        data = json.loads(stripped)
    except json.JSONDecodeError:
        return None
    if isinstance(data, dict):
        return data
    return None


def map_json_params(payload: Dict[str, Any]) -> Dict[str, Dict[str, Any]]:
    """Map frontend SearchParams JSON onto per-service request dicts."""
    origin = to_iata(payload.get("origin"))
    destination = to_iata(payload.get("destination"))
    departure_date = payload.get("departureDate") or payload.get("departure_date")
    return_date = payload.get("returnDate") or payload.get("return_date")
    passengers = payload.get("passengers", 1)
    cabin_class = payload.get("cabinClass") or payload.get("travel_class") or "economy"
    hotel_style = payload.get("hotelStyle")
    car_type = payload.get("carType") or payload.get("vehicle_type")

    star_rating = None
    if isinstance(hotel_style, str):
        star_rating = HOTEL_STYLE_TO_STARS.get(hotel_style.strip().lower())

    flights: Dict[str, Any] = {}
    if origin:
        flights["origin"] = origin
    if destination:
        flights["destination"] = destination
    flights["travel_class"] = cabin_class
    flights["num_travelers"] = passengers if passengers is not None else 1
    if departure_date:
        flights["departure_date"] = departure_date
    if return_date:
        flights["return_date"] = return_date

    hotels: Dict[str, Any] = {}
    if destination:
        hotels["location"] = destination
    if departure_date:
        hotels["check_in"] = departure_date
    if return_date:
        hotels["check_out"] = return_date
    if star_rating:
        hotels["star_rating"] = star_rating

    cars: Dict[str, Any] = {}
    if destination:
        cars["location"] = destination
    if car_type:
        cars["vehicle_type"] = car_type
    if departure_date:
        cars["check_in"] = departure_date
    if return_date:
        cars["check_out"] = return_date

    return {"flights": flights, "hotels": hotels, "cars": cars}


def empty_service_result(status: str = "success", error: Optional[str] = None) -> Dict[str, Any]:
    payload: Dict[str, Any] = {"status": status, "results": []}
    if error is not None:
        payload["error"] = error
    return payload


def parse_service_payload(raw: str) -> Dict[str, Any]:
    """Parse a specialist agent's JSON body into an envelope category object."""
    text = (raw or "").strip()
    if not text:
        return empty_service_result("error", "Empty service response")
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        return empty_service_result("error", text[:500])
    if not isinstance(data, dict):
        return empty_service_result("error", "Service response was not a JSON object")
    if "results" not in data or data["results"] is None:
        data["results"] = []
    if data.get("status") == "error" and "error" not in data:
        data["error"] = "Service error"
    return data


def envelope_key_for(skill_key: Optional[str], name: str = "") -> Optional[str]:
    """Normalize a skill tag or agent name to flights/hotels/cars."""
    if skill_key in ENVELOPE_KEYS:
        return skill_key
    blob = f"{skill_key or ''} {name}".lower()
    if "flight" in blob:
        return "flights"
    if "hotel" in blob:
        return "hotels"
    if "car" in blob:
        return "cars"
    return None


def attach_skill_keys(routing: List[Dict[str, Any]], agents: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    url_to_key = {agent["url"]: classify_agent(agent) for agent in agents}
    annotated = []
    for item in routing:
        skill_key = item.get("skill_key") or url_to_key.get(item.get("url"))
        skill_key = envelope_key_for(skill_key, item.get("name", ""))
        item = dict(item)
        item["skill_key"] = skill_key
        annotated.append(item)
    return annotated


# ============================================================================
# Node: Discover Services
# ============================================================================

def discover_services(state: OrchestratorState) -> OrchestratorState:
    """
    Fetch agent cards from all configured service URLs.

    Reads SERVICE_URLS from environment and fetches /.well-known/agent-card.json
    from each URL to discover available capabilities. Cards are cached in process
    memory for ~60 seconds.
    """
    service_urls_str = os.getenv("SERVICE_URLS", "")
    if not service_urls_str:
        state["error"] = "No SERVICE_URLS configured"
        state["discovered_agents"] = []
        return state

    service_urls = [url.strip() for url in service_urls_str.split(",") if url.strip()]

    log(f"{Colors.BOLD}[DISCOVER SERVICES]{Colors.END}", Colors.HEADER)

    with _agent_card_cache_lock:
        cache_hit = (
            _agent_card_cache.get("urls") == service_urls_str
            and _cache_age_seconds() < AGENT_CARD_CACHE_TTL_SECONDS
            and _agent_card_cache.get("agents")
        )
        if cache_hit:
            cached_agents = copy.deepcopy(_agent_card_cache["agents"])
            age = int(_cache_age_seconds())
            log(
                f"Using cached agent cards ({len(cached_agents)} agents, age {age}s, TTL {int(AGENT_CARD_CACHE_TTL_SECONDS)}s)",
                Colors.GREEN,
            )
            state["discovered_agents"] = cached_agents
            return state

    log(f"Checking {len(service_urls)} service URLs...", Colors.CYAN)

    discovered_agents = []
    with httpx.Client(timeout=10.0) as client:
        for url in service_urls:
            try:
                agent_card_url = f"{url.rstrip('/')}/.well-known/agent-card.json"
                response = client.get(agent_card_url)
                response.raise_for_status()
                agent_card = response.json()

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

    if discovered_agents:
        with _agent_card_cache_lock:
            _agent_card_cache["urls"] = service_urls_str
            _agent_card_cache["fetched_at"] = time.monotonic()
            _agent_card_cache["agents"] = copy.deepcopy(discovered_agents)
        log(f"Discovered {Colors.BOLD}{len(discovered_agents)}{Colors.END} agents total (cached {int(AGENT_CARD_CACHE_TTL_SECONDS)}s)", Colors.GREEN)
        state["discovered_agents"] = discovered_agents
        return state

    with _agent_card_cache_lock:
        stale = copy.deepcopy(_agent_card_cache.get("agents") or [])
    if stale:
        log(f"Fetch failed; using stale cached agent cards ({len(stale)} agents)", Colors.YELLOW)
        state["discovered_agents"] = stale
        return state

    log("Discovered 0 agents total", Colors.YELLOW)
    state["discovered_agents"] = []
    return state


# ============================================================================
# Node: Route Request
# ============================================================================

def _route_from_json(state: OrchestratorState, payload: Dict[str, Any]) -> OrchestratorState:
    """Deterministic routing from cached agent-card skill tags (no LLM)."""
    log("JSON request detected — routing from agent-card skill tags", Colors.GREEN)
    params_by_key = map_json_params(payload)

    routing_decision = []
    for agent in state["discovered_agents"]:
        skill_key = classify_agent(agent)
        if skill_key not in params_by_key:
            log(f"  Skipping {agent.get('name')} (no flight/hotel/car skill tag)", Colors.YELLOW)
            continue
        routing_decision.append({
            "url": agent["url"],
            "name": agent["name"],
            "should_call": True,
            "skill_key": skill_key,
            "params": params_by_key[skill_key],
        })
        log(f"  -> {Colors.GREEN}{agent['name']}{Colors.END} [{skill_key}] params: {params_by_key[skill_key]}", Colors.CYAN)

    if not routing_decision:
        log(f"  {Colors.YELLOW}No services matched flight/hotel/car skill tags{Colors.END}", Colors.YELLOW)

    state["routing_decision"] = routing_decision
    return state


def _route_from_nl(state: OrchestratorState) -> OrchestratorState:
    """LLM router for natural-language A2A clients (ROUTING_PROMPT)."""
    log("NL request detected — LLM routing", Colors.YELLOW)
    log(f"Asking LLM to match request to {len(state['discovered_agents'])} agent capabilities...", Colors.YELLOW)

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

        if response_text.startswith("```"):
            lines = response_text.split("\n")
            response_text = "\n".join(lines[1:-1])

        routing_decision = json.loads(response_text)

        routing_decision = [
            r for r in routing_decision
            if r.get("should_call", False)
        ]
        routing_decision = attach_skill_keys(routing_decision, state["discovered_agents"])
        for item in routing_decision:
            item["params"] = normalize_location_params(item.get("params") or {})

        for r in routing_decision:
            log(f"  -> {Colors.GREEN}{r.get('name', r['url'])}{Colors.END} [{r.get('skill_key')}] params: {r.get('params', {})}", Colors.CYAN)

        if not routing_decision:
            log(f"  {Colors.YELLOW}No services matched the request{Colors.END}", Colors.YELLOW)

        state["routing_decision"] = routing_decision

    except json.JSONDecodeError as e:
        log(f"Failed to parse LLM routing response: {e}", Colors.RED)
        state["routing_decision"] = attach_skill_keys(
            [
                {
                    "url": agent["url"],
                    "name": agent["name"],
                    "should_call": True,
                    "params": {"query": state["user_input"]},
                }
                for agent in state["discovered_agents"]
            ],
            state["discovered_agents"],
        )
    except Exception as e:
        print(f"[Orchestrator] Routing error: {e}")
        state["error"] = str(e)
        state["routing_decision"] = []

    return state


def route_request(state: OrchestratorState) -> OrchestratorState:
    """
    Dual-path routing: JSON objects use skill-tag mapping; NL uses ROUTING_PROMPT.
    """
    log(f"{Colors.BOLD}[ROUTE REQUEST]{Colors.END}", Colors.HEADER)
    log(f"User request: \"{state['user_input'][:80]}{'...' if len(state['user_input']) > 80 else ''}\"", Colors.CYAN)

    if not state["discovered_agents"]:
        state["error"] = "No agents discovered"
        state["routing_decision"] = []
        return state

    payload = try_parse_json_object(state["user_input"])
    if payload is not None:
        return _route_from_json(state, payload)
    return _route_from_nl(state)


# ============================================================================
# Node: Call Services
# ============================================================================

def call_single_service(url: str, params: Dict[str, Any]) -> Dict[str, Any]:
    """Call a single A2A service using httpx (no streaming)."""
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
        with httpx.Client(timeout=SERVICE_CALL_TIMEOUT) as client:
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
    """Call all routed services in parallel via ThreadPoolExecutor."""
    log(f"{Colors.BOLD}CALL SERVICES{Colors.END}", Colors.HEADER)

    if not state["routing_decision"]:
        log("No services to call", Colors.YELLOW)
        state["service_results"] = {}
        return state

    log(f"Calling {len(state['routing_decision'])} services in parallel...", Colors.CYAN)

    def _invoke(routing: Dict[str, Any]) -> tuple:
        url = routing["url"]
        params = routing.get("params", {})
        name = routing.get("name", url)
        skill_key = routing.get("skill_key")
        log(f"  Calling {name}...", Colors.CYAN)
        result = call_single_service(url, params)
        return skill_key, name, result

    service_results: Dict[str, Any] = {}
    workers = max(len(state["routing_decision"]), 1)
    with ThreadPoolExecutor(max_workers=workers) as executor:
        futures = [executor.submit(_invoke, routing) for routing in state["routing_decision"]]
        for future in as_completed(futures):
            skill_key, name, result = future.result()
            key = envelope_key_for(skill_key, name) or name
            if result.get("status") == "success":
                service_results[key] = parse_service_payload(result.get("response", ""))
                log(f"  [+] {Colors.GREEN}{name}{Colors.END}: Received response", Colors.GREEN)
            else:
                service_results[key] = empty_service_result(
                    "error",
                    result.get("error", "Unknown error"),
                )
                log(f"  [!] {Colors.YELLOW}{name}{Colors.END}: {result.get('status', 'unknown')}", Colors.YELLOW)

    state["service_results"] = service_results
    return state


# ============================================================================
# Node: Aggregate Results
# ============================================================================

def aggregate_results(state: OrchestratorState) -> OrchestratorState:
    """Merge service JSON into a skill-keyed envelope string."""
    log(f"{Colors.BOLD}[AGGREGATE RESULTS]{Colors.END}", Colors.HEADER)

    results = state.get("service_results") or {}
    envelope: Dict[str, Any] = {
        key: empty_service_result("success") for key in ENVELOPE_KEYS
    }

    if not results:
        if state.get("error"):
            err = empty_service_result("error", state["error"])
            envelope = {key: dict(err) for key in ENVELOPE_KEYS}
        state["final_response"] = json.dumps(envelope)
        log("Aggregated empty envelope", Colors.YELLOW)
        log(f"{Colors.BOLD}[REQUEST COMPLETE]{Colors.END}", Colors.GREEN)
        return state

    for key, payload in results.items():
        if key in ENVELOPE_KEYS and isinstance(payload, dict):
            envelope[key] = payload

    state["final_response"] = json.dumps(envelope)
    log(f"Aggregated {len(results)} service responses into JSON envelope", Colors.GREEN)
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
        user_input: JSON SearchParams object or natural language travel request

    Returns:
        JSON envelope string keyed by flights/hotels/cars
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
