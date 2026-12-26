# Agent steps. Each node does one job and updates the state.

from agent.state import JobFitState
from rag.chunker import split_with_metadata
from rag.evidence import find_skill_evidence
from rag.vector_store import build_vector_store, search_chunks_mmr
from services.llm import ask_llm
from services.pdf_reader import extract_text_from_pdf
from services.skill_matcher import find_skills, match_skills


def resume_reader_node(state: JobFitState) -> dict:
    text = extract_text_from_pdf(state["resume_bytes"])
    return {"resume_text": text}


def jd_reader_node(state: JobFitState) -> dict:
    skills = find_skills(state["jd_text"])
    return {"jd_skills": skills}


def matcher_node(state: JobFitState) -> dict:
    result = match_skills(state["resume_text"], state["jd_text"])
    return {
        "matched_skills": result["matched_skills"],
        "missing_skills": result["missing_skills"],
        "score_percent": result["score_percent"],
    }


def rag_retriever_node(state: JobFitState) -> dict:
    # Store resume chunks with section labels in Chroma,
    # retrieve the most relevant ones with MMR,
    # and find proof for each JD skill.
    chunks = split_with_metadata(state["resume_text"], source="resume")
    collection = build_vector_store(chunks)
    retrieved = search_chunks_mmr(
        collection,
        state["jd_text"],
        top_k=5,
        lambda_mult=0.8,
    )
    evidence = find_skill_evidence(collection, state["jd_skills"])
    return {"retrieved_chunks": retrieved, "skill_evidence": evidence}


def improver_node(state: JobFitState) -> dict:
    resume_parts = "\n---\n".join(state["retrieved_chunks"])
    prompt = f"""
You are a resume coach. Give exactly 5 bullet points to improve this resume
for the job description below.

Rules:
- Do not invent skills or experience the candidate does not have.
- For missing skills, suggest learning or a small project, not fake claims.
- Never suggest adding missing skills to the resume or summary.
- Use simple, clear English.

Job description:
{state["jd_text"]}

Matched skills: {", ".join(state["matched_skills"])}
Missing skills: {", ".join(state["missing_skills"])}

Relevant resume parts:
{resume_parts}
"""
    return {"suggestions": ask_llm(prompt)}


def interview_questions_node(state: JobFitState) -> dict:
    resume_parts = "\n---\n".join(state["retrieved_chunks"])
    prompt = f"""
You are an interviewer. Write exactly 8 numbered interview questions
for this candidate for the job description below.

Mix questions about:
- projects written in the resume parts
- matched skills
- basic questions on missing skills

Use simple, clear English.

Job description:
{state["jd_text"]}

Matched skills: {", ".join(state["matched_skills"])}
Missing skills: {", ".join(state["missing_skills"])}

Relevant resume parts:
{resume_parts}
"""
    return {"interview_questions": ask_llm(prompt)}