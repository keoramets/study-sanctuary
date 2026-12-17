# Study Sanctuary

[Preview the interface](https://keoramets.github.io/julius-portfolio-website/docs/demos/study-sanctuary/) · [Portfolio](https://keoramets.github.io/julius-portfolio-website/)

Turn course notes into summaries, flashcards and quizzes with a locally running language model. The public preview shows the landing page. Document processing and quiz history require the local server.

![Study Sanctuary interface](https://raw.githubusercontent.com/keoramets/julius-portfolio-website/69232b7c7c49d6488ba9e71ffbaf2413f948fc28/docs/previews/study-sanctuary.jpg)

## How it works

1. Create a study project and upload a sample PDF.
2. Express extracts the text and sends a prompt to Ollama on the local machine.
3. Review a summary, practice flashcards or take a quiz. SQLite stores project data and quiz attempts.

The [server](server.js) handles uploads and API requests. [Ollama prompts](services/ollama.js) and [database access](services/db.js) are separate from the [browser interface](public/). The focus page is a UI prototype. Webcam detection is unfinished.

## Run locally

Use Node.js 24, npm and [Ollama](https://ollama.com/). With Ollama running, run these commands from a fresh working copy.

```sh
ollama pull llama3.2
npm install
npm run db:init
npm run dev
```

Open [localhost:3000](http://localhost:3000/). Check [API health](http://localhost:3000/api/health) if the interface cannot connect. Use sample documents and keep local databases and uploads out of commits.

## Pages

- `/index.html`
- `/create.html`
- `/projects.html`
- `/workspace.html?project=1`
- `/summary.html?project=1`
- `/flashcards.html?project=1`
- `/quiz.html?project=1`
- `/focus.html?project=1`
