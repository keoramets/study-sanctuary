# Study Sanctuary

[Preview the interface](https://keoramets.github.io/julius-portfolio-website/docs/demos/study-sanctuary/) · [Portfolio](https://keoramets.github.io/julius-portfolio-website/)

Turn course notes into summaries, flashcards and quizzes with a locally running language model. The public preview shows the landing page. Document processing and quiz history require the local server.

![Study Sanctuary interface](https://raw.githubusercontent.com/keoramets/julius-portfolio-website/main/docs/previews/study-sanctuary.jpg)

## How it works

1. Create a study project and upload a sample PDF.
2. Express extracts the text and sends a prompt to Ollama on the local machine.
3. Review a summary, practice flashcards or take a quiz. SQLite stores project data and quiz attempts.

The [server](server.js) handles uploads and API requests. [Ollama prompts](services/ollama.js) and [database access](services/db.js) are separate from the [browser interface](public/). The focus page is a UI prototype. Webcam detection is unfinished.
