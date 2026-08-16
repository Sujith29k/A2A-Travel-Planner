"""
LLM Integration Module

This module provides a wrapper for OpenAI API calls.
"""
import os
import json
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()

client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

DEFAULT_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")


def chat(prompt: str, model: str = DEFAULT_MODEL) -> str:
    """
    Send a chat completion request to OpenAI.
    
    Args:
        prompt: The user prompt
        model: The model to use
        
    Returns:
        The assistant's response text
    """
    response = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": "You are a helpful travel assistant specializing in hotel recommendations."},
            {"role": "user", "content": prompt}
        ],
        temperature=0.7,
    )
    return response.choices[0].message.content


def chat_json(prompt: str, model: str = DEFAULT_MODEL) -> dict:
    """
    Send a chat completion request expecting JSON response.
    
    Args:
        prompt: The user prompt
        model: The model to use
        
    Returns:
        Parsed JSON response as a dictionary
    """
    response = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": "You are a helpful travel assistant specializing in hotel recommendations. Always respond with valid JSON."},
            {"role": "user", "content": prompt}
        ],
        temperature=0.7,
        response_format={"type": "json_object"},
    )
    return json.loads(response.choices[0].message.content)
