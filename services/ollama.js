const OLLAMA_URL = process.env.OLLAMA_URL || 'http://127.0.0.1:11434/api/generate';
const DEFAULT_MODEL = process.env.OLLAMA_MODEL || 'llama3.2';

export async function generateWithOllama(prompt, model = DEFAULT_MODEL) {
  const response = await fetch(OLLAMA_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt,
      stream: false,
      options: {
        temperature: 0.4
      }
    })
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Ollama error: ${response.status} ${text}`);
  }

  const data = await response.json();
  return data.response?.trim() || '';
}

export function buildSummaryPrompt(sourceText) {
  return `You are an academic study assistant. Summarize the following notes into clear study notes.

Rules:
- Use short headings.
- Use bullet points.
- Pull out key terms and definitions.
- Keep it clear for a college student.
- Do not invent facts.

Notes:\n${sourceText}`;
}

export function buildFlashcardPrompt(sourceText) {
  return `You are an academic study assistant. Convert the following notes into flashcards.
Return ONLY valid JSON in this exact shape:
{
  "flashcards": [
    {"front": "Question here", "back": "Answer here"}
  ]
}

Make 12 flashcards maximum. Keep questions concise.

Notes:\n${sourceText}`;
}

export function buildQuizPrompt(sourceText) {
  return `You are an academic study assistant. Create a multiple choice quiz from the notes.
Return ONLY valid JSON in this exact shape:
{
  "questions": [
    {
      "question": "Question text",
      "options": ["A", "B", "C", "D"],
      "answer": 0,
      "explanation": "Short explanation"
    }
  ]
}

Rules:
- Create 8 questions maximum.
- Exactly 4 options per question.
- answer must be the zero-based correct option index.
- Use only the provided notes.

Notes:\n${sourceText}`;
}
