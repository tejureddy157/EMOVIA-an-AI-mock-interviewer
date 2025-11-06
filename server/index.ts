import express from "express";
import cors from "cors";
import "dotenv/config";
import { GoogleGenerativeAI } from "@google/generative-ai";

const app = express();
app.use(cors());
app.use(express.json());

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

app.post("/api/generate-questions", async (req, res) => {
  try {
    const { jobRole, description, experience, techStack } = req.body;

    const systemPrompt = `
Return ONLY a JSON array (no prose, no code fences) of 5 objects:
[
  { "question": "<question>", "answer": "<answer>" },
  ...
]
Questions should target ${techStack}, ${experience} year(s) of experience, and the role: ${jobRole}.
`.trim();

    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: systemPrompt + "\n\n" + description }]}],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 1024,
      },
    });

    const text = result.response.text() || "[]";
    const match = text.match(/\[[\s\S]*\]/);
    const questions = JSON.parse(match ? match[0] : text);

    res.json({ questions });
  } catch (e: any) {
    console.error(e);
    res.status(500).json({ error: e.message || "Generation failed" });
  }
});

const PORT = process.env.PORT || 5174;
app.listen(PORT, () => console.log(`✅ Server running on http://localhost:${PORT}`));
