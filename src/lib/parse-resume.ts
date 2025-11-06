// src/lib/parse-resume.ts
import * as pdfjsLib from "pdfjs-dist";
// ✅ Real ESM Worker via Vite:
//    (remove any old workerSrc/importScripts code you had)
import PdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?worker";

import mammoth from "mammoth";
import Tesseract from "tesseract.js";

// Tell pdf.js to use the imported worker instance (v4 uses workerPort)
try {
  // @ts-ignore
  pdfjsLib.GlobalWorkerOptions.workerPort = new PdfWorker();
} catch {
  // @ts-ignore
  pdfjsLib.GlobalWorkerOptions.workerPort = null;
}

/* ---------- File readers ---------- */
function readAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(fr.error);
    fr.onload = () => resolve(fr.result as ArrayBuffer);
    fr.readAsArrayBuffer(file);
  });
}
function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(fr.error);
    fr.onload = () => resolve(String(fr.result || ""));
    fr.readAsText(file);
  });
}

/* ---------- OCR helpers ---------- */
async function ocrImageDataURL(dataURL: string): Promise<string> {
  const { data } = await Tesseract.recognize(dataURL, "eng");
  return (data?.text || "").trim();
}
async function ocrPdfPages(arrayBuffer: ArrayBuffer, maxPages = 3): Promise<string> {
  // @ts-ignore
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const pagesToScan = Math.min(maxPages, pdf.numPages);

  let combined = "";
  for (let i = 1; i <= pagesToScan; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1.5 });

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;

    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);

    const renderTask = page.render({ canvasContext: ctx, viewport });
    await renderTask.promise;

    const dataURL = canvas.toDataURL("image/png");
    const text = await ocrImageDataURL(dataURL);
    if (text) combined += text + "\n";
  }
  return combined.trim();
}

/* ---------- PDF / DOCX extraction ---------- */
async function extractPdfText(arrayBuffer: ArrayBuffer): Promise<string> {
  try {
    // @ts-ignore
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;

    let fullText = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const strings = (content.items as any[])
        .map((it: any) => it?.str ?? "")
        .filter(Boolean);
      fullText += strings.join(" ") + "\n";
    }
    fullText = fullText.trim();

    // If very little text, OCR first few pages
    if (!fullText || fullText.replace(/\s+/g, "").length < 50) {
      const ocrText = await ocrPdfPages(arrayBuffer, 3);
      if (!ocrText || ocrText.replace(/\s+/g, "").length < 50) {
        throw new Error(
          "This PDF appears to be scanned and text is not recognizable. Please upload a text-based PDF, DOCX, or TXT."
        );
      }
      return ocrText;
    }

    return fullText;
  } catch (err: any) {
    const msg =
      err?.message?.toLowerCase?.().includes("password") ||
      err?.message?.toLowerCase?.().includes("encrypted")
        ? "This PDF is password-protected or encrypted."
        : err?.message || "Failed to read PDF.";
    throw new Error(msg);
  }
}

async function extractDocxText(arrayBuffer: ArrayBuffer): Promise<string> {
  const { value } = await mammoth.extractRawText({ arrayBuffer });
  return (value ?? "").trim();
}

/* ---------- Main export ---------- */
export async function parseResumeToText(file: File): Promise<string> {
  const type = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();

  if (file.size > 12 * 1024 * 1024) {
    throw new Error("File too large. Please upload a file under 12 MB.");
  }

  if (type.includes("pdf") || name.endsWith(".pdf")) {
    const buf = await readAsArrayBuffer(file);
    return extractPdfText(buf);
  }

  if (
    type.includes("word") ||
    type.includes("officedocument") ||
    name.endsWith(".docx")
  ) {
    const buf = await readAsArrayBuffer(file);
    const text = await extractDocxText(buf);
    if (!text || text.length < 50) {
      throw new Error("This DOCX looks empty. Please upload a valid resume.");
    }
    return text;
  }

  if (type.includes("text") || name.endsWith(".txt")) {
    const text = await readAsText(file);
    if (!text || text.trim().length < 50) {
      throw new Error("This TXT looks empty. Please upload a valid resume.");
    }
    return text.trim();
  }

  throw new Error("Unsupported file type. Please upload PDF, DOCX, or TXT.");
}
