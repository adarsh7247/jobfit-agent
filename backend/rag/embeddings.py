# Creates embeddings: turns text chunks into numbers
# so similar meaning chunks can be found later.

import os

from dotenv import load_dotenv
from langchain_google_genai import GoogleGenerativeAIEmbeddings

load_dotenv()


def get_embeddings():
    model = os.getenv("EMBEDDING_MODEL")
    if model:
        return GoogleGenerativeAIEmbeddings(model=model)
    # No model name set: use the library default embedding model.
    return GoogleGenerativeAIEmbeddings()