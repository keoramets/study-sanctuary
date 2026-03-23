import express from 'express';
import cors from 'cors';
import multer from 'multer';
import pdf from 'pdf-parse';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import db from './services/db.js';
import {
  generateWithOllama,
  buildSummaryPrompt,
  buildFlashcardPrompt,
  buildQuizPrompt
} from './services/ollama.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const PORT = process.env.PORT || 3000;

const uploadDir = path.join(__dirname, 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, uploadDir),
  filename: (_, file, cb) => {
    const safe = `${Date.now()}-${file.originalname.replace(/\s+/g, '-')}`;
    cb(null, safe);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }
});

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

function parseJsonSafely(text, fallbackKey) {
  try {
    const cleaned = text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    return JSON.parse(cleaned);
  } catch {
    return fallbackKey === 'flashcards'
      ? { flashcards: [] }
      : { questions: [] };
  }
}

app.get('/api/health', (_, res) => {
  res.json({ ok: true, app: 'study-sanctuary' });
});

app.get('/api/projects', (_, res) => {
  const rows = db.prepare(`SELECT * FROM projects ORDER BY updated_at DESC`).all();
  res.json(rows);
});

app.get('/api/projects/:id', (req, res) => {
  const project = db.prepare(`SELECT * FROM projects WHERE id = ?`).get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const files = db.prepare(`SELECT * FROM files WHERE project_id = ? ORDER BY created_at DESC`).all(req.params.id);
  const artifacts = db.prepare(`SELECT * FROM artifacts WHERE project_id = ? ORDER BY created_at DESC`).all(req.params.id);
  const attempts = db.prepare(`SELECT * FROM quiz_attempts WHERE project_id = ? ORDER BY created_at ASC`).all(req.params.id);
  const focusLogs = db.prepare(`SELECT * FROM focus_logs WHERE project_id = ? ORDER BY created_at DESC LIMIT 20`).all(req.params.id);

  res.json({ project, files, artifacts, attempts, focusLogs });
});

app.post('/api/projects', (req, res) => {
  const { name, course = '', notesText = '' } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Project name is required' });

  const result = db.prepare(`
    INSERT INTO projects (name, course, notes_text)
    VALUES (?, ?, ?)
  `).run(name.trim(), course.trim(), notesText.trim());

  const project = db.prepare(`SELECT * FROM projects WHERE id = ?`).get(result.lastInsertRowid);
  res.status(201).json(project);
});

app.post('/api/projects/:id/upload', upload.single('file'), async (req, res) => {
  const project = db.prepare(`SELECT * FROM projects WHERE id = ?`).get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  let extractedText = '';
  if (req.file.mimetype === 'application/pdf') {
    const buffer = fs.readFileSync(req.file.path);
    const parsed = await pdf(buffer);
    extractedText = parsed.text || '';
  }

  db.prepare(`
    INSERT INTO files (project_id, original_name, stored_name, extracted_text)
    VALUES (?, ?, ?, ?)
  `).run(project.id, req.file.originalname, req.file.filename, extractedText);

  const mergedText = [project.notes_text, extractedText].filter(Boolean).join('\n\n');
  db.prepare(`UPDATE projects SET notes_text = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(mergedText, project.id);

  res.json({ ok: true, extractedText });
});

app.post('/api/projects/:id/generate', async (req, res) => {
  const { types = ['summary'] } = req.body;
  const project = db.prepare(`SELECT * FROM projects WHERE id = ?`).get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  if (!project.notes_text?.trim()) return res.status(400).json({ error: 'This project has no notes yet.' });

  const created = [];

  for (const type of types) {
    if (type === 'summary') {
      const content = await generateWithOllama(buildSummaryPrompt(project.notes_text));
      db.prepare(`INSERT INTO artifacts (project_id, type, content) VALUES (?, 'summary', ?)`).run(project.id, content);
      created.push({ type, content });
    }

    if (type === 'flashcards') {
      const raw = await generateWithOllama(buildFlashcardPrompt(project.notes_text));
      const content = JSON.stringify(parseJsonSafely(raw, 'flashcards'));
      db.prepare(`INSERT INTO artifacts (project_id, type, content) VALUES (?, 'flashcards', ?)`).run(project.id, content);
      created.push({ type, content: JSON.parse(content) });
    }

    if (type === 'quiz') {
      const raw = await generateWithOllama(buildQuizPrompt(project.notes_text));
      const content = JSON.stringify(parseJsonSafely(raw, 'questions'));
      db.prepare(`INSERT INTO artifacts (project_id, type, content) VALUES (?, 'quiz', ?)`).run(project.id, content);
      created.push({ type, content: JSON.parse(content) });
    }
  }

  db.prepare(`UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(project.id);
  res.json({ ok: true, created });
});

app.post('/api/projects/:id/quiz-attempt', (req, res) => {
  const { score = 0, totalQuestions = 0 } = req.body;
  db.prepare(`
    INSERT INTO quiz_attempts (project_id, score, total_questions)
    VALUES (?, ?, ?)
  `).run(req.params.id, score, totalQuestions);
  res.json({ ok: true });
});

app.post('/api/projects/:id/focus-log', (req, res) => {
  const { state = 'focused', confidence = 0.9 } = req.body;
  db.prepare(`INSERT INTO focus_logs (project_id, state, confidence) VALUES (?, ?, ?)`)
    .run(req.params.id, state, confidence);
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Study Sanctuary running on http://localhost:${PORT}`);
});
