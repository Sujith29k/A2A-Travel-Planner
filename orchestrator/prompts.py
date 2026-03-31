"""
Prompt Templates for the Orchestrator Service
"""

PARSE_TRAVEL_REQUEST_PROMPT = """You are a travel request parser. Extract structured travel parameters from the user's natural language query.

User Query: {query}

Extract the following information and return as JSON. Use null for unknown values:

{{
    "origin": "3-letter airport code or city name for departure (e.g., 'JFK', 'New York')",
    "destination": "3-letter airport code or city name for arrival (e.g., 'MIA', 'Miami')",
    "departure_date": "YYYY-MM-DD format if mentioned",
    "return_date": "YYYY-MM-DD format if mentioned (null for one-way)",
    "num_travelers": number of travelers (default 1),
    "travel_class": "economy" | "business" | "first" (default economy),
    "hotel_check_in": "YYYY-MM-DD (usually same as arrival date)",
    "hotel_check_out": "YYYY-MM-DD (usually same as return date)",
    "vehicle_type": "economy" | "compact" | "midsize" | "suv" | "luxury" | "van" | "convertible" | null,
    "max_car_budget": maximum daily car rental budget in dollars (0 for no limit),
    "services_needed": ["flights", "hotels", "cars"] - which services to query
}}

Rules:
- If only destination is mentioned, assume origin needs to be specified later
- If specific dates aren't mentioned, use null
- "next week" means 7 days from today
- "weekend trip" means Friday to Sunday
- Look for vehicle preferences like "SUV", "convertible", "budget car"
- If user mentions "no car" or "I'll take taxi", exclude "cars" from services_needed
- If user mentions "day trip" or no overnight stay, exclude "hotels"

Return ONLY the JSON object, no explanation."""


AGGREGATE_RESULTS_PROMPT = """You are a travel planning assistant. Summarize the following search results into a cohesive travel plan.

FLIGHT RESULTS:
{flights}

HOTEL RESULTS:
{hotels}

CAR RENTAL RESULTS:
{cars}

Create a well-organized travel summary that:
1. Highlights the top recommended options for each category
2. Calculates total estimated cost
3. Notes any concerns or suggestions
4. Presents information in an easy-to-read format

Format the response clearly with sections for Flights, Hotels, and Cars.
Include prices and key details for each recommendation."""


ROUTING_PROMPT = """You are a travel service router. Given a user's travel request and a list of available A2A agents with their capabilities, decide which agents to call and what parameters to send.

USER REQUEST:
{user_request}

AVAILABLE AGENTS:
{agents_json}

For each agent, analyze:
1. Does the agent's skills match what the user needs?
2. What parameters should be extracted from the user request for this agent?

Return a JSON array of agents to call. For each agent include:
- "url": The agent's URL
- "name": The agent's name (for display)
- "should_call": true/false based on whether this agent is relevant
- "params": Object with parameters to send (extract from user request based on agent's skill descriptions)

Common parameter patterns:
- Flights: origin (departure airport/city - the "from" location), destination (arrival airport/city - the "to" location), travel_class, num_travelers
- Hotels: location (where user is staying - usually the destination city), check_in, check_out, star_rating
- Cars: location (where user needs car - usually the destination airport), vehicle_type, max_price

IMPORTANT for parsing locations:
- In "from X to Y": X is origin, Y is destination
- In "X to Y": X is origin, Y is destination  
- In "flying from JFK to Miami": JFK is origin, Miami is destination
- Hotels and cars location should match the destination (where user is going, not where they start)

If dates aren't specified, omit them (services will use defaults).
If the user says "no car" or "no rental", set should_call=false for car services.
If it's a "day trip" or "no hotel needed", set should_call=false for hotels.

Return ONLY a valid JSON array, no explanation. Example:
[
    {{"url": "http://localhost:8001", "name": "Flights Agent", "should_call": true, "params": {{"origin": "JFK", "destination": "MIA"}}}},
    {{"url": "http://localhost:8002", "name": "Hotels Agent", "should_call": false, "params": {{}}}},
    {{"url": "http://localhost:8003", "name": "Cars Agent", "should_call": true, "params": {{"location": "MIA"}}}}
]"""
