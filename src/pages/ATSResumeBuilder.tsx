import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Wand2, Download, FileText, Printer, CheckCircle2, Gauge } from "lucide-react";
import { sendMessage } from "@/scripts/ai-studio";

// ---------------- Types ----------------
type ExperienceItem = {
  title: string;
  company: string;
  location: string;
  start: string;
  end: string;
  bullets: string;
};

type EducationItem = {
  school: string;
  degree: string;
  year: string;
};

type ProjectItem = {
  name: string;
  description: string;
  bullets: string;
};

// ---------------- Local helpers (ATS-safe) ----------------
const normalizeBullets = (text: string) =>
  text
    .replace(/[•●▪︎▶️✅✔️\u2022]/g, "-")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => (l.startsWith("-") ? l : `- ${l}`))
    .join("\n");

const dedupeLines = (text: string) => {
  const seen = new Set<string>();
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => {
      if (!l) return false;
      const k = l.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .join("\n");
};

const sanitizeSkills = (skills: string) =>
  skills
    .split(/[,|\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((s, i, arr) => arr.findIndex((x) => x.toLowerCase() === s.toLowerCase()) === i)
    .join(", ");

const countKeywordMatches = (skills: string, job: string) => {
  const skillList = sanitizeSkills(skills)
    .toLowerCase()
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const j = job.toLowerCase();
  let hits = 0;
  for (const s of skillList) {
    if (s && new RegExp(`\\b${escapeRegExp(s)}\\b`, "i").test(j)) hits++;
  }
  return { hits, total: Math.max(skillList.length, 1) };
};

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// simple ATS score: 50% structure + 50% keyword match
const atsScore = (opts: {
  summary: string;
  skills: string;
  experiences: ExperienceItem[];
  education: EducationItem[];
  jobDesc: string;
}) => {
  const { summary, skills, experiences, education, jobDesc } = opts;
  let structure = 0;
  if (summary.trim().length >= 120) structure += 1;
  if (skills.trim().length >= 10) structure += 1;
  if (experiences.length > 0) structure += 1;
  if (education.length > 0) structure += 1;
  const structurePct = (structure / 4) * 100;

  const { hits, total } = countKeywordMatches(skills, jobDesc);
  const keywordPct = Math.min(100, Math.round((hits / Math.max(total, 1)) * 100));

  return Math.round(0.5 * structurePct + 0.5 * keywordPct);
};

// --------------- The Page ----------------
export default function ATSResumeBuilder() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");

  const [summary, setSummary] = useState("");
  const [skills, setSkills] = useState("");

  const [experiences, setExperiences] = useState<ExperienceItem[]>([
    { title: "", company: "", location: "", start: "", end: "", bullets: "" },
  ]);
  const [education, setEducation] = useState<EducationItem[]>([
    { school: "", degree: "", year: "" },
  ]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);

  const [jobDesc, setJobDesc] = useState(""); // optional: paste target JD to tailor keywords
  const [optimizing, setOptimizing] = useState(false);

  const resumeRef = useRef<HTMLDivElement>(null);

  const score = useMemo(
    () =>
      atsScore({ summary, skills, experiences, education, jobDesc }),
    [summary, skills, experiences, education, jobDesc]
  );

  const addExp = () =>
    setExperiences((x) => [...x, { title: "", company: "", location: "", start: "", end: "", bullets: "" }]);
  const addEdu = () => setEducation((x) => [...x, { school: "", degree: "", year: "" }]);
  const addProj = () => setProjects((x) => [...x, { name: "", description: "", bullets: "" }]);

  const optimizeWithAI = async () => {
    setOptimizing(true);
    try {
      const prompt = `
You are an ATS resume optimizer.
Rewrite the following content into ATS-safe, concise, action-oriented bullets in plain text.
- Use strong verbs and measurable impact.
- No emojis, no tables, no special icons. Pure text only.
- Keep to 4-6 bullets per experience.
Return JSON with this shape:
{
 "summary": "optimized 2-3 sentence professional summary",
 "skills": "comma-separated hard skills only, deduped",
 "experiences": [
   {"bullets": ["bullet 1","bullet 2","bullet 3","bullet 4","bullet 5"]}
 ],
 "projects": [
   {"bullets": ["bullet 1","bullet 2"]}
 ]
}

CURRENT SUMMARY:
${summary}

CURRENT SKILLS (comma separated):
${skills}

EXPERIENCE BULLETS (one section per experience):
${experiences.map((e, i) => `#${i + 1} ${e.title} @ ${e.company}\n${e.bullets}`).join("\n\n")}

PROJECT BULLETS:
${projects.map((p, i) => `#${i + 1} ${p.name}\n${p.bullets}`).join("\n\n")}

TARGET JOB DESCRIPTION (optional, for keywords):
${jobDesc}
      `.trim();

      let ai = "";
      try {
        ai = await sendMessage(prompt);
      } catch {
        // local micro-optimizer fallback if AI not available
        const local = {
          summary:
            summary.trim() ||
            "Results-driven professional with a strong track record of delivering high-quality software, collaborating across teams, and improving performance and usability.",
          skills: sanitizeSkills(skills),
          experiences: experiences.map((e) => ({
            bullets: normalizeBullets(e.bullets)
              .split("\n")
              .slice(0, 6)
              .map((b) =>
                b.replace(/^-+\s*/, "- ").replace(/^-\s*(Implemented|Built|Led|Optimized|Improved|Automated|Reduced|Increased|Designed|Developed)/i, (m) => m) ||
                b
              ),
          })),
          projects: projects.map((p) => ({
            bullets: normalizeBullets(p.bullets).split("\n").slice(0, 4),
          })),
        };
        ai = JSON.stringify(local, null, 2);
      }

      const clean = ai.replace(/```(?:json)?|```/g, "");
      const data = JSON.parse(clean);

      if (data.summary) setSummary(dedupeLines(data.summary));
      if (data.skills) setSkills(sanitizeSkills(data.skills));
      if (Array.isArray(data.experiences)) {
        setExperiences((prev) =>
          prev.map((e, idx) => ({
            ...e,
            bullets: normalizeBullets((data.experiences[idx]?.bullets || []).join("\n")),
          }))
        );
      }
      if (Array.isArray(data.projects) && data.projects.length) {
        setProjects((prev) =>
          prev.map((p, idx) => ({
            ...p,
            bullets: normalizeBullets((data.projects[idx]?.bullets || []).join("\n")),
          }))
        );
      }

      toast.success("Optimized for ATS");
    } catch (err: any) {
      toast.error("Optimization failed", { description: err?.message });
    } finally {
      setOptimizing(false);
    }
  };

  const printPDF = () => {
    // Print only the resume panel using a temporary window
    const node = resumeRef.current;
    if (!node) return;
    const html = `
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${name || "Resume"}</title>
          <style>
            @page { margin: 24mm; }
            body { font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif; }
            h1,h2 { margin: 0 0 6px; }
            .sm { font-size: 12px; }
            .md { font-size: 14px; }
            .lg { font-size: 16px; }
            .section { margin-top: 14px; }
            .muted { color: #555; }
            ul { margin: 6px 0 0 18px; padding: 0; }
            li { margin: 4px 0; }
            hr { border: none; border-top: 1px solid #ddd; margin: 10px 0; }
          </style>
        </head>
        <body>${node.innerHTML}</body>
      </html>
    `;
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    w.print();
  };

  const downloadTxt = () => {
    const plain = buildPlainText({
      name, email, phone, location, summary, skills, experiences, education, projects,
    });
    const blob = new Blob([plain], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(name || "resume").replace(/\s+/g, "_")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto p-6 md:p-10 space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-50 text-violet-700 text-xs">
          <CheckCircle2 className="h-4 w-4" />
          ATS-Friendly Resume Builder
        </div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
          Create an ATS-optimized resume
        </h1>
        <p className="text-muted-foreground max-w-2xl">
          Clean, parser-safe formatting. No tables, columns, or icons. Tailor keywords to the job and download as PDF or TXT.
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Left: Form */}
        <div className="rounded-2xl border bg-white shadow-sm p-4 md:p-5 space-y-4">
          <h2 className="text-lg font-semibold">Your Details</h2>
          <div className="grid md:grid-cols-2 gap-3">
            <Input placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} />
            <Input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <Input placeholder="Location (City, Country)" value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Professional Summary (2–3 sentences)</label>
            <Textarea className="min-h-24" value={summary} onChange={(e) => setSummary(e.target.value)} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Core Skills (comma-separated)</label>
            <Textarea
              className="min-h-20"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              placeholder="React, TypeScript, Node.js, REST, PostgreSQL, AWS"
            />
          </div>

          {/* Experiences */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Experience</h3>
              <Button variant="outline" size="sm" onClick={addExp}>Add</Button>
            </div>
            {experiences.map((ex, i) => (
              <div key={i} className="rounded-xl border p-3 space-y-2">
                <div className="grid md:grid-cols-2 gap-2">
                  <Input placeholder="Title (e.g., Frontend Developer)"
                         value={ex.title} onChange={(e) => updateExp(i, { title: e.target.value, experiences, setExperiences })} />
                  <Input placeholder="Company"
                         value={ex.company} onChange={(e) => updateExp(i, { company: e.target.value, experiences, setExperiences })} />
                  <Input placeholder="Location"
                         value={ex.location} onChange={(e) => updateExp(i, { location: e.target.value, experiences, setExperiences })} />
                  <div className="grid grid-cols-2 gap-2">
                    <Input placeholder="Start (e.g., 2022-01)" value={ex.start}
                           onChange={(e) => updateExp(i, { start: e.target.value, experiences, setExperiences })} />
                    <Input placeholder="End (e.g., 2024-05 or Present)" value={ex.end}
                           onChange={(e) => updateExp(i, { end: e.target.value, experiences, setExperiences })} />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Bullets (one per line)</label>
                  <Textarea className="min-h-24"
                    value={ex.bullets}
                    onChange={(e) => updateExp(i, { bullets: e.target.value, experiences, setExperiences })} />
                </div>
              </div>
            ))}
          </div>

          {/* Education */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Education</h3>
              <Button variant="outline" size="sm" onClick={addEdu}>Add</Button>
            </div>
            {education.map((ed, i) => (
              <div key={i} className="rounded-xl border p-3 grid md:grid-cols-3 gap-2">
                <Input placeholder="School" value={ed.school}
                       onChange={(e) => updateEdu(i, { school: e.target.value, education, setEducation })} />
                <Input placeholder="Degree" value={ed.degree}
                       onChange={(e) => updateEdu(i, { degree: e.target.value, education, setEducation })} />
                <Input placeholder="Year" value={ed.year}
                       onChange={(e) => updateEdu(i, { year: e.target.value, education, setEducation })} />
              </div>
            ))}
          </div>

          {/* Projects */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Projects (optional)</h3>
              <Button variant="outline" size="sm" onClick={addProj}>Add</Button>
            </div>
            {projects.map((p, i) => (
              <div key={i} className="rounded-xl border p-3 space-y-2">
                <Input placeholder="Project Name" value={p.name}
                       onChange={(e) => updateProj(i, { name: e.target.value, projects, setProjects })} />
                <Input placeholder="Short Description" value={p.description}
                       onChange={(e) => updateProj(i, { description: e.target.value, projects, setProjects })} />
                <div className="space-y-1">
                  <label className="text-xs font-medium">Bullets (one per line)</label>
                  <Textarea className="min-h-20"
                    value={p.bullets}
                    onChange={(e) => updateProj(i, { bullets: e.target.value, projects, setProjects })} />
                </div>
              </div>
            ))}
          </div>

          {/* Target JD & Optimize */}
          <Separator />
          <div className="space-y-2">
            <label className="text-sm font-medium">Target Job Description (paste)</label>
            <Textarea
              className="min-h-24"
              value={jobDesc}
              onChange={(e) => setJobDesc(e.target.value)}
              placeholder="Paste the job description here to tailor keywords…"
            />
          </div>

          <div className="flex items-center gap-3">
            <Button onClick={optimizeWithAI} disabled={optimizing} className="inline-flex gap-2">
              {optimizing ? <Wand2 className="h-4 w-4 animate-pulse" /> : <Wand2 className="h-4 w-4" />}
              {optimizing ? "Optimizing…" : "Analyze & Optimize"}
            </Button>

            <div className="ml-auto inline-flex items-center gap-2 text-sm">
              <Gauge className="h-4 w-4" />
              <span className="font-medium">ATS score:</span>
              <span className={score >= 75 ? "text-emerald-600" : score >= 55 ? "text-amber-600" : "text-rose-600"}>
                {score}/100
              </span>
            </div>
          </div>
        </div>

        {/* Right: Preview (printable) */}
        <div className="rounded-2xl border bg-white shadow-sm p-4 md:p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Preview (ATS-friendly)</h2>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={downloadTxt} className="inline-flex gap-2">
                <FileText className="h-4 w-4" /> TXT
              </Button>
              <Button size="sm" onClick={printPDF} className="inline-flex gap-2">
                <Printer className="h-4 w-4" /> PDF
              </Button>
            </div>
          </div>
          <Separator className="my-3" />

          {/* Printable resume body */}
          <div ref={resumeRef} className="prose max-w-none">
            <ResumeDocument
              name={name}
              email={email}
              phone={phone}
              location={location}
              summary={summary}
              skills={skills}
              experiences={experiences}
              education={education}
              projects={projects}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Subcomponents & utilities ---------- */

function updateExp(
  i: number,
  patch: Partial<ExperienceItem> & {
    experiences: ExperienceItem[];
    setExperiences: React.Dispatch<React.SetStateAction<ExperienceItem[]>>;
  }
) {
  const { experiences, setExperiences, ...rest } = patch as any;
  const next = [...experiences];
  next[i] = { ...next[i], ...rest };
  setExperiences(next);
}

function updateEdu(
  i: number,
  patch: Partial<EducationItem> & {
    education: EducationItem[];
    setEducation: React.Dispatch<React.SetStateAction<EducationItem[]>>;
  }
) {
  const { education, setEducation, ...rest } = patch as any;
  const next = [...education];
  next[i] = { ...next[i], ...rest };
  setEducation(next);
}

function updateProj(
  i: number,
  patch: Partial<ProjectItem> & {
    projects: ProjectItem[];
    setProjects: React.Dispatch<React.SetStateAction<ProjectItem[]>>;
  }
) {
  const { projects, setProjects, ...rest } = patch as any;
  const next = [...projects];
  next[i] = { ...next[i], ...rest };
  setProjects(next);
}

function ResumeDocument(props: {
  name: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  skills: string;
  experiences: ExperienceItem[];
  education: EducationItem[];
  projects: ProjectItem[];
}) {
  const { name, email, phone, location, summary, skills, experiences, education, projects } = props;
  return (
    <div>
      {/* Header */}
      <h1 className="text-2xl font-bold">{name || "Your Name"}</h1>
      <div className="sm text-muted-foreground">
        {email && <span>{email}</span>}
        {email && (phone || location) ? " | " : ""}
        {phone && <span>{phone}</span>}
        {phone && location ? " | " : ""}
        {location && <span>{location}</span>}
      </div>
      <hr />

      {/* Summary */}
      {summary.trim() && (
        <section className="section">
          <h2 className="lg font-semibold">SUMMARY</h2>
          <p className="md">{summary.trim()}</p>
        </section>
      )}

      {/* Skills */}
      {skills.trim() && (
        <section className="section">
          <h2 className="lg font-semibold">SKILLS</h2>
          <p className="md">{sanitizeSkills(skills)}</p>
        </section>
      )}

      {/* Experience */}
      {experiences.filter(e => e.title || e.company || e.bullets.trim()).length > 0 && (
        <section className="section">
          <h2 className="lg font-semibold">EXPERIENCE</h2>
          {experiences.map((e, i) => {
            if (!(e.title || e.company || e.bullets.trim())) return null;
            const bullets = normalizeBullets(e.bullets);
            return (
              <div key={i} className="mb-2">
                <div className="md font-semibold">
                  {e.title || "Title"}{(e.company || e.location) ? " | " : ""}{e.company}{e.company && e.location ? " — " : ""}{e.location}
                </div>
                <div className="sm muted">{[e.start, e.end].filter(Boolean).join(" – ")}</div>
                {bullets && (
                  <ul>
                    {bullets.split("\n").slice(0, 6).map((b, idx) => (
                      <li key={idx}>{b.replace(/^-+\s*/, "")}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Projects */}
      {projects.filter(p => p.name || p.bullets.trim()).length > 0 && (
        <section className="section">
          <h2 className="lg font-semibold">PROJECTS</h2>
          {projects.map((p, i) => {
            if (!(p.name || p.bullets.trim())) return null;
            const bullets = normalizeBullets(p.bullets);
            return (
              <div key={i} className="mb-2">
                <div className="md font-semibold">{p.name || "Project"}</div>
                {p.description && <div className="sm">{p.description}</div>}
                {bullets && (
                  <ul>
                    {bullets.split("\n").slice(0, 4).map((b, idx) => (
                      <li key={idx}>{b.replace(/^-+\s*/, "")}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Education */}
      {education.filter(ed => ed.school || ed.degree || ed.year).length > 0 && (
        <section className="section">
          <h2 className="lg font-semibold">EDUCATION</h2>
          {education.map((ed, i) => (
            <div key={i} className="mb-1">
              <div className="md font-semibold">{ed.school || "School"}</div>
              <div className="sm">{[ed.degree, ed.year].filter(Boolean).join(" — ")}</div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

function buildPlainText(opts: {
  name: string; email: string; phone: string; location: string;
  summary: string; skills: string;
  experiences: ExperienceItem[]; education: EducationItem[]; projects: ProjectItem[];
}) {
  const { name, email, phone, location, summary, skills, experiences, education, projects } = opts;

  const exps = experiences.map(e => {
    const bullets = normalizeBullets(e.bullets).split("\n").map(b => b.replace(/^-+\s*/, "- ")).join("\n");
    return `${e.title} | ${e.company} — ${e.location}\n${e.start} – ${e.end}\n${bullets}`;
  }).join("\n\n");

  const eds = education.map(ed => `${ed.school}\n${ed.degree} — ${ed.year}`).join("\n\n");

  const projs = projects.map(p => {
    const bullets = normalizeBullets(p.bullets).split("\n").map(b => b.replace(/^-+\s*/, "- ")).join("\n");
    return `${p.name}\n${p.description}\n${bullets}`;
  }).join("\n\n");

  return [
    `${name}`,
    [email, phone, location].filter(Boolean).join(" | "),
    "\nSUMMARY",
    summary,
    "\nSKILLS",
    sanitizeSkills(skills),
    "\nEXPERIENCE",
    exps,
    "\nPROJECTS",
    projs,
    "\nEDUCATION",
    eds,
  ].filter(Boolean).join("\n");
}
