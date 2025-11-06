// /src/scripts/ai-studio.ts
// Robust sendMessage(): tries Gemini v1 models, then v1beta gemini-pro.
// If all fail (404s / quota / restrictions), it falls back to a local generator
// and returns a valid JSON array string so your app keeps working.

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

// ---------- Local fallback generator (no network) ----------
function localQuestions(opts: {
  position: string;
  description: string;
  experience: number;
  techStack: string;
}) {
  const { position, description, experience, techStack } = opts;
  const stacks = techStack
    .split(/[,|]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);

  const years = Math.max(0, Math.floor(Number.isFinite(experience) ? experience : 0));
  const level = years >= 5 ? "senior" : years >= 2 ? "mid-level" : "entry-level";
  const role = (position || "Software Developer").trim();
  const focus = (description || "building reliable features").trim();
  const s0 = stacks[0] || "JavaScript/TypeScript";
  const s1 = stacks[1] || "React";

  const items = [
    {
      question: `What are the key responsibilities of a ${role} at ${level} level?`,
      answer:
        `Translate requirements into shippable increments, collaborate with design/BE, define acceptance criteria, and ensure performance, accessibility, testing, and observability. Use CI/CD, code review, flags/rollbacks, and incremental releases. Communicate risks early and plan spikes/RFCs when needed.`,
    },
    {
      question: `Explain a tricky concept in ${s0} and how you teach it to teammates.`,
      answer:
        `Choose one: closures, event loop, async pipelines, TS generics. Define it simply, show a minimal example, a common pitfall, and the corrected version. Share a mental model and a short checklist used in reviews to prevent regressions.`,
    },
    {
      question: `Design a scalable architecture for ${focus}. What would your approach be?`,
      answer:
        `List requirements/constraints, identify risks. Propose high-level architecture, clear state boundaries, data flows, error handling, performance budgets, a11y, and testing pyramid. Include observability (logs/metrics/traces), feature flags, rollbacks, and a phased rollout plan.`,
    },
    {
      question: `When would you avoid using ${s1}, and what alternatives would you consider?`,
      answer:
        `Depends on perf targets, bundle size, SSR/CSR/ISR needs, team skill, and operational constraints. Alternatives: islands architecture, Preact, Svelte, Vue, server components, or vanilla with web components. Compare dev-exp, runtime perf, ecosystem maturity, and migration risk.`,
    },
    {
      question: `How do you diagnose and fix a production performance regression in a ${stacks[0] || "web UI"}?`,
      answer:
        `Start from telemetry/RUM to reproduce. Use DevTools/Lighthouse/React Profiler to find slow paths: network waterfalls, CPU scripting, layout thrash, memory leaks. Apply fixes: memoization, virtualization, code-splitting, caching, prefetch, async boundaries. Validate with before/after metrics.`,
    },
  ];

  return JSON.stringify(items, null, 2);
}

// ---------- Remote (Gemini) helpers ----------
const V1_BASE = "https://generativelanguage.googleapis.com/v1";
const V1BETA_BASE = "https://generativelanguage.googleapis.com/v1beta";

// Try a few v1 models; adjust if your account exposes different names.
const V1_MODELS = [
  "gemini-2.0-flash",
  "gemini-2.0-pro",
  "gemini-1.5-flash",
  "gemini-1.5-pro",
];

// Last-ditch older text model on v1beta:
const V1BETA_MODEL = "gemini-pro";

const generationConfig = {
  temperature: 1,
  topP: 0.95,
  topK: 40,
  maxOutputTokens: 8192,
};

const safetySettings = [
  { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
  { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
  { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
  { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
];

async function callGenerate(base: string, model: string, prompt: string) {
  if (!API_KEY) throw new Error("Missing VITE_GEMINI_API_KEY in .env");

  const url = `${base}/models/${model}:generateContent?key=${API_KEY}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig,
      safetySettings,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `HTTP ${res.status}`;
    throw new Error(msg);
  }

  const text =
    data?.candidates?.[0]?.content?.parts
      ?.map((p: any) => p?.text ?? "")
      .join("")
      .trim() ?? "";

  if (!text) throw new Error("Empty response from model.");
  return text;
}

async function tryGemini(prompt: string) {
  // v1 attempts
  for (const m of V1_MODELS) {
    try {
      return await callGenerate(V1_BASE, m, prompt);
    } catch (e) {
      // continue to next model
      // console.warn("v1 model failed:", m, e);
    }
  }
  // v1beta fallback
  try {
    return await callGenerate(V1BETA_BASE, V1BETA_MODEL, prompt);
  } catch (e) {
    throw e;
  }
}

// ---------- Public API ----------
export async function sendMessage(prompt: string): Promise<string> {
  try {
    // Try Gemini first
    const text = await tryGemini(prompt);
    return text;
  } catch (e) {
    // Hard fallback: local generator returns a valid JSON array string
    // so your existing cleanJsonResponse() continues to work.
    // You can also toast a notice if you want.
    return localQuestions({
      position: extract(prompt, "Job Position:"),
      description: extract(prompt, "Job Description:"),
      experience: Number(extract(prompt, "Years of Experience Required:")) || 0,
      techStack: extract(prompt, "Tech Stacks:"),
    });
  }
}

// tiny helper to pull fields back out of your prompt for the fallback
function extract(src: string, label: string) {
  const re = new RegExp(`${escapeRegExp(label)}\\s*([^\\n]+)`, "i");
  const m = src.match(re);
  return (m?.[1] ?? "").trim();
}
function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
