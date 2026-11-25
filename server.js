import express from "express";
import multer from "multer";
import { GoogleGenAI } from "@google/genai";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// ============================================================
// CONFIG — Thay API key của bạn vào đây
// Lấy key miễn phí tại: https://aistudio.google.com/apikey
// ============================================================
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "YOUR_API_KEY_HERE";

const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
const app = express();
const upload = multer({ storage: multer.memoryStorage() });

// Serve frontend
app.use(express.static(join(__dirname, "public")));

// ============================================================
// API: Nhận ảnh từ camera → Gemini đếm hạt → trả kết quả
// ============================================================
app.post("/api/count", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Không có ảnh được gửi lên" });
    }

    const base64Image = req.file.buffer.toString("base64");
    const mimeType = req.file.mimetype;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType: mimeType,
                data: base64Image,
              },
            },
            {
              text: `You are a precision counting assistant for small round beads (Orbeez / water beads) on a conveyor belt.

TASK: Count the EXACT number of individual beads visible in this image.

RULES:
1. Count every single bead you can see, even partially visible ones at edges.
2. If beads overlap, estimate how many are stacked/hidden.
3. Group by color if possible.
4. Be as precise as possible.

RESPOND IN THIS EXACT JSON FORMAT (no markdown, no code fences):
{
  "total": <number>,
  "confidence": "<high|medium|low>",
  "by_color": {"<color>": <count>, ...},
  "notes": "<any observations about overlapping, hidden beads, etc.>"
}`,
            },
          ],
        },
      ],
    });

    const text = response.text.trim();

    // Parse JSON từ response (loại bỏ markdown code fence nếu có)
    let jsonStr = text;
    const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenceMatch) jsonStr = fenceMatch[1].trim();

    const result = JSON.parse(jsonStr);
    res.json({ success: true, ...result });
  } catch (error) {
    console.error("Lỗi:", error.message);
    res.status(500).json({
      error: "Không thể đếm. Thử chụp lại với ánh sáng tốt hơn.",
      details: error.message,
    });
  }
});

// ============================================================
// START SERVER
// ============================================================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🫧 Orbeez Counter đang chạy!`);
  console.log(`📱 Mở trên phone: http://<IP-máy-tính>:${PORT}`);
  console.log(`💻 Mở trên PC:    http://localhost:${PORT}\n`);
});
