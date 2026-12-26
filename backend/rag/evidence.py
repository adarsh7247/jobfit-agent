# Finds proof for each JD skill inside the resume chunks.
# Hybrid rule: the exact skill word must be present in a chunk.
# Embedding score only ranks which chunk is the best proof,
# because a high score alone does not prove the skill exists.

import re

from rag.vector_store import search_with_scores
from services.skill_matcher import KNOWN_SKILLS

SKILL_KEYWORDS = dict(KNOWN_SKILLS)


def _keyword_found(skill: str, document: str) -> bool:
    keywords = SKILL_KEYWORDS.get(skill, [skill.lower()])
    lower_document = document.lower()
    return any(
        re.search(r"\b" + re.escape(keyword) + r"\b", lower_document)
        for keyword in keywords
    )


def find_skill_evidence(collection, jd_skills: list[str]) -> list[dict]:
    evidence = []

    for skill in jd_skills:
        candidates = search_with_scores(
            collection,
            f"{skill} experience and projects",
            top_k=10,
        )

        proof = None
        for candidate in candidates:
            if _keyword_found(skill, candidate["document"]):
                proof = candidate
                break

        if proof:
            evidence.append(
                {
                    "skill": skill,
                    "found": True,
                    "score": proof["score"],
                    "evidence": proof["document"],
                    "section": proof.get("section"),
                }
            )
        else:
            evidence.append(
                {
                    "skill": skill,
                    "found": False,
                    "score": candidates[0]["score"] if candidates else 0,
                    "evidence": None,
                    "section": None,
                }
            )

    return evidence