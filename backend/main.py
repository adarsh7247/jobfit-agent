# FastAPI app entry point. Wiring only, no business logic here.

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routes.match import router as match_router

app = FastAPI(title="JobFit Agent")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(match_router)


@app.get("/")
def health_check():
    return {"status": "ok", "project": "JobFit Agent"}
