# Asks the LLM a question.
# Gemini first, Groq as backup if Gemini fails.

import os

from dotenv import load_dotenv
from google import genai
from groq import Groq

load_dotenv()

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")


def ask_llm(prompt: str) -> str:
    try:
        client = genai.Client(api_key=os.getenv("GOOGLE_API_KEY"))
        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
        )
        return response.text
    except Exception as error:
        print("Gemini failed, using Groq backup:", error)

    groq_key = os.getenv("GROQ_API_KEY")
    if not groq_key:
        raise RuntimeError("Gemini failed and GROQ_API_KEY is not set in .env")

    client = Groq(api_key=groq_key)
    response = client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[{"role": "user", "content": prompt}],
    )
    return response.choices[0].message.content