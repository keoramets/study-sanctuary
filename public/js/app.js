const api = {
  async getProjects() {
    return fetch('/api/projects').then(r => r.json());
  },
  async createProject(payload) {
    return fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(r => r.json());
  },
  async getProject(id) {
    return fetch(`/api/projects/${id}`).then(r => r.json());
  },
  async generate(id, types) {
    return fetch(`/api/projects/${id}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ types })
    }).then(r => r.json());
  },
  async upload(id, file) {
    const form = new FormData();
    form.append('file', file);
    return fetch(`/api/projects/${id}/upload`, { method: 'POST', body: form }).then(r => r.json());
  },
  async saveQuizAttempt(id, score, totalQuestions) {
    return fetch(`/api/projects/${id}/quiz-attempt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ score, totalQuestions })
    }).then(r => r.json());
  }
};

window.StudySanctuary = { api };

function setSelectedCards() {
  document.querySelectorAll('[data-select-card]').forEach(card => {
    card.addEventListener('click', () => card.classList.toggle('active'));
  });
}

function bootstrapCreateProject() {
  const form = document.querySelector('#createProjectForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      name: form.projectName.value.trim(),
      course: form.courseName.value.trim(),
      notesText: form.notesText.value.trim()
    };

    const created = await api.createProject(payload);
    if (created.id) {
      window.location.href = `/workspace.html?project=${created.id}`;
    }
  });
}

async function bootstrapProjectsPage() {
  const listRoot = document.querySelector('#projectsRoot');
  if (!listRoot) return;
  const projects = await api.getProjects();
  listRoot.innerHTML = projects.map((project, index) => `
    <a class="card project-card ${index === 0 ? '' : ''}" href="/workspace.html?project=${project.id}">
      <div>
        <div class="icon-badge">${index % 4 === 0 ? '📘' : index % 4 === 1 ? '🃏' : index % 4 === 2 ? '⏱️' : '📝'}</div>
        <h3>${project.name}</h3>
        <p>${project.course || 'AI-generated study artifacts and saved notes.'}</p>
      </div>
      <div class="card-footer">
        <span>Created ${new Date(project.created_at).toLocaleDateString()}</span>
        <span>→</span>
      </div>
    </a>
  `).join('');
}

function getProjectId() {
  const url = new URL(window.location.href);
  return url.searchParams.get('project');
}

async function bootstrapWorkspace() {
  const page = document.body.dataset.page;
  const projectId = getProjectId();
  if (!projectId || !['workspace', 'summary', 'flashcards', 'quiz', 'focus'].includes(page)) return;

  const payload = await api.getProject(projectId);
  window.currentProjectPayload = payload;

  document.querySelectorAll('[data-project-name]').forEach(el => el.textContent = payload.project.name);
  document.querySelectorAll('[data-course-name]').forEach(el => el.textContent = payload.project.course || 'General Study Project');

  const uploadInput = document.querySelector('#fileUpload');
  if (uploadInput) {
    uploadInput.addEventListener('change', async () => {
      if (!uploadInput.files[0]) return;
      await api.upload(projectId, uploadInput.files[0]);
      window.location.reload();
    });
  }

  const generateBtn = document.querySelector('#generateBtn');
  if (generateBtn) {
    generateBtn.addEventListener('click', async () => {
      const selected = [...document.querySelectorAll('[data-select-card].active')].map(el => el.dataset.type);
      if (!selected.length) return alert('Select at least one item to generate.');
      generateBtn.disabled = true;
      generateBtn.textContent = 'Generating...';
      await api.generate(projectId, selected);
      window.location.reload();
    });
  }

  const notesCount = document.querySelector('#notesCharCount');
  if (notesCount) notesCount.textContent = `${payload.project.notes_text?.length || 0} chars loaded`;

  const filesList = document.querySelector('#filesList');
  if (filesList) {
    filesList.innerHTML = payload.files.length
      ? payload.files.map(file => `<div class="kpi-pill">${file.original_name}</div>`).join('')
      : '<div class="kpi-pill">No files yet</div>';
  }

  const artifactLinks = document.querySelector('#artifactLinks');
  if (artifactLinks) {
    const latest = type => payload.artifacts.find(a => a.type === type);
    artifactLinks.innerHTML = [
      { type: 'summary', href: `/summary.html?project=${projectId}`, label: 'Summary' },
      { type: 'flashcards', href: `/flashcards.html?project=${projectId}`, label: 'Flashcards' },
      { type: 'quiz', href: `/quiz.html?project=${projectId}`, label: 'Quiz' }
    ].map(item => latest(item.type)
      ? `<a class="nav-item purple-active" href="${item.href}">${item.label}</a>`
      : `<div class="nav-item">${item.label} (not generated)</div>`).join('');
  }

  if (page === 'summary') renderSummary(payload);
  if (page === 'flashcards') renderFlashcards(payload);
  if (page === 'quiz') renderQuiz(payload, projectId);
  if (page === 'focus') renderFocus(payload);
}

function renderSummary(payload) {
  const root = document.querySelector('#summaryRoot');
  const summary = payload.artifacts.find(a => a.type === 'summary');
  root.innerHTML = summary
    ? summary.content.split('\n').map(line => {
        if (!line.trim()) return '';
        if (line.startsWith('- ') || line.startsWith('* ')) return `<li>${line.slice(2)}</li>`;
        if (/:$/.test(line) || /^#{1,3}\s/.test(line)) return `<h3>${line.replace(/^#{1,3}\s/, '')}</h3>`;
        return `<p>${line}</p>`;
      }).join('')
    : '<p>No summary generated yet. Go back to the workspace and generate one.</p>';
}

function renderFlashcards(payload) {
  const artifact = payload.artifacts.find(a => a.type === 'flashcards');
  const deck = artifact ? JSON.parse(artifact.content).flashcards || [] : [];
  if (!deck.length) return;

  let index = 0;
  let flipped = false;
  const card = document.querySelector('#flashcard');
  const progressText = document.querySelector('#cardProgress');
  const progressFill = document.querySelector('#cardFill');

  function draw() {
    const item = deck[index];
    card.textContent = flipped ? item.back : item.front;
    progressText.textContent = `Card ${index + 1} of ${deck.length}`;
    progressFill.style.width = `${((index + 1) / deck.length) * 100}%`;
  }

  card.addEventListener('click', () => { flipped = !flipped; draw(); });
  document.querySelector('#prevCard')?.addEventListener('click', () => { index = Math.max(0, index - 1); flipped = false; draw(); });
  document.querySelector('#nextCard')?.addEventListener('click', () => { index = Math.min(deck.length - 1, index + 1); flipped = false; draw(); });
  draw();
}

function renderQuiz(payload, projectId) {
  const artifact = payload.artifacts.find(a => a.type === 'quiz');
  const data = artifact ? JSON.parse(artifact.content).questions || [] : [];
  if (!data.length) return;

  let current = 0;
  let score = 0;
  let selected = null;

  const title = document.querySelector('#quizQuestion');
  const optionsRoot = document.querySelector('#optionsRoot');
  const progress = document.querySelector('#quizProgress');
  const progressLabel = document.querySelector('#quizProgressLabel');
  const nextBtn = document.querySelector('#nextQuestion');
  const previousBtn = document.querySelector('#previousQuestion');
  const resultBox = document.querySelector('#quizResult');

  function draw() {
    const q = data[current];
    title.textContent = q.question;
    progressLabel.textContent = `Question ${current + 1} of ${data.length}`;
    progress.style.width = `${((current + 1) / data.length) * 100}%`;
    optionsRoot.innerHTML = q.options.map((opt, idx) => `
      <button class="option ${selected === idx ? 'selected' : ''}" data-idx="${idx}">
        <span class="option-index">${String.fromCharCode(65 + idx)}</span>
        <span>${opt}</span>
      </button>
    `).join('');

    optionsRoot.querySelectorAll('.option').forEach(btn => {
      btn.addEventListener('click', () => {
        selected = Number(btn.dataset.idx);
        draw();
      });
    });
  }

  nextBtn?.addEventListener('click', async () => {
    if (selected === null) return alert('Choose an answer first.');
    if (selected === data[current].answer) score += 1;

    if (current === data.length - 1) {
      resultBox.innerHTML = `<div class="card soft-green"><h3>You scored ${score}/${data.length}</h3><p>${Math.round((score / data.length) * 100)}% complete.</p></div>`;
      await api.saveQuizAttempt(projectId, score, data.length);
      nextBtn.disabled = true;
      return;
    }

    current += 1;
    selected = null;
    draw();
  });

  previousBtn?.addEventListener('click', () => {
    current = Math.max(0, current - 1);
    selected = null;
    draw();
  });

  const attemptsRoot = document.querySelector('#attemptStats');
  if (attemptsRoot && payload.attempts.length) {
    const scores = payload.attempts.map(a => Math.round((a.score / a.total_questions) * 100));
    attemptsRoot.innerHTML = `Best: ${Math.max(...scores)}% · Average: ${Math.round(scores.reduce((a,b) => a+b, 0) / scores.length)}% · Attempts: ${scores.length}`;
  }

  draw();
}

function renderFocus(payload) {
  const root = document.querySelector('#recentFocusLabel');
  if (!root) return;
  const latest = payload.focusLogs[0];
  root.textContent = latest ? `Detected: ${latest.state}` : 'Detected: Focused';
}

setSelectedCards();
bootstrapCreateProject();
bootstrapProjectsPage();
bootstrapWorkspace();
