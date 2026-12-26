# JobFit Agent backend entry point.
# This file only starts the server and connects routes.
# Agent and RAG logic will live in their own folders.

from fastapi import FastAPI

from routes.match import router as match_router

app = FastAPI(title="JobFit Agent")
app.include_router(match_router)


@app.get("/")
def health_check():
    # Simple test route to confirm the server is running.
    return {"status": "ok", "project": "JobFit Agent"}