# Stores chunks in Chroma and finds the most relevant ones.
# EphemeralClient keeps data in memory only, so personal
# resume text is not saved in a file on the laptop.

import chromadb

from rag.embeddings import get_embeddings


def build_vector_store(chunks: list[str], collection_name: str = "jobfit"):
    client = chromadb.EphemeralClient()
    collection = client.get_or_create_collection(name=collection_name)

    embeddings = get_embeddings().embed_documents(chunks)
    collection.add(
        ids=[str(i) for i in range(len(chunks))],
        documents=chunks,
        embeddings=embeddings,
    )
    return collection


def search_chunks(collection, question: str, top_k: int = 3) -> list[str]:
    query_embedding = get_embeddings().embed_query(question)
    result = collection.query(
        query_embeddings=[query_embedding],
        n_results=top_k,
    )
    return result["documents"][0]