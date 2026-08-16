"""
Hotels Agent - LangGraph Workflow

This module implements the hotel search workflow using LangGraph.
Workflow: parse_request -> search_hotels -> evaluate_with_llm -> format_response
"""
import json
from pathlib import Path
from typing import TypedDict, List, Dict, Any, Optional
from langgraph.graph import StateGraph, END

from llm import chat_json
from prompts import HOTEL_EVALUATION_PROMPT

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
        print(f"{color}[Hotels]{Colors.END} {msg}")
    except UnicodeEncodeError:
        safe_msg = msg.encode('ascii', 'replace').decode('ascii')
        print(f"{color}[Hotels]{Colors.END} {safe_msg}")


class AgentState(TypedDict, total=False):
    """State that flows through the LangGraph workflow."""
    user_input: str
    parsed_request: Optional[Dict[str, Any]]
    raw_hotels: List[Dict[str, Any]]
    assessed_hotels: List[Dict[str, Any]]
    top_recommendation: Any
    reasoning: str
    response: Optional[Dict[str, Any]]


def load_hotels() -> List[Dict[str, Any]]:
    """Load hotel data from JSON file."""
    hotels_file = Path(__file__).parent / "hotels.json"
    with open(hotels_file, "r") as f:
        return json.load(f)


def _parse_nl_hotel_query(text: str, parsed: Dict[str, Any]) -> Dict[str, Any]:
    """Fill missing hotel params from a natural-language snippet."""
    user_input = (text or "").lower()
    airport_to_city = {
        "sfo": "San Francisco", "jfk": "New York", "lga": "New York", "ewr": "New York",
        "lax": "Los Angeles", "ord": "Chicago", "mia": "Miami", "bos": "Boston",
        "sea": "Seattle", "den": "Denver", "blr": "Bangalore", "del": "Delhi",
        "bom": "Mumbai", "cdg": "Paris", "lhr": "London", "nrt": "Tokyo", "hnd": "Tokyo"
    }

    if not parsed.get("location"):
        for code, city_name in airport_to_city.items():
            if code in user_input:
                parsed["location"] = city_name
                break

    if not parsed.get("location"):
        cities = ["new york", "nyc", "manhattan", "los angeles", "la", "chicago",
                  "miami", "san francisco", "sf", "boston", "seattle", "denver",
                  "paris", "london", "tokyo", "bangalore", "mumbai", "delhi"]
        for city in cities:
            if city in user_input:
                parsed["location"] = city.upper() if len(city) <= 3 else city.title()
                break

    if not parsed.get("star_rating"):
        for stars in ["5 star", "5-star", "4 star", "4-star", "3 star", "3-star"]:
            if stars in user_input:
                parsed["star_rating"] = int(stars[0])
                break

    if "luxury" in user_input:
        parsed["star_rating"] = parsed.get("star_rating") or 5
    if "budget" in user_input and not parsed.get("max_price"):
        parsed["max_price"] = 150
    amenities = parsed.get("amenities") or []
    if "pool" in user_input and "pool" not in amenities:
        amenities.append("pool")
    if ("gym" in user_input or "fitness" in user_input) and "gym" not in amenities:
        amenities.append("gym")
    if "spa" in user_input and "spa" not in amenities:
        amenities.append("spa")
    parsed["amenities"] = amenities
    return parsed


def parse_request(state: AgentState) -> AgentState:
    """Parse the user's search request to extract parameters."""
    log(f"{Colors.BOLD}Parsing request...{Colors.END}", Colors.CYAN)

    parsed = {
        "location": None,
        "star_rating": None,
        "max_price": None,
        "amenities": [],
        "check_in": None,
        "check_out": None,
    }

    airport_to_city = {
        "sfo": "San Francisco", "jfk": "New York", "lga": "New York", "ewr": "New York",
        "lax": "Los Angeles", "ord": "Chicago", "mia": "Miami", "bos": "Boston",
        "sea": "Seattle", "den": "Denver", "blr": "Bangalore", "del": "Delhi",
        "bom": "Mumbai", "cdg": "Paris", "lhr": "London", "nrt": "Tokyo", "hnd": "Tokyo"
    }

    data = None
    try:
        loaded = json.loads(state["user_input"])
        if isinstance(loaded, dict):
            data = loaded
    except (json.JSONDecodeError, TypeError):
        data = None

    if data is not None:
        parsed["location"] = data.get("location")
        parsed["star_rating"] = data.get("star_rating")
        parsed["max_price"] = data.get("max_price")
        parsed["amenities"] = data.get("amenities") or []
        parsed["check_in"] = data.get("check_in")
        parsed["check_out"] = data.get("check_out")

        if parsed["location"]:
            location_lower = str(parsed["location"]).lower()
            if location_lower in airport_to_city:
                parsed["location"] = airport_to_city[location_lower]

        if not parsed["location"] and data.get("query"):
            parsed = _parse_nl_hotel_query(str(data["query"]), parsed)
    else:
        parsed = _parse_nl_hotel_query(state["user_input"], parsed)

    state["parsed_request"] = parsed
    log(f"  Location: {parsed.get('location') or 'Any'}, Stars: {parsed.get('star_rating') or 'Any'}", Colors.CYAN)
    log(f"  Max price: ${parsed.get('max_price') or 'No limit'}, Amenities: {parsed.get('amenities') or 'Any'}", Colors.CYAN)
    return state


def search_hotels(state: AgentState) -> AgentState:
    """Search for hotels matching the parsed criteria."""
    log(f"{Colors.BOLD}Searching hotels database...{Colors.END}", Colors.CYAN)
    hotels = load_hotels()
    parsed = state["parsed_request"]
    
    matching_hotels = []
    
    for hotel in hotels:
        # Filter by location if specified
        if parsed.get("location"):
            location_lower = parsed["location"].lower()
            hotel_location = hotel.get("location", "").lower()
            hotel_city = hotel.get("city", "").lower()
            if location_lower not in hotel_location and location_lower not in hotel_city:
                continue
        
        # Filter by star rating if specified
        if parsed.get("star_rating"):
            if hotel.get("star_rating", 0) < parsed["star_rating"]:
                continue
        
        # Filter by max price if specified
        if parsed.get("max_price"):
            if hotel.get("price_per_night", 0) > parsed["max_price"]:
                continue
        
        # Check for required amenities
        if parsed.get("amenities"):
            hotel_amenities = [a.lower() for a in hotel.get("amenities", [])]
            if not all(a.lower() in hotel_amenities for a in parsed["amenities"]):
                continue
        
        matching_hotels.append(hotel)
    
    state["raw_hotels"] = matching_hotels
    log(f"  Found {Colors.BOLD}{len(matching_hotels)}{Colors.END} matching hotels", Colors.GREEN if matching_hotels else Colors.YELLOW)
    return state


def evaluate_with_llm(state: AgentState) -> AgentState:
    """Use LLM to evaluate and score the hotels."""
    log(f"{Colors.BOLD}Evaluating with LLM...{Colors.END}", Colors.YELLOW)
    hotels = state["raw_hotels"]
    
    if not hotels:
        state["assessed_hotels"] = []
        log(f"  No hotels to evaluate", Colors.YELLOW)
        return state
    
    # Prepare hotel data for LLM
    hotels_for_llm = []
    for hotel in hotels:
        hotels_for_llm.append({
            "id": hotel.get("id"),
            "name": hotel.get("name"),
            "location": hotel.get("location"),
            "city": hotel.get("city"),
            "star_rating": hotel.get("star_rating"),
            "price_per_night": hotel.get("price_per_night"),
            "amenities": hotel.get("amenities", []),
            "rating": hotel.get("rating"),
            "review_count": hotel.get("review_count"),
        })
    
    prompt = HOTEL_EVALUATION_PROMPT.format(
        hotels_json=json.dumps(hotels_for_llm, indent=2),
        user_request=state["user_input"]
    )
    
    try:
        result = chat_json(prompt)
        
        # Merge LLM assessments with original hotel data
        assessments = {h["id"]: h for h in result.get("hotels", [])}
        
        assessed_hotels = []
        for hotel in hotels:
            hotel_id = hotel.get("id")
            if hotel_id in assessments:
                hotel_copy = hotel.copy()
                hotel_copy["assessment"] = assessments[hotel_id].get("assessment", "")
                hotel_copy["trade_offs"] = assessments[hotel_id].get("trade_offs", "")
                hotel_copy["score"] = assessments[hotel_id].get("score", 5)
                hotel_copy["recommended"] = assessments[hotel_id].get("recommended", False)
                assessed_hotels.append(hotel_copy)
        
        # Sort by score descending
        assessed_hotels.sort(key=lambda x: x.get("score", 0), reverse=True)
        
        state["assessed_hotels"] = assessed_hotels
        state["top_recommendation"] = result.get("top_recommendation")
        state["reasoning"] = result.get("reasoning", "")
        log(f"  LLM evaluation complete - {len(assessed_hotels)} hotels scored", Colors.GREEN)
        
    except Exception as e:
        log(f"  LLM evaluation failed: {e}", Colors.RED)
        # Fallback: return hotels without LLM assessment
        for hotel in hotels:
            hotel["assessment"] = "Unable to assess"
            hotel["score"] = 5
            hotel["recommended"] = False
        state["assessed_hotels"] = hotels
    
    return state


def format_response(state: AgentState) -> AgentState:
    """Build a flights-style result dict (status, results, top_recommendation, reasoning)."""
    hotels = state.get("assessed_hotels") or []

    if not hotels:
        state["response"] = {
            "status": "success",
            "results": [],
            "top_recommendation": None,
            "reasoning": "No hotels found matching your criteria",
        }
        return state

    state["response"] = {
        "status": "success",
        "results": [
            {
                "id": h.get("id"),
                "name": h.get("name"),
                "location": h.get("location"),
                "city": h.get("city"),
                "star_rating": h.get("star_rating"),
                "price_per_night": h.get("price_per_night"),
                "amenities": h.get("amenities", []),
                "rating": h.get("rating"),
                "review_count": h.get("review_count"),
                "assessment": h.get("assessment"),
                "trade_offs": h.get("trade_offs"),
                "score": h.get("score"),
                "recommended": h.get("recommended"),
            }
            for h in hotels
        ],
        "top_recommendation": state.get("top_recommendation"),
        "reasoning": state.get("reasoning", ""),
    }
    return state


def create_graph() -> StateGraph:
    """Create the LangGraph workflow."""
    graph = StateGraph(AgentState)
    
    # Add nodes
    graph.add_node("parse_request", parse_request)
    graph.add_node("search_hotels", search_hotels)
    graph.add_node("evaluate_with_llm", evaluate_with_llm)
    graph.add_node("format_response", format_response)
    
    # Add edges (linear flow)
    graph.set_entry_point("parse_request")
    graph.add_edge("parse_request", "search_hotels")
    graph.add_edge("search_hotels", "evaluate_with_llm")
    graph.add_edge("evaluate_with_llm", "format_response")
    graph.add_edge("format_response", END)
    
    return graph.compile()


# Compile the graph once at module load
workflow = create_graph()


def process_hotel_request(request: dict) -> dict:
    """
    Process a hotel search request through the LangGraph workflow.

    Args:
        request: Dictionary with search parameters (location, star_rating, query, ...)

    Returns:
        Dictionary with status, results, top_recommendation, and reasoning
    """
    log(f"{Colors.HEADER}{Colors.BOLD}[HOTELS] INCOMING REQUEST{Colors.END}", Colors.HEADER)
    log(f"Request: {request}", Colors.CYAN)

    initial_state: AgentState = {
        "user_input": json.dumps(request),
        "parsed_request": None,
        "raw_hotels": [],
        "assessed_hotels": [],
        "top_recommendation": None,
        "reasoning": "",
        "response": None,
    }

    result = workflow.invoke(initial_state)
    log(f"{Colors.BOLD}[OK] Request complete{Colors.END}", Colors.GREEN)
    return result.get("response") or {
        "status": "error",
        "error": "Hotel search produced no response",
        "results": [],
    }
