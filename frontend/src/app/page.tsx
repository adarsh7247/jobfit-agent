"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { matchResume, previewSkills, type MatchResult } from "@/lib/api";

const SAMPLE_JD =
  "We are hiring an AI Engineer Intern. You will build RAG applications with Python, LangChain and FastAPI, work with vector databases like Chroma, and deploy services using Docker. Experience with LangGraph agents and Next.js is a plus.";

const AGENT_STEPS = [
  "Resume reader",
  "JD reader",
  "Matcher",
  "RAG evidence finder",
  "Resume improver",
  "Interview questions",
];

type HistoryItem = {
  date: string;
  score: number;
  matched: number;
  total: number;
};

function renderBoldText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    return <span key={index}>{part}</span>;
  });
}

function verdict(score: number) {
  if (score >= 75) return "Strong fit";
  if (score >= 50) return "Partial fit";
  if (score >= 25) return "Weak fit";
  return "Low fit";
}

function ScoreRing({ score }: { score: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    setShown(0);
    const timer = setInterval(() => {
      setShown((value) => {
        if (value >= score) {
          clearInterval(timer);
          return score;
        }
        return Math.min(score, value + 2);
      });
    }, 28);
    return () => clearInterval(timer);
  }, [score]);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const filled = (shown / 100) * circumference;

  return (
    <div className="relative h-36 w-36 shrink-0">
      <svg viewBox="0 0 128 128" className="h-36 w-36 -rotate-90">
        <circle cx="64" cy="64" r={radius} fill="none" stroke="#3f3f46" strokeWidth="10" />
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke="#34d399"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
          className="transition-all duration-1000"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold tracking-tight text-white">{shown}%</span>
        <span className="text-xs font-medium text-zinc-400">{verdict(score)}</span>
      </div>
    </div>
  );
}

function Typewriter({ text }: { text: string }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    setCount(0);
    const timer = setInterval(() => {
      setCount((value) => {
        if (value >= text.length) {
          clearInterval(timer);
          return text.length;
        }
        return Math.min(text.length, value + 14);
      });
    }, 16);
    return () => clearInterval(timer);
  }, [text]);
  return (
    <>
      {renderBoldText(text.slice(0, count))}
      {count < text.length && <span className="animate-pulse text-emerald-700">▍</span>}
    </>
  );
}

export default function Home() {
  const [resume, setResume] = useState<File | null>(null);
  const [jdText, setJdText] = useState("");
  const [jdSkills, setJdSkills] = useState<string[]>([]);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | "found" | "missing">("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [copied, setCopied] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [activity, setActivity] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("jobfit-history");
      if (saved) setHistory(JSON.parse(saved));
    } catch {
      setHistory([]);
    }
  }, []);

  useEffect(() => {
    if (!loading) return;
    const started = Date.now();
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
    }, 500);
    return () => clearInterval(timer);
  }, [loading]);

  useEffect(() => {
    if (!jdText.trim()) {
      setJdSkills([]);
      return;
    }
    const timer = setTimeout(async () => {
      setJdSkills(await previewSkills(jdText));
    }, 600);
    return () => clearTimeout(timer);
  }, [jdText]);

  const visibleEvidence = useMemo(() => {
    if (!result) return [];
    if (filter === "found") return result.skill_evidence.filter((item) => item.found);
    if (filter === "missing") return result.skill_evidence.filter((item) => !item.found);
    return result.skill_evidence;
  }, [result, filter]);

  const activeStep = result ? AGENT_STEPS.length : Math.min(AGENT_STEPS.length - 1, Math.floor(elapsed / 4));

  function log(message: string) {
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setActivity((items) => [`${time} — ${message}`, ...items].slice(0, 8));
  }

  function chooseResume(file: File | null) {
    setResume(file);
    if (!file) {
      setUploadProgress(0);
      return;
    }
    log(`Resume selected: ${file.name}`);
    setUploadProgress(0);
    const timer = setInterval(() => {
      setUploadProgress((value) => {
        if (value >= 100) {
          clearInterval(timer);
          return 100;
        }
        return Math.min(100, value + 9);
      });
    }, 55);
  }

  async function runMatch() {
    if (!resume || !jdText.trim()) {
      setError("Resume PDF aur job description dono chahiye.");
      return;
    }

    setError("");
    setLoading(true);
    setElapsed(0);
    log("Agent started");

    try {
      const data = await matchResume(resume, jdText);
      setResult(data);
      log(`Done — score ${data.score_percent}%`);

      const item: HistoryItem = {
        date: new Date().toLocaleDateString(),
        score: data.score_percent,
        matched: data.matched_skills.length,
        total: data.jd_skills.length,
      };
      const nextHistory = [item, ...history].slice(0, 5);
      setHistory(nextHistory);
      localStorage.setItem("jobfit-history", JSON.stringify(nextHistory));
    } catch {
      setError("Backend se jawab nahi aaya. Backend chalu hai ya nahi, check karo.");
      log("Match failed");
    } finally {
      setLoading(false);
    }
  }

  async function copyText(key: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(""), 1500);
  }

  function downloadReport() {
    if (!result) return;
    const lines = [
      "JobFit Agent Report",
      `Score: ${result.score_percent}% (${verdict(result.score_percent)})`,
      `Matched: ${result.matched_skills.join(", ") || "None"}`,
      `Missing: ${result.missing_skills.join(", ") || "None"}`,
      "",
      "Skill evidence:",
      ...result.skill_evidence.map(
        (item) =>
          `- ${item.skill}: ${item.found ? `found in ${item.section}` : "no evidence"} (${item.score.toFixed(3)})`,
      ),
      "",
      "Resume suggestions:",
      result.suggestions,
      "",
      "Interview questions:",
      result.interview_questions,
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "jobfit-report.txt";
    link.click();
    URL.revokeObjectURL(url);
    log("Report downloaded");
  }

  function clearAll() {
    setResume(null);
    setJdText("");
    setJdSkills([]);
    setResult(null);
    setError("");
    setFilter("all");
    setExpanded(null);
    log("Cleared");
  }

  return (
    <main
      className="min-h-screen bg-[#f4f1ea] text-zinc-950"
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        chooseResume(event.dataTransfer.files[0] || null);
      }}
    >
      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/70 p-6">
          <div className="border-2 border-dashed border-emerald-300 bg-zinc-950 px-10 py-8 text-center text-white">
            <p className="text-2xl font-bold">Drop resume PDF</p>
            <p className="mt-2 text-sm text-zinc-300">Agent use padhna shuru kar dega</p>
          </div>
        </div>
      )}
      <header className="border-b border-zinc-900/10 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-950 text-sm font-bold text-white">
              JF
            </div>
            <div>
              <p className="font-semibold tracking-tight">JobFit Agent</p>
              <p className="text-xs text-zinc-500">Counted score. Evidence for every skill.</p>
            </div>
          </div>
          <p className="hidden text-xs font-medium text-zinc-500 sm:block">
            LangGraph · Hybrid RAG · FastAPI
          </p>
        </div>
      </header>

      {result && (
        <div className="sticky top-0 z-20 border-b border-zinc-900/10 bg-zinc-950 text-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-1 px-6 py-2.5 text-sm">
            <span className="font-bold">{result.score_percent}% · {verdict(result.score_percent)}</span>
            <span className="text-zinc-300">
              {result.matched_skills.length} of {result.jd_skills.length} skills matched
            </span>
            <span className="hidden text-zinc-400 md:inline">
              Missing: {result.missing_skills.join(", ") || "None"}
            </span>
          </div>
        </div>
      )}

      <section className="mx-auto max-w-6xl px-6 py-10">
        <div className="max-w-3xl">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Know exactly how your resume fits the job.
          </h1>
          <p className="mt-4 text-base leading-7 text-zinc-600">
            Upload your resume, paste the job description, and see a counted score
            with proof for every matched skill. No proof, no claim.
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-full border border-zinc-300 bg-white px-3 py-1.5">6 agent steps</span>
            <span className="rounded-full border border-zinc-300 bg-white px-3 py-1.5">Hybrid evidence check</span>
            <span className="rounded-full border border-zinc-300 bg-white px-3 py-1.5">Resume processed in memory</span>
          </div>
        </div>

        <div className="mt-10 space-y-6">
          <div className="border border-zinc-900/10 bg-white p-6 sm:p-8">
            <h2 className="text-lg font-semibold tracking-tight">Check your match</h2>

            <div className="mt-5 grid gap-6 lg:grid-cols-[360px_1fr]">
            <div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                chooseResume(event.dataTransfer.files[0] || null);
              }}
              className={`mt-5 w-full border border-dashed p-6 text-left transition ${
                dragging ? "border-emerald-600 bg-emerald-50" : "border-zinc-300 bg-zinc-50"
              }`}
            >
              <span className="block text-sm font-semibold">
                {resume ? resume.name : "Drop your resume PDF here"}
              </span>
              <span className="mt-1 block text-xs text-zinc-500">
                {resume
                  ? `${Math.max(1, Math.round(resume.size / 1024))} KB · click to change`
                  : "or click to browse · PDF only"}
              </span>
            </button>
            {resume && (
              <div className="mt-3">
                <div className="flex justify-between text-xs font-semibold">
                  <span>{uploadProgress < 100 ? "Reading resume..." : "Resume ready"}</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="relative mt-2 h-2 overflow-hidden bg-zinc-100">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-150"
                    style={{ width: `${uploadProgress}%` }}
                  />
                  {uploadProgress < 100 && (
                    <div className="absolute inset-y-0 w-10 animate-pulse bg-white/50" />
                  )}
                </div>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(event) => chooseResume(event.target.files?.[0] || null)}
            />

            </div>
            <div>
            <div className="flex items-center justify-between">
              <label htmlFor="jd" className="text-sm font-semibold">
                Job description
              </label>
              <button
                type="button"
                className="text-xs font-semibold text-emerald-800 underline-offset-2 hover:underline"
                onClick={() => {
                  setJdText(SAMPLE_JD);
                  log("Sample JD loaded");
                }}
              >
                Use sample JD
              </button>
            </div>
            <textarea
              id="jd"
              value={jdText}
              onChange={(event) => setJdText(event.target.value)}
              onKeyDown={(event) => {
                if (event.ctrlKey && event.key === "Enter") runMatch();
              }}
              rows={8}
              placeholder="Paste the job description here..."
              className="mt-2 w-full resize-y border border-zinc-300 bg-white p-3 text-sm leading-6 outline-none focus:border-emerald-700"
            />
            <div className="mt-2 flex items-center justify-between text-xs text-zinc-500">
              <span>{jdText.length} characters</span>
              <span>Ctrl + Enter to run</span>
            </div>

            {jdSkills.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Skills this JD asks for
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {jdSkills.map((skill) => (
                    <span key={skill} className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            </div>
            </div>

            {error && <p className="mt-4 bg-red-50 p-3 text-sm text-red-800">{error}</p>}

            <button
              type="button"
              onClick={runMatch}
              disabled={loading}
              className="mt-6 w-full bg-zinc-950 px-5 py-3.5 sm:w-auto sm:min-w-56 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? `Agent working... ${elapsed}s` : "Check my match"}
            </button>
            <button
              type="button"
              onClick={clearAll}
              className="mt-2 w-full border border-zinc-300 px-5 py-2.5 sm:ml-3 sm:mt-6 sm:w-auto text-sm font-semibold hover:bg-zinc-50"
            >
              Clear all
            </button>

            {(loading || result) && (
              <div className="mt-6 border-t border-zinc-100 pt-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Agent steps
                </p>
                <ol className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {AGENT_STEPS.map((step, index) => {
                    const done = result ? true : index < activeStep;
                    const current = loading && index === activeStep;
                    return (
                      <li key={step} className="flex items-center gap-3 text-sm">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                            done
                              ? "bg-emerald-600 text-white"
                              : current
                                ? "animate-pulse bg-emerald-100 text-emerald-900"
                                : "bg-zinc-100 text-zinc-500"
                          }`}
                        >
                          {done ? "✓" : index + 1}
                        </span>
                        <span className={done || current ? "font-semibold" : "text-zinc-500"}>{step}</span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
          </div>

          <div className="space-y-6">
            {!result && !loading && (
              <div className="border border-zinc-900/10 bg-white p-6 sm:p-8">
                <h2 className="text-xl font-semibold tracking-tight">How the agent works</h2>
                <ol className="mt-6 space-y-5">
                  {AGENT_STEPS.map((step, index) => (
                    <li key={step} className="flex gap-4">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-950 text-xs font-bold text-white">
                        {index + 1}
                      </span>
                      <div>
                        <p className="font-semibold">{step}</p>
                        <p className="mt-0.5 text-sm leading-6 text-zinc-600">
                          {[
                            "Extracts text from your resume PDF.",
                            "Finds the skills the job description asks for.",
                            "Counts matched and missing skills. No AI guess.",
                            "Searches the resume with hybrid RAG and finds proof.",
                            "Writes five honest resume suggestions.",
                            "Generates eight focused interview questions.",
                          ][index]}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {loading && !result && (
              <div className="space-y-6">
                <div className="bg-zinc-950 p-8 text-white">
                  <p className="text-lg font-semibold">Agent is working...</p>
                  <p className="mt-2 text-sm text-zinc-300">
                    {AGENT_STEPS[activeStep]} · {elapsed}s
                  </p>
                  <div className="mt-6 h-2 overflow-hidden bg-zinc-800">
                    <div className="h-full w-1/2 animate-pulse bg-emerald-400" />
                  </div>
                </div>
                <div className="grid gap-6 lg:grid-cols-2">
                  {[0, 1, 2, 3].map((item) => (
                    <div key={item} className="border border-zinc-900/10 bg-white p-6">
                      <div className="h-4 w-32 animate-pulse bg-zinc-200" />
                      <div className="mt-4 h-3 w-full animate-pulse bg-zinc-100" />
                      <div className="mt-2 h-3 w-4/5 animate-pulse bg-zinc-100" />
                      <div className="mt-2 h-3 w-3/5 animate-pulse bg-zinc-100" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {result && (
              <>
                <div className="bg-zinc-950 p-6 text-white sm:p-8">
                  <div className="flex flex-wrap items-center gap-8">
                    <ScoreRing score={result.score_percent} />
                    <div className="min-w-56 flex-1">
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
                        Match score
                      </p>
                      <p className="mt-2 text-sm text-zinc-300">
                        {result.matched_skills.length} of {result.jd_skills.length} skills matched
                      </p>
                      <div className="mt-5 space-y-3 text-sm">
                        <p>
                          <span className="font-semibold text-emerald-300">Matched</span>
                          <span className="text-zinc-300"> · {result.matched_skills.join(" · ") || "None"}</span>
                        </p>
                        <p>
                          <span className="font-semibold text-red-300">Missing</span>
                          <span className="text-zinc-300"> · {result.missing_skills.join(" · ") || "None"}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={downloadReport}
                        className="mt-6 border border-white/25 px-4 py-2 text-xs font-semibold hover:bg-white/10"
                      >
                        Download report
                      </button>
                    </div>
                  </div>
                </div>

                <div className="border border-zinc-900/10 bg-white p-6 sm:p-8">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <h2 className="text-xl font-semibold tracking-tight">Skill evidence</h2>
                      <p className="mt-1 text-sm text-zinc-500">
                        Every matched skill carries its proof from the resume.
                      </p>
                    </div>
                    <div className="flex border border-zinc-200 text-xs font-semibold">
                      {(["all", "found", "missing"] as const).map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setFilter(item)}
                          className={`px-3.5 py-2 capitalize ${
                            filter === item ? "bg-zinc-950 text-white" : "bg-white hover:bg-zinc-50"
                          }`}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 grid gap-x-10 lg:grid-cols-2">
                    {visibleEvidence.map((item) => (
                      <div key={item.skill} className="border-t border-zinc-100 py-5">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                          <span className={`h-2.5 w-2.5 rounded-full ${item.found ? "bg-emerald-600" : "bg-red-500"}`} />
                          <span className="font-semibold">{item.skill}</span>
                          <span className={`text-sm font-semibold ${item.found ? "text-emerald-800" : "text-red-700"}`}>
                            {item.found ? "Evidence found" : "No evidence"}
                          </span>
                          {item.section && <span className="text-sm text-zinc-500">in {item.section}</span>}
                          <span className="ml-auto text-xs tabular-nums text-zinc-400">
                            {item.score.toFixed(3)}
                          </span>
                        </div>
                        <div className="ml-7 mt-3 h-1.5 max-w-md bg-zinc-100">
                          <div
                            className={`h-full transition-all duration-700 ${item.found ? "bg-emerald-600" : "bg-red-300"}`}
                            style={{ width: `${Math.round(item.score * 100)}%` }}
                          />
                        </div>
                        {item.evidence && (
                          <div className="ml-7 mt-3">
                            <p className="text-sm leading-6 text-zinc-600">
                              {expanded === item.skill
                                ? item.evidence
                                : `${item.evidence.slice(0, 220)}${item.evidence.length > 220 ? "..." : ""}`}
                            </p>
                            {item.evidence.length > 220 && (
                              <button
                                type="button"
                                onClick={() => setExpanded(expanded === item.skill ? null : item.skill)}
                                className="mt-1.5 text-xs font-semibold text-emerald-800 underline-offset-2 hover:underline"
                              >
                                {expanded === item.skill ? "Show less" : "Show full evidence"}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                    {visibleEvidence.length === 0 && (
                      <p className="py-6 text-sm text-zinc-500">Is filter me kuch nahi hai.</p>
                    )}
                  </div>
                </div>

                <div className="grid gap-6 xl:grid-cols-2">
                  <div className="border border-zinc-900/10 bg-white p-6">
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-semibold tracking-tight">Resume suggestions</h2>
                      <button
                        type="button"
                        onClick={() => copyText("suggestions", result.suggestions)}
                        className="text-xs font-semibold text-emerald-800 underline-offset-2 hover:underline"
                      >
                        {copied === "suggestions" ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-zinc-600">
                      <Typewriter text={result.suggestions} />
                    </p>
                  </div>

                  <div className="border border-zinc-900/10 bg-white p-6">
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-semibold tracking-tight">Interview questions</h2>
                      <button
                        type="button"
                        onClick={() => copyText("questions", result.interview_questions)}
                        className="text-xs font-semibold text-emerald-800 underline-offset-2 hover:underline"
                      >
                        {copied === "questions" ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-zinc-600">
                      <Typewriter text={result.interview_questions} />
                    </p>
                  </div>
                </div>
              </>
            )}

            {(history.length > 0 || activity.length > 0) && (
              <div className="grid gap-6 xl:grid-cols-2">
                {history.length > 0 && (
                  <div className="border border-zinc-900/10 bg-white p-6">
                    <h2 className="text-base font-semibold tracking-tight">Recent checks</h2>
                    <div className="mt-5 flex h-28 items-end gap-3">
                      {[...history].reverse().map((item, index) => (
                        <div key={`${item.date}-${index}`} className="flex flex-1 flex-col items-center gap-2">
                          <span className="text-xs font-bold">{item.score}%</span>
                          <div className="flex h-16 w-full items-end bg-zinc-100">
                            <div
                              className="w-full bg-emerald-600 transition-all duration-700"
                              style={{ height: `${item.score}%` }}
                            />
                          </div>
                          <span className="text-[11px] text-zinc-500">
                            {item.matched}/{item.total}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activity.length > 0 && (
                  <div className="border border-zinc-900/10 bg-white p-6">
                    <h2 className="text-base font-semibold tracking-tight">Activity</h2>
                    <ul className="mt-4 space-y-2 text-sm text-zinc-600">
                      {activity.map((item, index) => (
                        <li key={`${item}-${index}`}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <footer className="border-t border-zinc-900/10">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-6 py-5 text-xs text-zinc-500">
          <span>JobFit Agent — built by Adarsh Vishwakarma</span>
          <span>Score by skill counting. Evidence by hybrid RAG.</span>
        </div>
      </footer>
    </main>
  );
}
