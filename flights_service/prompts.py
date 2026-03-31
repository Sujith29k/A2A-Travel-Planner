"""
LLM Prompt Templates for Flights Service
"""

SYSTEM_PROMPT = """You are a flight specialist agent. Your role is to analyze flight options and provide helpful recommendations to travelers. You evaluate flights based on price, convenience, travel time, and number of stops."""

EVALUATE_FLIGHTS_PROMPT = """
Analyze these flight options for a traveler.

Search Criteria:
- Origin: {origin}
- Destination: {destination}
- Travel Class Preference: {travel_class}
- Number of Travelers: {num_travelers}

Available Flights:
{flights}

For each flight, provide:
1. A brief assessment (1-2 sentences)
2. Key trade-offs (price vs convenience vs time)
3. Suitability score (1-10)

Return your analysis as JSON with this format:
{{
    "evaluated_flights": [
        {{
            "id": "flight_id",
            "assessment": "Brief assessment here",
            "trade_offs": "Key trade-offs here",
            "score": 8,
            "recommended": true
        }}
    ],
    "top_recommendation": "FL001",
    "reasoning": "Overall reasoning for the recommendation"
}}
"""

NO_FLIGHTS_PROMPT = """
No flights were found matching the criteria:
- Origin: {origin}
- Destination: {destination}

Provide a helpful response as JSON:
{{
    "evaluated_flights": [],
    "top_recommendation": null,
    "reasoning": "Explanation of why no flights were found and suggestions"
}}
"""
