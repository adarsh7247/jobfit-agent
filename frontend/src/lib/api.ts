// Talks to the JobFit backend API.

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export type SkillEvidence = {
  skill: string;
  found: boolean;
  score: number;
  evidence: string | null;
  section: string | null;
};

export type MatchResult = {
  jd_skills: string[];
  matched_skills: string[];
  missing_skills: string[];
  score_percent: number;
  skill_evidence: SkillEvidence[];
  suggestions: string;
  interview_questions: string;
};

export async function matchResume(
  resume: File,
  jdText: string,
): Promise<MatchResult> {
  const formData = new FormData();
  formData.append("resume", resume);
  formData.append("jd_text", jdText);

  const response = await fetch(`${API_BASE}/match`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error("Backend se jawab nahi aaya. Backend chal raha hai ya nahi, check karo.");
  }

  return response.json();
}

export async function previewSkills(jdText: string): Promise<string[]> {
  const response = await fetch(`${API_BASE}/skills`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jd_text: jdText }),
  });

  if (!response.ok) {
    return [];
  }

  const data = await response.json();
  return data.jd_skills ?? [];
}
