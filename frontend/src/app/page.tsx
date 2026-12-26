"use client";

import { useState } from "react";
import { matchResume, type MatchResult } from "@/lib/api";

export default function Home() {
  const [resume, setResume] = useState<File | null>(null);
  const [jdText, setJdText] = useState("");
  const [result, setResult] = useState<MatchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleAnalyze() {
    if (!resume) {
      setError("Pehle resume PDF chuno.");
      return;
    }
    if (!jdText.trim()) {
      setError("Job description likho.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const data = await matchResume(resume, jdText);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kuch galat ho gaya.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f5f0] text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight">JobFit Agent</h1>
            <p className="text-sm text-zinc-500">
              Resume aur job description ka match, saboot ke saath
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
            LangGraph + RAG
          </span>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-6 py-8 lg:grid-cols-[420px_1fr]">
        <section className="h-fit rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold">1. Resume upload karo</h2>
          <label className="mt-3 block cursor-pointer rounded-xl border-2 border-dashed border-zinc-300 px-4 py-6 text-center transition hover:border-emerald-600">
            <span className="block text-sm font-medium">
              {resume ? resume.name : "PDF chuno"}
            </span>
            <span className="mt-1 block text-xs text-zinc-500">
              Sirf PDF file chalegi
            </span>
            <input
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(event) => setResume(event.target.files?.[0] ?? null)}
            />
          </label>

          <h2 className="mt-6 text-base font-semibold">2. Job description likho</h2>
          <textarea
            value={jdText}
            onChange={(event) => setJdText(event.target.value)}
            rows={8}
            placeholder="We need Python, FastAPI, LangGraph, Docker and RAG experience."
            className="mt-3 w-full rounded-xl border border-zinc-300 px-4 py-3 text-sm outline-none focus:border-emerald-600"
          />

          {error && (
            <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            onClick={handleAnalyze}
            disabled={loading}
            className="mt-6 w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Agent kaam kar raha hai..." : "Match check karo"}
          </button>
        </section>

        <section className="space-y-6">
          {!result && (
            <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
              <p className="text-lg font-semibold">Result yaha dikhega</p>
              <p className="mt-2 text-sm text-zinc-500">
                Score, matched aur missing skills, har skill ka saboot,
                resume sujhav aur interview questions.
              </p>
            </div>
          )}

          {result && (
            <>
              <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-sm text-zinc-500">Match score</p>
                    <p className="text-5xl font-bold">{result.score_percent}%</p>
                  </div>
                  <p className="text-sm text-zinc-500">
                    {result.matched_skills.length} of {result.jd_skills.length} skills matched
                  </p>
                </div>
                <div className="mt-4 h-3 overflow-hidden rounded-full bg-zinc-200">
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{ width: `${result.score_percent}%` }}
                  />
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-sm font-semibold text-emerald-800">Matched skills</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {result.matched_skills.map((skill) => (
                        <span key={skill} className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-red-700">Missing skills</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {result.missing_skills.map((skill) => (
                        <span key={skill} className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-700">
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-semibold">Skill evidence</h2>
                <p className="mt-1 text-sm text-zinc-500">
                  Har skill ka saboot resume se, section ke saath.
                </p>
                <div className="mt-4 space-y-3">
                  {result.skill_evidence.map((item) => (
                    <div key={item.skill} className="rounded-xl border border-zinc-200 p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{item.skill}</span>
                        {item.found ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                            Saboot mila
                          </span>
                        ) : (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                            Saboot nahi mila
                          </span>
                        )}
                        {item.section && (
                          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">
                            {item.section}
                          </span>
                        )}
                        <span className="text-xs text-zinc-400">
                          score {item.score}
                        </span>
                      </div>
                      {item.evidence && (
                        <p className="mt-2 line-clamp-3 text-sm leading-6 text-zinc-600">
                          {item.evidence}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-semibold">Resume sujhav</h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-zinc-700">
                  {result.suggestions}
                </p>
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-semibold">Interview questions</h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-zinc-700">
                  {result.interview_questions}
                </p>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}