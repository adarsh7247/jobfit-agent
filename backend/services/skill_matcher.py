# Finds known skills in text and counts the resume-JD match.
# The score is counted from skills, never guessed by AI.

import re

KNOWN_SKILLS = [
    ("Python", ["python"]),
    ("FastAPI", ["fastapi"]),
    ("Django", ["django"]),
    ("LangChain", ["langchain"]),
    ("LangGraph", ["langgraph"]),
    ("RAG", ["rag", "retrieval-augmented generation", "retrieval augmented generation"]),
    ("Chroma", ["chroma", "chromadb"]),
    ("PostgreSQL", ["postgresql", "postgres"]),
    ("SQL", ["sql"]),
    ("Next.js", ["next.js", "nextjs"]),
    ("React", ["react"]),
    ("TypeScript", ["typescript"]),
    ("JavaScript", ["javascript"]),
    ("Machine Learning", ["machine learning"]),
    ("Docker", ["docker"]),
    ("Git", ["git"]),
    ("GitHub", ["github"]),
    ("Gemini", ["gemini"]),
    ("pandas", ["pandas"]),
    ("scikit-learn", ["scikit-learn", "sklearn"]),
]


def find_skills(text: str) -> list[str]:
    lower_text = text.lower()
    found = []

    for skill_name, keywords in KNOWN_SKILLS:
        for keyword in keywords:
            # \b means the skill must appear as its own word.
            # So "sql" inside "postgresql" does not count as SQL.
            pattern = r"\b" + re.escape(keyword) + r"\b"
            if re.search(pattern, lower_text):
                found.append(skill_name)
                break

    return found


def match_skills(resume_text: str, jd_text: str) -> dict:
    resume_skills = find_skills(resume_text)
    jd_skills = find_skills(jd_text)

    matched = [skill for skill in jd_skills if skill in resume_skills]
    missing = [skill for skill in jd_skills if skill not in resume_skills]
    score = round(len(matched) / len(jd_skills) * 100) if jd_skills else 0

    return {
        "jd_skills": jd_skills,
        "matched_skills": matched,
        "missing_skills": missing,
        "score_percent": score,
    }