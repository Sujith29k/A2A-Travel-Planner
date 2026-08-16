"""
CrewAI Agent for Cars Service

This module implements a car rental search using CrewAI framework.
Demonstrates cross-framework interoperability with the LangGraph-based services.
"""
import json
from pathlib import Path
from typing import List, Dict, Any, Optional
from crewai import Agent, Task, Crew, Process
from crewai.tools import tool

from llm import get_llm
from prompts import CAR_EVALUATION_PROMPT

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
        print(f"{color}[Cars]{Colors.END} {msg}")
    except UnicodeEncodeError:
        safe_msg = msg.encode('ascii', 'replace').decode('ascii')
        print(f"{color}[Cars]{Colors.END} {safe_msg}")


def load_cars() -> List[Dict[str, Any]]:
    """Load car rental data from JSON file."""
    cars_file = Path(__file__).parent / "cars.json"
    with open(cars_file, "r") as f:
        return json.load(f)


def _search_cars_impl(location: str = "", vehicle_type: str = "", max_price: float = 0) -> str:
    """
    Search the car rental database for available vehicles.
    
    Args:
        location: City or airport code to search (e.g., "Los Angeles", "LAX")
        vehicle_type: Type of vehicle (economy, compact, midsize, suv, luxury, van)
        max_price: Maximum price per day (0 for no limit)
    
    Returns:
        JSON string of matching cars
    """
    cars = load_cars()
    matching = []
    
    for car in cars:
        # Filter by location
        if location:
            location_lower = location.lower()
            car_location = car.get("location", "").lower()
            car_city = car.get("city", "").lower()
            car_airport = car.get("airport_code", "").lower()
            if not any(location_lower in loc for loc in [car_location, car_city, car_airport]):
                continue
        
        # Filter by vehicle type
        if vehicle_type:
            if car.get("vehicle_type", "").lower() != vehicle_type.lower():
                continue
        
        # Filter by max price
        if max_price > 0:
            if car.get("price_per_day", 0) > max_price:
                continue
        
        matching.append(car)
    
    return json.dumps(matching, indent=2)


@tool
def search_cars_database(location: str = "", vehicle_type: str = "", max_price: float = 0) -> str:
    """
    Search the car rental database for available vehicles.
    
    Args:
        location: City or airport code to search (e.g., "Los Angeles", "LAX")
        vehicle_type: Type of vehicle (economy, compact, midsize, suv, luxury, van)
        max_price: Maximum price per day (0 for no limit)
    
    Returns:
        JSON string of matching cars
    """
    return _search_cars_impl(location, vehicle_type, max_price)


def create_car_search_crew() -> Crew:
    """Create the CrewAI crew for car rental search."""
    llm = get_llm()
    
    # Define the car search agent
    car_analyst = Agent(
        role="Car Rental Analyst",
        goal="Find and evaluate the best rental car options for travelers",
        backstory="""You are an expert travel advisor specializing in car rentals.
        You understand the trade-offs between different vehicle types, rental companies,
        and pricing. You provide thoughtful recommendations based on the traveler's needs.""",
        verbose=False,
        allow_delegation=False,
        tools=[search_cars_database],
        llm=llm,
    )
    
    return car_analyst


def process_car_request(request: dict) -> dict:
    """
    Process a car rental search request using CrewAI.
    
    Args:
        request: Dictionary with search parameters (location, vehicle_type, max_price, query)
        
    Returns:
        Dictionary with search results and reasoning
    """
    log(f"{Colors.HEADER}{Colors.BOLD}[CARS] INCOMING REQUEST{Colors.END}", Colors.HEADER)
    log(f"Request: {request}", Colors.CYAN)
    
    # Extract search parameters
    location = request.get("location", request.get("city", ""))
    vehicle_type = request.get("vehicle_type", request.get("type", ""))
    max_price = request.get("max_price", request.get("budget", 0))
    query = request.get("query", "")
    
    # If we have a natural language query, try to extract parameters
    if query and not location:
        query_lower = query.lower()
        # Extract location from common cities/airports
        locations = ["los angeles", "lax", "new york", "jfk", "miami", "mia", 
                     "chicago", "ord", "san francisco", "sfo", "denver", "den"]
        for loc in locations:
            if loc in query_lower:
                location = loc.upper() if len(loc) <= 3 else loc.title()
                break
        
        # Extract vehicle type
        types = ["suv", "economy", "compact", "midsize", "luxury", "van", "convertible"]
        for vtype in types:
            if vtype in query_lower:
                vehicle_type = vtype
                break
        
        # Extract budget hints
        if "budget" in query_lower or "cheap" in query_lower:
            max_price = 50
    
    # Search for cars (use implementation directly, not the @tool wrapper)
    log(f"{Colors.BOLD}Searching cars database...{Colors.END}", Colors.CYAN)
    log(f"  Location: {location or 'Any'}, Type: {vehicle_type or 'Any'}, Max: ${max_price or 'No limit'}", Colors.CYAN)
    cars_json = _search_cars_impl(
        location=location,
        vehicle_type=vehicle_type,
        max_price=max_price
    )
    cars = json.loads(cars_json)
    log(f"  Found {Colors.BOLD}{len(cars)}{Colors.END} matching cars", Colors.GREEN if cars else Colors.YELLOW)
    
    if not cars:
        log(f"  No cars found - returning early", Colors.YELLOW)
        return {
            "status": "no_results",
            "results": [],
            "reasoning": f"No cars found for location='{location}', type='{vehicle_type}', max_price={max_price}"
        }
    
    # Use CrewAI to evaluate the cars
    log(f"{Colors.BOLD}Running CrewAI evaluation...{Colors.END}", Colors.YELLOW)
    try:
        llm = get_llm()
        car_analyst = Agent(
            role="Car Rental Analyst",
            goal="Evaluate rental car options and provide recommendations",
            backstory="""You are an expert travel advisor. Evaluate each car option 
        considering price, vehicle type, company reputation, and traveler needs.
        Provide scores (1-10) and clear recommendations.""",
            verbose=False,
            allow_delegation=False,
            llm=llm,
        )

        evaluation_task = Task(
            description=CAR_EVALUATION_PROMPT.format(
                cars_json=json.dumps(cars, indent=2),
                location=location or "Any",
                vehicle_type=vehicle_type or "Any",
                max_price=max_price or "No limit"
            ),
            expected_output="""A JSON object with the structure:
        {
            "cars": [{"id": "...", "score": 8, "assessment": "...", "recommended": true}],
            "top_recommendation": "car_id",
            "reasoning": "Overall explanation"
        }""",
            agent=car_analyst,
        )

        crew = Crew(
            agents=[car_analyst],
            tasks=[evaluation_task],
            process=Process.sequential,
            verbose=False,
        )

        result = crew.kickoff()
        
        # Parse the result
        result_text = str(result)
        
        # Try to extract JSON from the result
        try:
            # Find JSON in the response
            start_idx = result_text.find('{')
            end_idx = result_text.rfind('}') + 1
            if start_idx >= 0 and end_idx > start_idx:
                evaluation = json.loads(result_text[start_idx:end_idx])
            else:
                evaluation = {"cars": [], "reasoning": result_text}
        except json.JSONDecodeError:
            evaluation = {"cars": [], "reasoning": result_text}
        
        # Merge evaluation with car data
        eval_map = {c.get("id"): c for c in evaluation.get("cars", [])}
        
        results = []
        for car in cars:
            car_eval = eval_map.get(car.get("id"), {})
            results.append({
                **car,
                "assessment": car_eval.get("assessment", ""),
                "score": car_eval.get("score", 5),
                "recommended": car_eval.get("recommended", False),
            })
        
        # Sort by score
        results.sort(key=lambda x: x.get("score", 0), reverse=True)
        
        log(f"  CrewAI evaluation complete - {len(results)} cars scored", Colors.GREEN)
        log(f"{Colors.BOLD}[OK] Request complete{Colors.END}", Colors.GREEN)
        
        return {
            "status": "success",
            "results": results,
            "top_recommendation": evaluation.get("top_recommendation"),
            "reasoning": evaluation.get("reasoning", ""),
        }
        
    except Exception as e:
        log(f"  CrewAI evaluation failed: {e}", Colors.RED)
        # Fallback: return cars without CrewAI evaluation
        for car in cars:
            car["assessment"] = "Unable to evaluate"
            car["score"] = 5
            car["recommended"] = False
        
        return {
            "status": "success",
            "results": cars,
            "reasoning": f"CrewAI evaluation failed: {str(e)}. Showing unranked results.",
        }
