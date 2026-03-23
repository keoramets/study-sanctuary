# Study Sanctuary Starter

This starter gives you:
- HTML/CSS pages that visually follow your mockups
- Express backend
- SQLite database
- Ollama integration for summary, flashcards, and quiz generation
- PDF upload and text extraction
- Quiz attempt saving

## 1. Install prerequisites

### Node.js
Install the current Node.js LTS line. As of March 2026, Node 24 "Krypton" is the active LTS line. [Node.js Releases](https://nodejs.org/en/about/previous-releases)

### Ollama
Install Ollama and keep it running locally. The official install command on the Ollama download page is:

```bash
curl -fsSL https://ollama.com/install.sh | sh
```

Then pull a model:

```bash
ollama pull llama3.2
```

Recommended model choices:
- `llama3.2` for the simplest CPU-friendly starter
- `qwen2.5:7b-instruct` if you want a stronger text model with longer context
- `mistral-small` if your machine is strong enough and you want better reasoning

## 2. Install packages

```bash
npm install
```

## 3. Initialize the database

```bash
npm run db:init
```

## 4. Run the app

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

## 5. Pages

- `/index.html`
- `/create.html`
- `/projects.html`
- `/workspace.html?project=1`
- `/summary.html?project=1`
- `/flashcards.html?project=1`
- `/quiz.html?project=1`
- `/focus.html?project=1`

## 6. Important note

The focus page UI is implemented, but the actual webcam emotion/focus detection is not yet wired in this starter. That should be added next with a browser-side face landmark library.
