// src/lib/resume-heuristics.ts

export type ResumeCheck = { ok: boolean; reason?: string; score: number };

const EMAIL_RX = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RX = /(\+?\d{1,4}[\s\-]?)?(\(?\d{3,4}\)?[\s\-]?)?\d{3,4}[\s\-]?\d{3,4}/;
const LINK_RX = /(linkedin\.com|github\.com|portfolio|behance\.net|dribbble\.com)/i;

const SECTION_KEYWORDS = [
  "experience",
  "work experience",
  "professional experience",
  "education",
  "skills",
  "projects",
  "certifications",
  "summary",
  "profile",
  "objective",
  "achievements",
];

const RESUME_TERMS = [
  "resume",
  "curriculum vitae",
  "cv",
  "responsibilities",
  "technologies",
  "tools",
];

export function isLikelyResume(text: string): ResumeCheck {
  const t = (text || "").toLowerCase();

  // Signals
  const hasEmail = EMAIL_RX.test(text);
  const hasPhone = PHONE_RX.test(text);
  const hasLink = LINK_RX.test(t);

  let sectionHits = 0;
  for (const kw of SECTION_KEYWORDS) {
    if (t.includes(kw)) sectionHits++;
  }

  let resumeHits = 0;
  for (const kw of RESUME_TERMS) {
    if (t.includes(kw)) resumeHits++;
  }

  // Bullet density: many short lines starting with - or • typically appear in resumes
  const lines = t.split(/\r?\n/);
  const bullets = lines.filter((l) => /^\s*(?:[-•●]|[\u2022])\s+/.test(l)).length;
  const bulletRatio = bullets / Math.max(lines.length, 1);

  // Simple score
  let score = 0;
  if (hasEmail) score += 2;
  if (hasPhone) score += 1;
  if (hasLink) score += 1;
  score += Math.min(sectionHits, 6); // up to +6
  score += Math.min(resumeHits, 2); // up to +2
  if (bulletRatio > 0.1) score += 1;

  // Thresholds:
  // - Must have either email or phone
  // - Must have at least 2 section keywords
  // - Overall score >= 4
  const ok = (hasEmail || hasPhone) && sectionHits >= 2 && score >= 4;

  let reason = "";
  if (!ok) {
    const missing: string[] = [];
    if (!(hasEmail || hasPhone)) missing.push("a contact (email/phone)");
    if (sectionHits < 2) missing.push("resume sections (e.g., Skills, Experience, Education)");
    if (score < 4) missing.push("enough resume-specific content");
    reason =
      "This file doesn’t look like a resume. Missing: " + missing.join(", ") + ".";
  }

  return { ok, reason, score };
}
