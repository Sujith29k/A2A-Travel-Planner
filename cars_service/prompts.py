"""
Prompt Templates for Cars Service

This module contains all prompts used by the CrewAI car rental agent.
"""

CAR_EVALUATION_PROMPT = """Evaluate these rental car options for a traveler.

Search Criteria:
- Location: {location}
- Vehicle Type Preference: {vehicle_type}
- Max Price/Day: ${max_price}

Available Cars:
{cars_json}

For each car, provide:
1. A brief assessment (1-2 sentences) on value and suitability
2. A score from 1-10 (10 being best value for the criteria)
3. Whether you recommend it (true/false)

Consider:
- Price vs. vehicle quality
- Company reputation (Enterprise, Hertz, Budget tend to be reliable)
- Vehicle type appropriateness for common travel needs
- Mileage policy (unlimited is better)
- Insurance options

Return your analysis as a JSON object with this exact structure:
{{
    "cars": [
        {{
            "id": "CAR001",
            "score": 8,
            "assessment": "Excellent value economy option from a major brand",
            "recommended": true
        }}
    ],
    "top_recommendation": "CAR001",
    "reasoning": "CAR001 offers the best balance of price and reliability"
}}

Respond ONLY with the JSON object, no additional text.
"""
