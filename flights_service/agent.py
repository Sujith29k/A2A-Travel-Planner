"""
LangGraph Agent Logic for Flights Service

Implements a simple graph workflow:
[parse_request] -> [search_flights] -> [evaluate_with_llm] -> [format_response]
"""
import json
from pathlib import Path
from typing import TypedDict, Optional, List, Any
from langgraph.graph import StateGraph, END

from llm import chat_json
from prompts import SYSTEM_PROMPT, EVALUATE_FLIGHTS_PROMPT, NO_FLIGHTS_PROMPT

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
        print(f"{color}[Flights]{Colors.END} {msg}")
    except UnicodeEncodeError:
        safe_msg = msg.encode('ascii', 'replace').decode('ascii')
        print(f"{color}[Flights]{Colors.END} {safe_msg}")


# City names (and aliases) → mock-inventory IATA codes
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
        return None
    raw = str(value).strip()
    if not raw:
        return None
    mapped = CITY_TO_IATA.get(raw.lower())
    if mapped:
        return mapped
    return raw.upper()


# Load mock flight data
def load_flights() -> List[dict]:
    # Use Path to get the correct path relative to this file
    data_path = Path(__file__).parent / "flights.json"
    with open(data_path, "r") as f:
        return json.load(f)


FLIGHTS_DATA = load_flights()


# State definition for the graph
class FlightSearchState(TypedDict):
    # Input
    raw_request: dict
    # Parsed
    origin: Optional[str]
    destination: Optional[str]
    travel_class: Optional[str]
    num_travelers: int
    # Search results
    matching_flights: List[dict]
    # LLM evaluation
    evaluation: Optional[dict]
    # Output
    response: Optional[dict]
    error: Optional[str]


def parse_request(state: FlightSearchState) -> FlightSearchState:
    """Parse the incoming A2A request to extract search parameters."""
    log(f"{Colors.BOLD}Parsing request...{Colors.END}", Colors.CYAN)
    try:
        request = state["raw_request"]
        
        # Extract search parameters from the request (city names → IATA)
        state["origin"] = to_iata(request.get("origin") or "")
        state["destination"] = to_iata(request.get("destination") or "")
        state["travel_class"] = request.get("travel_class", "economy")
        state["num_travelers"] = request.get("num_travelers", 1)
        
        log(f"  Origin: {state['origin'] or 'Any'}, Destination: {state['destination'] or 'Any'}", Colors.CYAN)
        log(f"  Class: {state['travel_class']}, Travelers: {state['num_travelers']}", Colors.CYAN)
        
        return state
    except Exception as e:
        state["error"] = f"Failed to parse request: {str(e)}"
        log(f"Parse error: {e}", Colors.RED)
        return state


def search_flights(state: FlightSearchState) -> FlightSearchState:
    """Search mock flight data based on criteria."""
    log(f"{Colors.BOLD}Searching flights database...{Colors.END}", Colors.CYAN)
    if state.get("error"):
        return state
    
    origin = state.get("origin")
    destination = state.get("destination")
    travel_class = state.get("travel_class", "economy")
    
    # Filter flights based on criteria
    matching = []
    for flight in FLIGHTS_DATA:
        # Match origin if specified
        if origin and flight["origin"] != origin:
            continue
        # Match destination if specified
        if destination and flight["destination"] != destination:
            continue
        # Match travel class if not "any"
        if travel_class and travel_class != "any":
            if flight["travel_class"] != travel_class:
                continue
        matching.append(flight)
    
    state["matching_flights"] = matching
    log(f"  Found {Colors.BOLD}{len(matching)}{Colors.END} matching flights", Colors.GREEN if matching else Colors.YELLOW)
    return state


def evaluate_with_llm(state: FlightSearchState) -> FlightSearchState:
    """Use LLM to evaluate and rank the flight options."""
    log(f"{Colors.BOLD}Evaluating with LLM...{Colors.END}", Colors.YELLOW)
    if state.get("error"):
        return state
    
    matching = state.get("matching_flights", [])
    
    if not matching:
        # No flights found - generate helpful response
        prompt = NO_FLIGHTS_PROMPT.format(
            origin=state.get("origin", "Not specified"),
            destination=state.get("destination", "Not specified")
        )
    else:
        # Evaluate found flights
        flights_str = json.dumps(matching, indent=2)
        prompt = EVALUATE_FLIGHTS_PROMPT.format(
            origin=state.get("origin", "Not specified"),
            destination=state.get("destination", "Not specified"),
            travel_class=state.get("travel_class", "any"),
            num_travelers=state.get("num_travelers", 1),
            flights=flights_str
        )
    
    try:
        llm_response = chat_json(prompt, SYSTEM_PROMPT)
        state["evaluation"] = json.loads(llm_response)
        log(f"  LLM evaluation complete", Colors.GREEN)
    except Exception as e:
        # If LLM fails, provide basic response without evaluation
        state["evaluation"] = {
            "evaluated_flights": [],
            "top_recommendation": None,
            "reasoning": f"Could not evaluate flights: {str(e)}"
        }
        log(f"  LLM evaluation failed: {e}", Colors.RED)
    
    return state


def format_response(state: FlightSearchState) -> FlightSearchState:
    """Format the final response for A2A."""
    log(f"{Colors.BOLD}Formatting response...{Colors.END}", Colors.CYAN)
    if state.get("error"):
        state["response"] = {
            "status": "error",
            "error": state["error"],
            "results": [],
            "reasoning": None
        }
        return state
    
    evaluation = state.get("evaluation", {})
    matching = state.get("matching_flights", [])
    
    # Merge evaluation data with flight data
    evaluated_flights = evaluation.get("evaluated_flights", [])
    eval_map = {ef["id"]: ef for ef in evaluated_flights}
    
    results = []
    for flight in matching:
        flight_eval = eval_map.get(flight["id"], {})
        results.append({
            **flight,
            "assessment": flight_eval.get("assessment", ""),
            "trade_offs": flight_eval.get("trade_offs", ""),
            "score": flight_eval.get("score", 5),
            "recommended": flight_eval.get("recommended", False)
        })
    
    # Sort by score (highest first)
    results.sort(key=lambda x: x.get("score", 0), reverse=True)
    
    state["response"] = {
        "status": "success",
        "results": results,
        "top_recommendation": evaluation.get("top_recommendation"),
        "reasoning": evaluation.get("reasoning", "")
    }
    
    log(f"  Returning {len(results)} flights", Colors.GREEN)
    log(f"{Colors.BOLD}[OK] Request complete{Colors.END}", Colors.GREEN)
    return state


def create_flight_agent_graph():
    """Create the LangGraph workflow for flight search."""
    workflow = StateGraph(FlightSearchState)
    
    # Add nodes
    workflow.add_node("parse_request", parse_request)
    workflow.add_node("search_flights", search_flights)
    workflow.add_node("evaluate_with_llm", evaluate_with_llm)
    workflow.add_node("format_response", format_response)
    
    # Define edges
    workflow.set_entry_point("parse_request")
    workflow.add_edge("parse_request", "search_flights")
    workflow.add_edge("search_flights", "evaluate_with_llm")
    workflow.add_edge("evaluate_with_llm", "format_response")
    workflow.add_edge("format_response", END)
    
    return workflow.compile()


# Create the compiled graph
flight_agent = create_flight_agent_graph()


def process_flight_request(request: dict) -> dict:
    """
    Process a flight search request through the LangGraph agent.
    
    Args:
        request: Dictionary with search parameters (origin, destination, etc.)
        
    Returns:
        Dictionary with search results and LLM reasoning
    """
    log(f"{Colors.HEADER}{Colors.BOLD}[FLIGHTS] INCOMING REQUEST{Colors.END}", Colors.HEADER)
    log(f"Request: {request}", Colors.CYAN)
    
    initial_state: FlightSearchState = {
        "raw_request": request,
        "origin": None,
        "destination": None,
        "travel_class": None,
        "num_travelers": 1,
        "matching_flights": [],
        "evaluation": None,
        "response": None,
        "error": None
    }
    
    result = flight_agent.invoke(initial_state)
    return result["response"]
