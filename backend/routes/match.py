# Match route: receives a resume PDF and JD text, runs the agent.
# The route only passes work to the agent and returns its result.

from fastapi import APIRouter, File, Form, UploadFile

from agent.graph import build_graph

router = APIRouter()

# Build the agent once when the server starts.
graph = build_graph()


@router.post("/match")
async def match_resume(
    resume: UploadFile = File(...),
    jd_text: str = Form(...),
):
    file_bytes = await resume.read()

    result = graph.invoke(
        {
            "resume_bytes": file_bytes,
            "jd_text": jd_text,
        }
    )

    return {
        "jd_skills": result["jd_skills"],
        "matched_skills": result["matched_skills"],
        "missing_skills": result["missing_skills"],
        "score_percent": result["score_percent"],
        "suggestions": result["suggestions"],
        "interview_questions": result["interview_questions"],
    }