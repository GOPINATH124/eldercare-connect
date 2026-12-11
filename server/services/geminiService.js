const { GoogleGenAI } = require('@google/genai');

const SYSTEM_INSTRUCTION = `You write a short, simple daily care summary for a family member.
Use only the data provided. Never invent facts.
Never give a diagnosis, never suggest medicines or doses, and never give medical advice.
If something looks concerning, say "please contact the doctor" without naming conditions.
Return ONLY JSON: { "summary": string, "concerns": string[] }
Write in the language given in the "language" field ("en" or "ta").`;

// Strip markdown code fences (e.g. ```json ... ```) before JSON.parse
const parseGeminiJson = (rawText) => {
  if (!rawText || typeof rawText !== 'string') return null;

  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned);
  if (
    !parsed ||
    typeof parsed.summary !== 'string' ||
    !Array.isArray(parsed.concerns)
  ) {
    return null;
  }

  return {
    summary: parsed.summary,
    concerns: parsed.concerns.map((item) => String(item)),
  };
};

// Generate a care summary using Gemini, or return null on any failure
const generateSummary = async (data) => {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;

  if (!apiKey || !model) {
    return null;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: JSON.stringify(data),
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      },
    });

    const text = response && response.text ? response.text : '';
    return parseGeminiJson(text);
  } catch (error) {
    // Log only a short safe error message without health data or API key
    console.error('Gemini summary generation failed:', error.message);
    return null;
  }
};

module.exports = { generateSummary };
