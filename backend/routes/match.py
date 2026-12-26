# API routes for resume and job description matching.

from fastapi import APIRouter, File, Form, UploadFile
from pydantic import BaseModel

from agent.graph import build_graph
from services.skill_matcher import find_skills

router = APIRouter()
graph = build_graph()


class SkillsRequest(BaseModel):
    jd_text: str


@router.post("/skills")
def preview_skills(request: SkillsRequest):
    # Quick preview: which known skills does this JD ask for?
    return {"jd_skills": find_skills(request.jd_text)}


@router.post("/match")
async def match_resume(
    resume: UploadFile = File(...),
    jd_text: str = Form(...),
):
    resume_bytes = await resume.read()
    result = graph.invoke(
        {
            "resume_bytes": resume_bytes,
            "jd_text": jd_text,
        }
    )
    return {
        "jd_skills": result["jd_skills"],
        "matched_skills": result["matched_skills"],
        "missing_skills": result["missing_skills"],
        "score_percent": result["score_percent"],
        "skill_evidence": result["skill_evidence"],
        "suggestions": result["suggestions"],
        "interview_questions": result["interview_questions"],
    }