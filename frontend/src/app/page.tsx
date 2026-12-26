"use client";

import { useEffect, useRef, useState } from "react";
import {
  matchResume,
  previewSkills,
  type MatchResult,
} from "@/lib/api";

function renderBoldText(text: string) {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, index) =>
      part.startsWith("**") && part.endsWith("**") ? (
        <strong key={index} className="font-semibold text-zinc-900">
          {part.slice(2, -2)}
        </strong>
      ) : (
        part
      ),
    );
}

function verdictFor(score: number) {
  if (score >= 75) return "Strong fit";
  if (score >= 50) return "Partial fit";
  if (score >= 25) return "Weak fit";
  return "Low fit";
}

const AGENT_STEPS = [
  ["01", "Read the resume", "Extracts text from your PDF."],
  ["02", "Read the job description", "Finds the skills the role asks for."],
  ["03", "Count the match", "Score comes from skill counting, not a guess."],
  ["04", "Find the evidence", "RAG searches your resume for proof of each skill."],
  ["05", "Suggest improvements", "Honest suggestions, no fake skills."],
  ["06", "Prepare questions", "Interview questions based on your real work."],
];

const SAMPLE_JD =
  "We are hiring an AI Engineer Intern. You will build RAG applications with Python, LangChain and FastAPI, work with vector databases like Chroma, and deploy services using Docker. Experience with LangGraph agents and Next.js is a plus.";

type HistoryItem = {
  date: string;
  score: number;
  matched: number;
  total: number;
};

type EvidenceFilter = "all" | "found" | "missing";

export default function Home() {
  const [resume, setResume] = useState<File | null>(null);
  const [jdText, setJdText] = useState("");
  const [jdSkills, setJdSkills] = useState<string[]>([]);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState("");
  const [expanded, setExpanded] = useState<string[]>([]);
  const [filter, setFilter] = useState<EvidenceFilter>("all");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [activity, setActivity] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function logActivity(message: string) {
    const time = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    setActivity((current) => [`${time} — ${message}`, ...current].slice(0, 8));
  }

  useEffect(() => {
    const saved = localStorage.getItem("jobfit-history");
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch {
        setHistory([]);
      }
    }
  }, []);

  useEffect(() => {
    if (!jdText.trim()) {
      setJdSkills([]);
      return;
    }
    const timer = setTimeout(async () => {
      const skills = await previewSkills(jdText);
      setJdSkills(skills);
    }, 600);
    return () => clearTimeout(timer);
  }, [jdText]);

  useEffect(() => {
    if (!loading) return;
    setElapsed(0);
    const started = Date.now();
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
    }, 500);
    return () => clearInterval(timer);
  }, [loading]);

  async function handleAnalyze() {
    if (!resume) {
      setError("Please choose your resume PDF first.");
      return;
    }
    if (!jdText.trim()) {
      setError("Please paste the job description.");
      return;
    }

    setError("");
    setLoading(true);
    logActivity("Agent started: reading resume and job description");
    const started = Date.now();
    try {
      const data = await matchResume(resume, jdText);
      const seconds = Math.max(1, Math.round((Date.now() - started) / 1000));
      setResult(data);
      setExpanded([]);
      setFilter("all");
      logActivity(
        `Done in ${seconds}s: score ${data.score_percent}%, ${data.matched_skills.length} of ${data.jd_skills.length} skills matched`,
      );

      const item: HistoryItem = {
        date: new Date().toLocaleString([], {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        }),
        score: data.score_percent,
        matched: data.matched_skills.length,
        total: data.jd_skills.length,
      };
      const nextHistory = [item, ...history].slice(0, 5);
      setHistory(nextHistory);
      localStorage.setItem("jobfit-history", JSON.stringify(nextHistory));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      logActivity("Run failed: backend did not respond");
    } finally {
      setLoading(false);
    }
  }

  function handleDrop(event: React.DragEvent) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file && file.type === "application/pdf") {
      setResume(file);
      setError("");
      logActivity(`Resume selected: ${file.name}`);
    } else {
      setError("Only PDF files are accepted.");
    }
  }

  async function copyText(label: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(""), 2000);
  }

  function downloadReport() {
    if (!result) return;
    const lines = [
      "JobFit Agent Report",
      "===================",
      "",
      `Match score: ${result.score_percent}% (${verdictFor(result.score_percent)})`,
      `Matched skills: ${result.matched_skills.join(", ") || "None"}`,
      `Missing skills: ${result.missing_skills.join(", ") || "None"}`,
      "",
      "Skill evidence",
      "--------------",
      ...result.skill_evidence.map(
        (item) =>
          `${item.skill}: ${item.found ? `Evidence found in ${item.section}` : "No evidence"} (score ${item.score})`,
      ),
      "",
      "Resume suggestions",
      "------------------",
      result.suggestions,
      "",
      "Interview questions",
      "-------------------",
      result.interview_questions,
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "jobfit-report.txt";
    link.click();
    URL.revokeObjectURL(url);
    logActivity("Report downloaded");
  }

  function toggleEvidence(skill: string) {
    setExpanded((current) =>
      current.includes(skill)
        ? current.filter((item) => item !== skill)
        : [...current, skill],
    );
  }

  function clearAll() {
    setResume(null);
    setJdText("");
    setResult(null);
    setError("");
    logActivity("Cleared resume, job description, and result");
  }

  const visibleEvidence = result
    ? result.skill_evidence.filter((item) =>
        filter === "all" ? true : filter === "found" ? item.found : !item.found,
      )
    : [];

  return (
    <main className="min-h-screen bg-[#f4f1ea] text-zinc-900">
      <header className="border-b border-zinc-900/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-zinc-900 text-sm font-bold text-white">
              JF
            </span>
            <span className="text-base font-semibold tracking-tight">
              JobFit Agent
            </span>
          </div>
          <p className="hidden text-sm text-zinc-500 sm:block">
            LangGraph agent · RAG evidence · FastAPI
          </p>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-4 pt-12">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-800">
          Resume matching, with proof
        </p>
        <div className="mt-3 grid gap-6 lg:grid-cols-[1fr_320px] lg:items-end">
          <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            Know exactly how your resume fits the job.
          </h1>
          <p className="text-sm leading-6 text-zinc-600">
            Upload a resume, paste a job description, and the agent counts the
            skill match, then shows the exact resume lines that prove each
            matched skill. No proof, no claim.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-3 divide-x divide-zinc-900/10 border-y border-zinc-900/10 py-4">
          {[
            ["6", "agent steps"],
            ["Hybrid", "evidence check"],
            ["In-memory", "resume processing"],
          ].map(([value, label]) => (
            <div key={label} className="px-4 first:pl-0">
              <p className="text-lg font-bold tracking-tight">{value}</p>
              <p className="text-xs text-zinc-500">{label}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-8 px-6 py-8 lg:grid-cols-[400px_1fr]">
        <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <section className="border border-zinc-900/10 bg-white p-6 shadow-[0_1px_0_rgba(0,0,0,0.04)]">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">
              Step 1 — Resume
            </p>
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={`mt-3 cursor-pointer border border-dashed px-4 py-7 text-center transition ${
                dragging
                  ? "border-emerald-700 bg-emerald-50"
                  : "border-zinc-300 hover:border-zinc-900"
              }`}
            >
              <span className="block break-all text-sm font-medium">
                {resume ? resume.name : "Drop your resume PDF here"}
              </span>
              <span className="mt-1 block text-xs text-zinc-500">
                {resume
                  ? `${Math.max(1, Math.round(resume.size / 1024))} KB · Click to choose a different file`
                  : "or click to browse. PDF only, processed in memory."}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  setResume(file);
                  if (file) logActivity(`Resume selected: ${file.name}`);
                }}
              />
            </div>

            <div className="mt-7 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">
                Step 2 — Job description
              </p>
              <button
                onClick={() => {
                  setJdText(SAMPLE_JD);
                  logActivity("Sample job description loaded");
                }}
                className="text-xs font-semibold text-emerald-800 underline-offset-2 hover:underline"
              >
                Use sample JD
              </button>
            </div>
            <textarea
              value={jdText}
              onChange={(event) => setJdText(event.target.value)}
              onKeyDown={(event) => {
                if (event.ctrlKey && event.key === "Enter") handleAnalyze();
              }}
              rows={9}
              placeholder="Paste the full job description here..."
              className="mt-3 w-full resize-y border border-zinc-300 bg-white px-4 py-3 text-sm leading-6 outline-none transition placeholder:text-zinc-400 focus:border-zinc-900"
            />
            <div className="mt-2 flex items-center justify-between text-xs text-zinc-400">
              <span>
                {jdSkills.length > 0
                  ? `Agent will look for ${jdSkills.length} skills`
                  : "Skills will appear here as you type"}
              </span>
              <span>{jdText.length} characters</span>
            </div>
            {jdSkills.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {jdSkills.map((skill) => (
                  <span
                    key={skill}
                    className="border border-zinc-900/15 bg-[#f4f1ea] px-2 py-1 text-xs font-medium"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            )}

            {error && (
              <p className="mt-4 border-l-2 border-red-600 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </p>
            )}

            <button
              onClick={handleAnalyze}
              disabled={loading}
              className="mt-5 w-full bg-zinc-900 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? `Agent is working... ${elapsed}s` : "Check my match"}
            </button>
            <div className="mt-3 flex items-center justify-between text-xs text-zinc-500">
              <span>
                {loading
                  ? "Reading, searching evidence, writing..."
                  : "Ctrl + Enter to run"}
              </span>
              <button
                onClick={clearAll}
                className="font-semibold underline-offset-2 hover:underline"
              >
                Clear all
              </button>
            </div>
          </section>

          {history.length > 0 && (
            <section className="border border-zinc-900/10 bg-white p-6">
              <h2 className="text-sm font-semibold">Recent checks</h2>
              <div className="mt-3 divide-y divide-zinc-100">
                {history.map((item, index) => (
                  <div
                    key={`${item.date}-${index}`}
                    className="flex items-baseline justify-between py-2.5 text-sm"
                  >
                    <span className="text-zinc-500">{item.date}</span>
                    <span>
                      <strong>{item.score}%</strong>
                      <span className="ml-2 text-zinc-500">
                        {item.matched}/{item.total} skills
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activity.length > 0 && (
            <section className="border border-zinc-900/10 bg-white p-6">
              <h2 className="text-sm font-semibold">Activity</h2>
              <div className="mt-3 space-y-2">
                {activity.map((line, index) => (
                  <p key={index} className="text-xs leading-5 text-zinc-500">
                    {line}
                  </p>
                ))}
              </div>
            </section>
          )}
        </div>

        <section className="min-w-0 space-y-8">
          {!result && (
            <div className="border border-zinc-900/10 bg-white p-6 sm:p-8">
              <h2 className="text-lg font-semibold tracking-tight">
                How the agent works
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                Six steps, in order. Your result will replace this panel.
              </p>
              <div className="mt-6 divide-y divide-zinc-100">
                {AGENT_STEPS.map(([number, title, detail], index) => (
                  <div key={number} className="flex gap-5 py-4">
                    <span
                      className={`font-mono text-sm ${
                        loading ? "animate-pulse text-emerald-700" : "text-emerald-800"
                      }`}
                      style={{ animationDelay: `${index * 150}ms` }}
                    >
                      {number}
                    </span>
                    <div>
                      <p className="text-sm font-semibold">{title}</p>
                      <p className="mt-0.5 text-sm text-zinc-500">{detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result && (
            <>
              <div className="bg-zinc-900 p-6 text-white sm:p-8">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">
                      Match score
                    </p>
                    <p className="mt-1 text-6xl font-bold tracking-tight">
                      {result.score_percent}
                      <span className="text-3xl text-zinc-400">%</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-semibold text-emerald-400">
                      {verdictFor(result.score_percent)}
                    </p>
                    <p className="text-sm text-zinc-400">
                      {result.matched_skills.length} of {result.jd_skills.length}{" "}
                      skills matched
                    </p>
                  </div>
                </div>
                <div className="mt-5 h-1.5 bg-zinc-700">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-700"
                    style={{ width: `${result.score_percent}%` }}
                  />
                </div>

                <div className="mt-7 grid gap-6 border-t border-zinc-700 pt-6 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-400">
                      Matched
                    </p>
                    <p className="mt-2 text-sm leading-6 text-zinc-200">
                      {result.matched_skills.join("  ·  ") || "None"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-red-400">
                      Missing
                    </p>
                    <p className="mt-2 text-sm leading-6 text-zinc-200">
                      {result.missing_skills.join("  ·  ") || "None"}
                    </p>
                  </div>
                </div>

                <button
                  onClick={downloadReport}
                  className="mt-7 border border-zinc-600 px-4 py-2 text-sm font-semibold text-white transition hover:border-white"
                >
                  Download report
                </button>
              </div>

              <div className="border border-zinc-900/10 bg-white p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold tracking-tight">
                      Skill evidence
                    </h2>
                    <p className="mt-1 text-sm text-zinc-500">
                      Every matched skill carries its proof from the resume.
                    </p>
                  </div>
                  <div className="flex border border-zinc-200 text-xs font-semibold">
                    {(
                      [
                        ["all", "All"],
                        ["found", "Found"],
                        ["missing", "Missing"],
                      ] as [EvidenceFilter, string][]
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        onClick={() => setFilter(value)}
                        className={`px-3 py-2 transition ${
                          filter === value
                            ? "bg-zinc-900 text-white"
                            : "bg-white text-zinc-600 hover:bg-zinc-50"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 divide-y divide-zinc-100">
                  {visibleEvidence.map((item) => (
                    <div key={item.skill} className="py-5">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            item.found ? "bg-emerald-600" : "bg-red-500"
                          }`}
                        />
                        <span className="font-semibold">{item.skill}</span>
                        <span
                          className={`text-sm font-medium ${
                            item.found ? "text-emerald-800" : "text-red-700"
                          }`}
                        >
                          {item.found ? "Evidence found" : "No evidence"}
                        </span>
                        {item.section && (
                          <span className="text-sm text-zinc-500">
                            in {item.section}
                          </span>
                        )}
                        <span className="ml-auto font-mono text-xs text-zinc-400">
                          {item.score}
                        </span>
                      </div>
                      {item.evidence && (
                        <>
                          <p
                            className={`mt-2 border-l-2 border-emerald-700/30 pl-4 text-sm leading-6 text-zinc-600 ${
                              expanded.includes(item.skill) ? "" : "line-clamp-3"
                            }`}
                          >
                            {item.evidence}
                          </p>
                          <button
                            onClick={() => toggleEvidence(item.skill)}
                            className="mt-2 pl-4 text-xs font-semibold text-emerald-800 underline-offset-2 hover:underline"
                          >
                            {expanded.includes(item.skill)
                              ? "Show less"
                              : "Show full evidence"}
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                  {visibleEvidence.length === 0 && (
                    <p className="py-6 text-sm text-zinc-500">
                      Nothing in this filter.
                    </p>
                  )}
                </div>
              </div>

              <div className="border border-zinc-900/10 bg-white p-6 sm:p-8">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold tracking-tight">
                    Resume suggestions
                  </h2>
                  <button
                    onClick={() => copyText("suggestions", result.suggestions)}
                    className="text-xs font-semibold text-emerald-800 underline-offset-2 hover:underline"
                  >
                    {copied === "suggestions" ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-zinc-600">
                  {renderBoldText(result.suggestions)}
                </p>
              </div>

              <div className="border border-zinc-900/10 bg-white p-6 sm:p-8">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold tracking-tight">
                    Interview questions
                  </h2>
                  <button
                    onClick={() =>
                      copyText("questions", result.interview_questions)
                    }
                    className="text-xs font-semibold text-emerald-800 underline-offset-2 hover:underline"
                  >
                    {copied === "questions" ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-zinc-600">
                  {renderBoldText(result.interview_questions)}
                </p>
              </div>
            </>
          )}
        </section>
      </div>

      <footer className="border-t border-zinc-900/10">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-6 py-5 text-xs text-zinc-500">
          <span>JobFit Agent — built by Adarsh Vishwakarma</span>
          <span>Score by skill counting. Evidence by hybrid RAG.</span>
        </div>
      </footer>
    </main>
  );
}