# Stores chunks in Chroma and finds the most relevant ones.
# EphemeralClient keeps data in memory only, so personal
# resume text is not saved in a file on the laptop.

import math

import chromadb

from rag.embeddings import get_embeddings


def build_vector_store(chunks, collection_name: str = "jobfit"):
    # Accepts plain text chunks or chunks with metadata labels.
    client = chromadb.EphemeralClient()
    collection = client.get_or_create_collection(name=collection_name)

    texts = []
    metadatas = []
    for chunk in chunks:
        if isinstance(chunk, dict):
            texts.append(chunk["text"])
            metadatas.append(chunk["metadata"])
        else:
            texts.append(chunk)
            metadatas.append({"section": "Unknown", "source": "resume"})

    embeddings = get_embeddings().embed_documents(texts)
    collection.add(
        ids=[str(i) for i in range(len(texts))],
        documents=texts,
        embeddings=embeddings,
        metadatas=metadatas,
    )
    return collection


def search_chunks(collection, question: str, top_k: int = 3) -> list[str]:
    query_embedding = get_embeddings().embed_query(question)
    result = collection.query(
        query_embeddings=[query_embedding],
        n_results=top_k,
    )
    return result["documents"][0]


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


def search_chunks_mmr(
    collection,
    question: str,
    top_k: int = 5,
    fetch_k: int = 10,
    lambda_mult: float = 0.5,
) -> list[str]:
    # MMR: pick chunks that match the question but do not
    # repeat each other. lambda_mult 0.8 works best here:
    # mostly relevance, a little diversity.
    query_embedding = get_embeddings().embed_query(question)
    result = collection.query(
        query_embeddings=[query_embedding],
        n_results=fetch_k,
        include=["documents", "embeddings", "distances"],
    )

    documents = result["documents"][0]
    embeddings = result["embeddings"][0]

    selected: list[str] = []
    selected_indexes: list[int] = []

    while len(selected) < min(top_k, len(documents)):
        best_index = None
        best_score = None

        for i, embedding in enumerate(embeddings):
            if i in selected_indexes:
                continue

            relevance = _cosine_similarity(query_embedding, embedding)
            redundancy = max(
                (
                    _cosine_similarity(embedding, embeddings[j])
                    for j in selected_indexes
                ),
                default=0.0,
            )
            score = lambda_mult * relevance - (1 - lambda_mult) * redundancy

            if best_score is None or score > best_score:
                best_score = score
                best_index = i

        selected_indexes.append(best_index)
        selected.append(documents[best_index])

    return selected


def search_with_scores(
    collection,
    question: str,
    top_k: int = 1,
) -> list[dict]:
    # Like search_chunks, but also returns a relevance score
    # and the section label of each chunk.
    query_embedding = get_embeddings().embed_query(question)
    result = collection.query(
        query_embeddings=[query_embedding],
        n_results=top_k,
        include=["documents", "embeddings", "distances", "metadatas"],
    )

    documents = result["documents"][0]
    embeddings = result["embeddings"][0]
    metadatas = result["metadatas"][0]

    scored = []
    for document, embedding, metadata in zip(documents, embeddings, metadatas):
        score = _cosine_similarity(query_embedding, embedding)
        scored.append(
            {
                "document": document,
                "score": round(score, 3),
                "section": metadata.get("section", "Unknown"),
                "source": metadata.get("source", "resume"),
            }
        )
    return scored