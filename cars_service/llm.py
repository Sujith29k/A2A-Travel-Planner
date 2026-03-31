"""
LLM Integration Module for Cars Service

This module provides the LLM configuration for CrewAI.
"""
import os
from dotenv import load_dotenv
from langchain_openai import ChatOpenAI

load_dotenv()


def get_llm() -> ChatOpenAI:
    """
    Get the configured LLM instance for CrewAI.
    
    CrewAI uses LangChain's ChatOpenAI under the hood.
    
    Returns:
        ChatOpenAI instance configured with API key and model
    """
    return ChatOpenAI(
        api_key=os.getenv("OPENAI_API_KEY"),
        model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        temperature=0.7,
    )
