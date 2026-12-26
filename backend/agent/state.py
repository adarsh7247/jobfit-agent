# Shared notebook for the agent.
# Every step reads from this state and writes its result back.

from typing import TypedDict


class JobFitState(TypedDict, total=False):
    resume_bytes: bytes
    resume_text: str
    jd_text: str
    jd_skills: list[str]
    matched_skills: list[str]
    missing_skills: list[str]
    score_percent: int
    retrieved_chunks: list[str]
    suggestions: str
    interview_questions: str
    skill_evidence: list[dict]