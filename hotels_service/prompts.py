"""
Prompt Templates for Hotels Service

This module contains all LLM prompts used by the hotels agent.
"""

HOTEL_EVALUATION_PROMPT = """You are a travel expert evaluating hotel options.

Given the following hotels and user request, assess each hotel and provide recommendations.

Hotels:
{hotels_json}

User Request: {user_request}

For each hotel, provide:
1. A brief assessment (1-2 sentences) explaining why it might be good/bad for this traveler
2. Trade-offs to consider
3. A score from 1-10 (10 being best match for the user's needs)
4. Whether you recommend it (true/false)

Also identify the single best recommendation and explain your reasoning.

Respond in JSON format:
{{
  "hotels": [
    {{
      "id": "hotel_id",
      "assessment": "Brief assessment of this hotel for the user",
      "trade_offs": "Key trade-offs to consider",
      "score": 8,
      "recommended": true
    }}
  ],
  "top_recommendation": "hotel_id of best option",
  "reasoning": "Why this is the best choice for this traveler"
}}

Consider factors like:
- Price vs. value
- Location and convenience
- Amenities matching user needs
- Star rating and guest reviews
- Overall experience quality
"""
