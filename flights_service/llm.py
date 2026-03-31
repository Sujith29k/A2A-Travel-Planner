"""
OpenAI LLM Client Wrapper for Flights Service
"""
from openai import OpenAI
from dotenv import load_dotenv
import os

load_dotenv()

# Initialize OpenAI client
client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")


def chat(prompt: str, system: str = None) -> str:
    """
    Send a chat completion request to OpenAI.
    
    Args:
        prompt: The user message/prompt
        system: Optional system message for context
        
    Returns:
        The assistant's response text
    """
    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})
    
    response = client.chat.completions.create(
        model=model,
        messages=messages,
        temperature=0.7
    )
    return response.choices[0].message.content


def chat_json(prompt: str, system: str = None) -> str:
    """
    Send a chat completion request expecting JSON response.
    
    Args:
        prompt: The user message/prompt
        system: Optional system message for context
        
    Returns:
        The assistant's response text (should be valid JSON)
    """
    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})
    
    response = client.chat.completions.create(
        model=model,
        messages=messages,
        temperature=0.3,  # Lower temperature for more consistent JSON
        response_format={"type": "json_object"}
    )
    return response.choices[0].message.content
