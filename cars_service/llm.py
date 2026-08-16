"""
LLM Integration Module for Cars Service

This module provides the LLM configuration for CrewAI.
Current CrewAI requires a model string or crewai.LLM (not LangChain ChatOpenAI).
"""
import os
from dotenv import load_dotenv
from crewai import LLM

load_dotenv()


def get_llm() -> LLM:
    """
    Get a CrewAI-compatible LLM.

    Honors OPENAI_MODEL from the environment (e.g. gpt-5.4-mini).
    """
    model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    return LLM(
        model=model,
        api_key=os.getenv("OPENAI_API_KEY"),
    )
