// src/pages/CareerGuidance.tsx
import { useCallback, useMemo, useState } from "react";
import { parseResumeToText } from "@/lib/parse-resume";
import { suggestRoles } from "@/lib/skill-engine";
import { isLikelyResume } from "@/lib/resume-heuristics";
import { sendMessage } from "@/scripts/ai-studio";
import { toast } from "sonner";
import { Loader2, Upload, FileText, Wand2, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";

type RoleResult = { title: string; score?: number; matchedSkills?: string[] };

export default function CareerGuidance() {
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [rawText, setRawText] = useState("");
  const [isResumeLike, setIsResumeLike] = useState<boolean | null>(null);
  const [results, setResults] = useState<RoleResult[] | null>(null);
  const [loading, setLoading] = useState(false);

  const acceptAttr = useMemo(
    () =>
      ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain",
    []
  );

  const onFilePicked = useCallback(async (f: File) => {
    setFile(f);
    setResults(null);
    setRawText("");
    setIsResumeLike(null);

    try {
      const text = await parseResumeToText(f);
      setRawText(text);

      // Validate that it's likely a resume
      const check = isLikelyResume(text);
      setIsResumeLike(check.ok);

      if (!check.ok) {
        toast.error("This doesn’t look like a resume", {
          description:
            check.reason ||
            "Please upload a proper resume containing contact info and sections like Skills, Experience, and Education.",
        });
      } else {
        toast.success("Resume parsed successfully");
      }
    } catch (err: any) {
      setIsResumeLike(null);
      toast.error("Failed to read file", { description: err?.message });
    }
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.currentTarget.files?.[0];
    if (f) onFilePicked(f);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) onFilePicked(f);
  };

  const analyze = async () => {
    if (!file) {
      toast.error("Upload a resume first");
      return;
    }
    if (!rawText.trim()) {
      toast.error("Could not extract text from the file");
      return;
    }
    if (isResumeLike === false) {
      toast.error("Please upload a proper resume", {
        description:
          "The uploaded file doesn’t look like a resume (missing contact info and standard sections).",
      });
      return;
    }

    setLoading(true);
    setResults(null);

    try {
      // Try AI first
      const prompt = `
You are a career expert. From this resume text, predict 2 to 4 job roles that best fit the candidate's skills.
Return ONLY a JSON array of objects like:
[
  {"title":"<role title>"},
  {"title":"<role title>"},
  {"title":"<role title>"}
]
Resume:
${rawText.slice(0, 12000)}
      `.trim();

      const text = await sendMessage(prompt);
      const clean = text.replace(/```(?:json)?|```|`/g, "").trim();
      const arrMatch = clean.match(/\[[\s\S]*\]/);
      if (!arrMatch) throw new Error("AI returned no JSON array.");
      const arr = JSON.parse(arrMatch[0]) as { title: string }[];
      const limited = arr
        .map((x) => ({ title: String(x?.title || "").trim() }))
        .filter((x) => x.title)
        .slice(0, 4);

      if (limited.length < 2) throw new Error("AI returned too few roles.");
      setResults(limited);
      toast.success("Career roles generated (AI)");
    } catch {
      // Local fallback — deterministic and safe
      const local = suggestRoles(rawText).map((r) => ({
        title: r.title,
        score: r.score,
        matchedSkills: r.matchedSkills,
      }));
      const limited =
        local.length >= 2 ? local.slice(0, 4) : local.concat([{ title: "General Software Engineer" }]).slice(0, 2);

      setResults(limited);
      toast.message("AI unavailable — used local analysis");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6 md:p-10 space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-700 text-xs">
          Career Guidance
        </div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
          Get role suggestions from your resume
        </h1>
        <p className="text-muted-foreground max-w-2xl">
          Upload a PDF, DOCX, or TXT resume. We’ll extract your skills and suggest the top 2–4 roles
          you’re likely a match for.
        </p>
      </div>

      {/* Uploader */}
      <div
        onDrop={handleDrop}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        className={[
          "rounded-2xl border border-dashed p-8 md:p-10 transition",
          "bg-white shadow-sm",
          dragOver ? "border-indigo-500 bg-indigo-50/40" : "border-gray-200",
        ].join(" ")}
      >
        <div className="flex flex-col items-center text-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
            <Upload className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <div className="font-semibold">Drag & drop your resume here</div>
            <div className="text-sm text-muted-foreground">or</div>
          </div>

          <label className="relative inline-flex">
            <input
              type="file"
              className="peer absolute inset-0 opacity-0 cursor-pointer"
              accept={acceptAttr}
              onChange={handleInputChange}
            />
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border bg-white hover:bg-gray-50 text-sm shadow-sm">
              <FileText className="h-4 w-4" />
              Choose a file
            </span>
          </label>

          {file && (
            <div className="text-xs text-muted-foreground mt-2">
              Selected:{" "}
              <span className="font-medium text-foreground">{file.name}</span>
            </div>
          )}

          {isResumeLike === false && (
            <div className="mt-2 text-xs text-red-600">
              This file doesn’t look like a resume. Please upload a proper resume.
            </div>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-3">
        <Button onClick={analyze} disabled={loading || !file} className="inline-flex gap-2">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
          {loading ? "Analyzing…" : "Analyze resume"}
        </Button>

        {file && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setFile(null);
              setRawText("");
              setResults(null);
              setIsResumeLike(null);
            }}
          >
            Reset
          </Button>
        )}
      </div>

      {/* Preview */}
      {rawText && (
        <div className="rounded-2xl border bg-white shadow-sm">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="font-medium">Extracted Text (preview)</div>
            <span className="text-xs text-muted-foreground">
              Showing first {Math.min(rawText.length, 4000)} chars
            </span>
          </div>
          <Separator />
          <div className="p-4">
            <Textarea className="min-h-48" readOnly value={rawText.slice(0, 4000)} />
          </div>
        </div>
      )}

      {/* Results */}
      {loading && (
        <div className="grid md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-2xl border bg-white shadow-sm p-4 animate-pulse space-y-3">
              <div className="h-5 w-44 bg-gray-200 rounded-md" />
              <div className="h-3 w-24 bg-gray-200 rounded-md" />
              <div className="flex gap-2">
                <div className="h-6 w-16 bg-gray-200 rounded-full" />
                <div className="h-6 w-12 bg-gray-200 rounded-full" />
                <div className="h-6 w-20 bg-gray-200 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      )}

      {results && !loading && (
        <div className="grid md:grid-cols-2 gap-4">
          {results.map((r, i) => (
            <div key={i} className="rounded-2xl border bg-white shadow-sm p-5">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
                  <Lightbulb className="h-5 w-5" />
                </div>
                <div className="text-lg font-semibold">{r.title}</div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {r.matchedSkills?.slice(0, 6).map((s) => (
                  <span
                    key={s}
                    className="px-2.5 py-1 rounded-full text-xs bg-gray-100 text-gray-700 border"
                  >
                    {s}
                  </span>
                ))}
                {!r.matchedSkills && (
                  <span className="px-2.5 py-1 rounded-full text-xs bg-gray-100 text-gray-700 border">
                    suggested
                  </span>
                )}
              </div>

              {"score" in r && typeof r.score === "number" && (
                <div className="mt-3 text-xs text-muted-foreground">
                  match score: {r.score}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
