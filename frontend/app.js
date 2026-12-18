const API = "http://localhost:8000";
const TOKEN_KEY = "placecraft-token";

let companies = [];
let bookmarkedSlugs = [];
let currentUser = null;
let roadmapSteps = [];
let summaryData = null;

const validThemes = ["sage", "sky", "lavender", "warm"];
const roundNames = [
  ["Online Assessment", "45-90 minutes", "Aptitude, logical reasoning, coding and data structures"],
  ["Technical Screening", "30-45 minutes", "Code discussion and problem solving over a video call"],
  ["Technical Interview", "60 minutes", "Data structures, algorithms and core computer science"],
  ["Manager Interview", "45 minutes", "Project discussion, system design and behavioral fit"],
  ["HR & Offer", "30 minutes", "Salary discussion, location, joining and offer letter"],
];

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2500);
}

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function authFetch(url, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...options, headers });
  if (res.status === 401 && token) {
    setToken(null);
    currentUser = null;
    showView("auth");
    showToast("Session expired. Please log in again.");
  }
  return res;
}

// --- 1. Authentication (Login / Signup / Logout / Profile) ---

function switchAuthTab(tabName) {
  const isLogin = tabName === "login";
  document.querySelectorAll("[data-auth-tab]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.authTab === tabName);
  });
  document.querySelector("#loginForm").hidden = !isLogin;
  document.querySelector("#signupForm").hidden = isLogin;
  document.querySelector("#authHeading").textContent = isLogin ? "Welcome back" : "Create your account";
  document.querySelector("#authSubheading").textContent = isLogin
    ? "Log in to access your saved companies, roadmap, and practice scores."
    : "Sign up to save your placement progress and practice analytics.";
}

document.querySelectorAll("[data-auth-tab]").forEach(btn => {
  btn.addEventListener("click", () => switchAuthTab(btn.dataset.authTab));
});

document.querySelector("#enterWorkspaceBtn").addEventListener("click", () => {
  if (currentUser) showView("dashboard");
  else showView("auth");
});

document.querySelector("#backToWelcome").addEventListener("click", () => showView("welcome"));

document.querySelector("#loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = new FormData(form);
  try {
    const res = await fetch(`${API}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: values.get("email").trim(),
        password: values.get("password"),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(data.detail || "Invalid email or password");
      return;
    }
    setToken(data.access_token);
    currentUser = data.user;
    form.reset();
    await loadWorkspaceData();
    showView("dashboard");
    showToast(`Welcome back, ${currentUser.full_name.split(" ")[0]}`);
  } catch (err) {
    console.error(err);
    showToast("Could not connect to backend server");
  }
});

document.querySelector("#signupForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = new FormData(form);
  try {
    const res = await fetch(`${API}/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: values.get("full_name").trim(),
        email: values.get("email").trim(),
        password: values.get("password"),
        branch: values.get("branch").trim(),
        graduation_year: Number(values.get("graduation_year")),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(data.detail || "Could not create account");
      return;
    }
    setToken(data.access_token);
    currentUser = data.user;
    form.reset();
    await loadWorkspaceData();
    showView("dashboard");
    showToast("Account created!");
  } catch (err) {
    console.error(err);
    showToast("Could not connect to backend server");
  }
});

async function logoutUser() {
  try {
    if (getToken()) {
      await authFetch(`${API}/auth/logout`, { method: "POST" });
    }
  } catch (_) {
    // Still clear local token even if server is unreachable
  }
  setToken(null);
  currentUser = null;
  bookmarkedSlugs = [];
  roadmapSteps = [];
  summaryData = null;
  switchAuthTab("login");
  showView("auth");
  showToast("Logged out");
}

document.querySelector("#logoutButton").addEventListener("click", logoutUser);
document.querySelector("#profileLogoutButton").addEventListener("click", logoutUser);

async function initSession() {
  const token = getToken();
  if (!token) return;
  try {
    const res = await authFetch(`${API}/auth/me`);
    if (!res.ok) {
      setToken(null);
      return;
    }
    currentUser = await res.json();
    await loadWorkspaceData();
    showView("dashboard");
  } catch (err) {
    console.error(err);
  }
}

async function loadWorkspaceData() {
  renderStudentProfile();
  await Promise.all([loadCompanies(), loadRoadmap(), loadSummary()]);
}

function getInitials(name) {
  const parts = String(name || "Student").trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0]?.slice(0, 2) || "ST").toUpperCase();
}

function renderStudentProfile() {
  const greeting = document.querySelector("#dashboardGreeting");
  const avatar = document.querySelector("#userAvatar");
  const profileName = document.querySelector("#profileName");
  const profileMeta = document.querySelector("#profileMeta");
  const bar = document.querySelector("#profileCompletionBar");
  const text = document.querySelector("#profileCompletionText");

  if (!currentUser) {
    greeting.textContent = "Good morning, Student";
    avatar.textContent = "ST";
    profileName.textContent = "Student Profile";
    profileMeta.textContent = "Log in to view your profile";
    bar.style.width = "0%";
    text.textContent = "0% complete";
    return;
  }

  const firstName = currentUser.full_name.trim().split(/\s+/)[0] || "Student";
  greeting.textContent = `Good morning, ${firstName}`;
  avatar.textContent = getInitials(currentUser.full_name);
  profileName.textContent = currentUser.full_name;
  profileMeta.textContent = `${currentUser.branch} · ${currentUser.graduation_year} batch`;

  document.querySelector("#profileFullName").value = currentUser.full_name;
  document.querySelector("#profileEmail").value = currentUser.email;
  document.querySelector("#profileBranch").value = currentUser.branch;
  document.querySelector("#profileGradYear").value = currentUser.graduation_year;

  const filledFields = [
    currentUser.full_name,
    currentUser.email,
    currentUser.branch,
    currentUser.graduation_year,
  ].filter(Boolean).length;
  const pct = Math.round((filledFields / 4) * 100);
  bar.style.width = `${pct}%`;
  text.textContent = `${pct}% complete`;
}

document.querySelector("#profileForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!currentUser) return;
  const values = new FormData(event.currentTarget);
  const payload = {
    full_name: values.get("full_name").trim(),
    email: values.get("email").trim(),
    branch: values.get("branch").trim(),
    graduation_year: Number(values.get("graduation_year")),
  };

  try {
    const res = await authFetch(`${API}/auth/me`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      showToast(errData.detail || "Could not update profile");
      return;
    }

    currentUser = await res.json();
    renderStudentProfile();
    showToast("Profile updated");
  } catch (err) {
    console.error(err);
    showToast("Backend server is not reachable");
  }
});

// --- 2. Companies & Bookmarks (/companies/ & /companies/bookmarks) ---

async function loadCompanies() {
  try {
    const [companiesRes, bookmarksRes] = await Promise.all([
      authFetch(`${API}/companies/`),
      authFetch(`${API}/companies/bookmarks`),
    ]);
    if (!companiesRes.ok) throw new Error("Failed to load companies");
    const data = await companiesRes.json();
    bookmarkedSlugs = bookmarksRes.ok ? await bookmarksRes.json() : [];

    companies = data.map(c => ({
      ...c,
      className: c.class_name,
      pending: c.is_community,
    }));
    renderCompanies(companies);
  } catch (err) {
    console.error(err);
    document.querySelector("#apiStatusNote").textContent =
      "Could not connect to backend at http://localhost:8000. Start FastAPI with uvicorn to load live data.";
    showToast("Could not load companies from backend");
  }
}

function companyCard(company) {
  return `<button class="company-card" data-company="${escapeHtml(company.slug)}">
    <div class="company-card-top"><span class="company-logo ${escapeHtml(company.className)}">${escapeHtml(company.logo)}</span><span class="round-count">${company.rounds} rounds</span></div>
    <h3>${escapeHtml(company.name)}</h3><p>${escapeHtml(company.role)}</p>
  </button>`;
}

function renderCompanies(list) {
  document.querySelector("#companyGrid").innerHTML = list.slice(0, 6).map(companyCard).join("");
  renderCompanyDirectory(list);
}

function renderCompanyDirectory(list) {
  document.querySelector("#companyDirectory").innerHTML = list.map(company => `<button class="directory-card" data-company="${escapeHtml(company.slug)}">
    <span class="company-logo ${escapeHtml(company.className)}">${escapeHtml(company.logo)}</span>
    <h3>${escapeHtml(company.name)}</h3><p>${escapeHtml(company.industry)} · ${escapeHtml(company.role)}</p>
    <div class="directory-card-footer"><span>${company.rounds} guide rounds</span><span class="${company.pending ? "pending-label" : ""}">${company.pending ? "Community" : "View →"}</span></div>
  </button>`).join("") || `<p>No companies match your search.</p>`;
}

function openCompany(event) {
  const slug = event.currentTarget.dataset.company;
  const company = companies.find(item => item.slug === slug);
  if (!company) return;
  const isBookmarked = bookmarkedSlugs.includes(company.slug);
  const rounds = company.process
    ? company.process.split(/\r?\n/).map(text => [text.trim(), "Community shared", "Student-submitted hiring round"]).filter(round => round[0])
    : roundNames.slice(0, company.rounds);
  showView("companyDetail");
  document.querySelector("#companyDetail").innerHTML = `
    <div class="company-detail-header">
      <div class="company-detail-title"><span class="company-logo ${escapeHtml(company.className)}">${escapeHtml(company.logo)}</span><div><h1>${escapeHtml(company.name)}</h1><p>${escapeHtml(company.role)} · ${escapeHtml(company.status)}</p></div></div>
      <button class="secondary-button" id="bookmarkCompany">${isBookmarked ? "★ Bookmarked" : "☆ Bookmark"}</button>
    </div>
    <p class="data-note">${company.pending ? "Community-submitted guide stored in your PlaceCraft database." : "Sample preparation guide. Hiring rounds can differ by role, year and location; check the current official recruiter or campus placement notice."}</p>
    <div class="detail-tabs"><button class="detail-tab active" data-tab="process">Hiring process</button><button class="detail-tab" data-tab="questions">Interview questions</button><button class="detail-tab" data-tab="resources">Resources</button></div>
    <div id="companyTabContent"></div>`;
  renderCompanyTab(company, "process", rounds);
  document.querySelectorAll(".detail-tab").forEach(tab => tab.addEventListener("click", () => {
    document.querySelectorAll(".detail-tab").forEach(item => item.classList.remove("active"));
    tab.classList.add("active");
    renderCompanyTab(company, tab.dataset.tab, rounds);
  }));
  document.querySelector("#bookmarkCompany").addEventListener("click", async btnEvent => {
    const button = btnEvent.currentTarget;
    try {
      const res = await authFetch(`${API}/companies/${encodeURIComponent(company.slug)}/bookmark`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to toggle bookmark");
      const result = await res.json();
      if (result.bookmarked) {
        if (!bookmarkedSlugs.includes(company.slug)) bookmarkedSlugs.push(company.slug);
      } else {
        bookmarkedSlugs = bookmarkedSlugs.filter(s => s !== company.slug);
      }
      button.textContent = result.bookmarked ? "★ Bookmarked" : "☆ Bookmark";
      showToast(result.bookmarked ? `${company.name} bookmarked` : "Bookmark removed");
    } catch (err) {
      console.error(err);
      showToast("Could not update bookmark");
    }
  });
}

function renderCompanyTab(company, tabName, rounds) {
  const container = document.querySelector("#companyTabContent");
  if (tabName === "process") {
    container.innerHTML = `<div class="detail-layout">
      <section class="panel timeline">${rounds.map((round, index) => `<article class="timeline-item"><span class="timeline-number">${index + 1}</span><div class="timeline-content"><div class="round-tags"><span class="tag">${escapeHtml(round[1])}</span></div><h3>${escapeHtml(round[0])}</h3><p>${escapeHtml(round[2])}</p></div></article>`).join("")}</section>
      <aside class="panel round-detail"><h3>Preparation plan</h3><ul><li>Practise coding questions</li><li>Review core CS concepts</li><li>Try a short mock preview</li><li>Reflect on interview experiences</li></ul><button class="primary-button" id="prepareCompany">Start preparation</button></aside>
    </div>`;
    document.querySelector("#prepareCompany").addEventListener("click", () => showView("practice"));
  } else if (tabName === "questions") {
    container.innerHTML = `<section class="panel question-list"><p class="eyebrow">${escapeHtml(company.name)} practice</p><h2>Common interview topics</h2>
      <button class="topic-row" data-topic="Data Structures"><strong>Arrays, strings & hashing</strong><span>Data Structures · Practice →</span></button>
      <button class="topic-row" data-topic="Algorithms"><strong>Searching, sorting & DP</strong><span>Algorithms · Practice →</span></button>
      <button class="topic-row" data-topic="System Design"><strong>System design basics</strong><span>System Design · Practice →</span></button></section>`;
  } else {
    container.innerHTML = `<section class="panel resource-list"><p class="eyebrow">Preparation resources</p><h2>Build your study plan</h2>
      <div class="topic-row"><strong>Review the hiring rounds</strong><span>${rounds.length} rounds mapped</span></div>
      <div class="topic-row"><strong>Try a short mock preview</strong><button class="text-button" id="resourceMock">Start →</button></div>
      <div class="topic-row"><strong>Practice your weaker topics</strong><button class="text-button" id="resourcePractice">Start →</button></div></section>`;
    document.querySelector("#resourceMock").addEventListener("click", () => startQuiz("Mock test preview", "practice", "All"));
    document.querySelector("#resourcePractice").addEventListener("click", () => startQuiz("Topic practice", "practice", "All"));
  }
}

// --- 3. Roadmap (/roadmap/) ---

async function loadRoadmap() {
  try {
    const res = await authFetch(`${API}/roadmap/`);
    if (!res.ok) throw new Error("Failed to load roadmap");
    roadmapSteps = await res.json();
    renderRoadmap();
  } catch (err) {
    console.error(err);
  }
}

function renderRoadmap() {
  const completedCount = roadmapSteps.filter(step => step.completed).length;
  document.querySelectorAll("[data-roadmap-step]").forEach(button => {
    const idx = Number(button.dataset.roadmapStep);
    const stepObj = roadmapSteps.find(s => s.step_index === idx);
    const completed = Boolean(stepObj?.completed);
    button.classList.toggle("completed", completed);
    button.setAttribute("aria-pressed", String(completed));
  });
  document.querySelector("#roadmapProgress").textContent = completedCount;
  document.querySelector("#roadmapProgressBar").style.width = `${completedCount * 25}%`;
}

document.querySelectorAll("[data-roadmap-step]").forEach(button => {
  button.addEventListener("click", async () => {
    const stepIndex = Number(button.dataset.roadmapStep);
    try {
      const res = await authFetch(`${API}/roadmap/${stepIndex}`, { method: "PUT" });
      if (!res.ok) throw new Error("Failed to update roadmap step");
      const updated = await res.json();
      const idx = roadmapSteps.findIndex(s => s.step_index === stepIndex);
      if (idx >= 0) roadmapSteps[idx] = updated;
      else roadmapSteps.push(updated);
      renderRoadmap();
    } catch (err) {
      console.error(err);
      showToast("Could not update roadmap step");
    }
  });
});

// --- 4. Practice Questions, Attempts & Analytics (/practice/) ---

async function loadSummary() {
  try {
    const res = await authFetch(`${API}/practice/summary`);
    if (!res.ok) throw new Error("Failed to load summary");
    summaryData = await res.json();
    renderSummary();
  } catch (err) {
    console.error(err);
  }
}

function renderSummary() {
  if (!summaryData) return;

  document.querySelector("#metricAccuracy").textContent = `${summaryData.overall_accuracy}%`;
  document.querySelector("#metricAccuracyNote").textContent =
    summaryData.sessions_completed > 0 ? `Across ${summaryData.sessions_completed} session(s)` : "Start a practice set";
  document.querySelector("#metricSolved").textContent = summaryData.questions_solved;
  document.querySelector("#metricSolvedNote").textContent = `of ${summaryData.total_available_questions} questions in bank`;
  document.querySelector("#metricSessions").textContent = summaryData.sessions_completed;
  document.querySelector("#metricMocks").textContent = summaryData.mock_tests_completed;

  const mastery = summaryData.topic_mastery || [];
  document.querySelector("#accuracyChartBars").innerHTML = mastery
    .map((item, idx) => {
      const h = Math.max(item.accuracy, 8);
      const isCurrent = idx === mastery.length - 1 ? "current" : "";
      return `<span class="${isCurrent}" style="--height:${h}%"><em>${item.accuracy}%</em></span>`;
    })
    .join("");
  document.querySelector("#accuracyChartLabels").innerHTML = mastery
    .map(item => `<span>${escapeHtml(item.topic.split(" ").map(w => w[0]).join(""))}</span>`)
    .join("");

  const recent = summaryData.recent_activity || [];
  document.querySelector("#recentActivityList").innerHTML = recent.length
    ? recent.slice(0, 3).map(item => {
        const cls = item.accuracy >= 70 ? "good" : "";
        const badge = escapeHtml(item.topic.slice(0, 2).toUpperCase());
        return `<button class="activity-item" data-topic="${escapeHtml(item.topic)}">
          <span class="topic-icon os">${badge}</span>
          <span><strong>${escapeHtml(item.mode)}</strong><small>${escapeHtml(item.topic)} · ${item.correct_answers}/${item.total_questions} correct</small></span>
          <span class="activity-score ${cls}">${item.accuracy}%</span>
        </button>`;
      }).join("")
    : `<p class="muted">No practice sessions yet — try a quick set!</p>`;

  document.querySelector("#topicList").innerHTML = mastery
    .map(item => {
      const statusText = item.attempts > 0 ? `${item.accuracy}% accuracy · Practice →` : "Not tried yet · Practice →";
      return `<button class="topic-row" data-topic="${escapeHtml(item.topic)}"><strong>${escapeHtml(item.topic)}</strong><span>${statusText}</span></button>`;
    })
    .join("");

  document.querySelector("#performanceScore").textContent = summaryData.overall_accuracy;
  document.querySelector("#masteryList").innerHTML = mastery
    .map(item => `<div class="mastery-row"><strong>${escapeHtml(item.topic)}</strong><div class="mastery-bar"><span style="width:${item.accuracy}%"></span></div><span>${item.accuracy}%</span></div>`)
    .join("");

  const weakest = [...mastery].sort((a, b) => a.accuracy - b.accuracy).slice(0, 3);
  document.querySelector("#recommendationList").innerHTML = weakest
    .map((item, i) => `<li><span>${i + 1}</span><div><strong>Review ${escapeHtml(item.topic)}</strong><small>${item.attempts > 0 ? `Current accuracy is ${item.accuracy}% across ${item.attempts} attempt(s).` : "You haven't attempted this topic yet."}</small></div></li>`)
    .join("");
}

let currentQuestions = [];
let currentTopic = "All";
let currentMode = "Practice session";
let quizIndex = 0;
let quizCorrect = 0;
let quizAnswers = [];
let selectedAnswer = null;
let quizAnswered = false;

async function startQuiz(mode, navKey = "practice", topic = "All") {
  try {
    const limit = topic === "All" ? 5 : 3;
    const url = `${API}/practice/questions?topic=${encodeURIComponent(topic)}&limit=${limit}`;
    const res = await authFetch(url);
    if (!res.ok) throw new Error("Could not load questions");
    currentQuestions = await res.json();
  } catch (err) {
    console.error(err);
    showToast("Could not load practice questions from backend");
    return;
  }

  if (!currentQuestions.length) {
    showToast("No questions available yet. Run seed.py in backend.");
    return;
  }

  currentMode = mode;
  currentTopic = topic;
  quizIndex = 0;
  quizCorrect = 0;
  quizAnswers = [];
  document.querySelector("#quizMode").textContent = mode;
  document.querySelector("#quizPanel").hidden = false;
  showView("practice", navKey);
  renderQuizQuestion();
  document.querySelector("#quizPanel").scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderQuizQuestion() {
  const question = currentQuestions[quizIndex];
  selectedAnswer = null;
  quizAnswered = false;
  document.querySelector("#quizTitle").textContent = `Question ${quizIndex + 1} of ${currentQuestions.length}`;
  document.querySelector("#quizProgress").textContent = `${quizIndex + 1} / ${currentQuestions.length}`;
  document.querySelector("#quizQuestion").textContent = `[${question.topic}] ${question.prompt}`;
  document.querySelector("#quizFeedback").textContent = "";
  document.querySelector("#quizFeedback").classList.remove("incorrect");
  document.querySelector("#checkAnswer").hidden = false;
  document.querySelector("#checkAnswer").disabled = true;
  document.querySelector("#nextQuestion").hidden = true;
  document.querySelector("#quizOptions").innerHTML = question.options.map((option, index) =>
    `<button class="quiz-choice" data-answer="${index}"><span>${String.fromCharCode(65 + index)}.</span>${escapeHtml(option)}</button>`
  ).join("");
  document.querySelectorAll(".quiz-choice").forEach(button => button.addEventListener("click", () => {
    if (quizAnswered) return;
    selectedAnswer = Number(button.dataset.answer);
    document.querySelectorAll(".quiz-choice").forEach(choice => choice.classList.toggle("selected", choice === button));
    document.querySelector("#checkAnswer").disabled = false;
  }));
}

document.querySelector("#checkAnswer").addEventListener("click", async () => {
  if (selectedAnswer === null || quizAnswered) return;
  const checkBtn = document.querySelector("#checkAnswer");
  checkBtn.disabled = true;
  const question = currentQuestions[quizIndex];

  try {
    const res = await authFetch(`${API}/practice/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question_id: question.id,
        selected_index: selectedAnswer,
      }),
    });
    if (!res.ok) throw new Error("Could not check answer");
    const result = await res.json();

    quizAnswered = true;
    quizAnswers.push({ question_id: question.id, selected_index: selectedAnswer });
    if (result.is_correct) quizCorrect += 1;

    document.querySelectorAll(".quiz-choice").forEach(button => {
      const answerIndex = Number(button.dataset.answer);
      if (answerIndex === result.correct_index) button.classList.add("correct");
      else if (answerIndex === selectedAnswer) button.classList.add("incorrect");
    });

    const feedback = document.querySelector("#quizFeedback");
    feedback.textContent = `${result.is_correct ? "Correct." : "Not quite."} ${result.explanation}`;
    feedback.classList.toggle("incorrect", !result.is_correct);
    checkBtn.hidden = true;
    document.querySelector("#nextQuestion").hidden = false;
  } catch (err) {
    console.error(err);
    checkBtn.disabled = false;
    showToast("Could not verify answer with backend");
  }
});

document.querySelector("#nextQuestion").addEventListener("click", async () => {
  quizIndex += 1;
  if (quizIndex < currentQuestions.length) {
    renderQuizQuestion();
    return;
  }

  document.querySelector("#quizTitle").textContent = "Session complete";
  document.querySelector("#quizQuestion").textContent = `You answered ${quizCorrect} of ${currentQuestions.length} questions correctly.`;
  document.querySelector("#quizOptions").innerHTML = "";
  document.querySelector("#quizFeedback").textContent = "Your score has been saved to the database.";
  document.querySelector("#quizProgress").textContent = "Complete";
  document.querySelector("#checkAnswer").hidden = true;
  document.querySelector("#nextQuestion").hidden = true;

  try {
    await authFetch(`${API}/practice/attempts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: currentMode,
        topic: currentTopic,
        answers: quizAnswers,
      }),
    });
    await loadSummary();
  } catch (err) {
    console.error(err);
  }

  showToast(`Practice complete: ${quizCorrect}/${currentQuestions.length} correct`);
});

document.querySelector("#exitQuiz").addEventListener("click", () => {
  document.querySelector("#quizPanel").hidden = true;
});
document.querySelector("#startPractice").addEventListener("click", () => startQuiz("Daily practice set", "practice", "All"));
document.querySelector("#startMock").addEventListener("click", () => startQuiz("Mock test preview", "mock-tests", "All"));

document.querySelector("#downloadReport").addEventListener("click", () => {
  const mastery = summaryData?.topic_mastery || [];
  const rows = [
    ["Topic", "Accuracy (%)", "Attempts"],
    ...mastery.map(item => [item.topic, item.accuracy, item.attempts]),
  ];
  const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const downloadUrl = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = "placecraft-performance-report.csv";
  link.click();
  URL.revokeObjectURL(downloadUrl);
  showToast("Performance report exported");
});

// --- 5. Navigation, Search, Modals & Theme ---

function applyTheme(theme) {
  const selectedTheme = validThemes.includes(theme) ? theme : "sage";
  document.documentElement.dataset.theme = selectedTheme;
  document.querySelectorAll("[data-theme-choice]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.themeChoice === selectedTheme));
  });
  localStorage.setItem("placecraft-theme", selectedTheme);
}

applyTheme(localStorage.getItem("placecraft-theme") || "sage");
document.querySelectorAll("[data-theme-choice]").forEach(button => {
  button.addEventListener("click", () => applyTheme(button.dataset.themeChoice));
});

document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => {
  const view = button.dataset.view;
  if (!view) return;
  if (!currentUser && view !== "welcome" && view !== "auth") {
    showView("auth");
    return;
  }
  const action = button.dataset.sidebarAction;
  const navKey = button.dataset.navKey || view;
  if (action === "saved-companies") {
    document.querySelector("#companySearch").value = "";
    document.querySelector("#industryFilter").value = "";
    document.querySelector("#guideFilter").value = "bookmarked";
    showView(view, navKey);
    return;
  }
  if (action === "mock-tests") {
    startQuiz("Mock test preview", navKey, "All");
    return;
  }
  showView(view, navKey, action === "roadmap" ? "roadmapSteps" : null);
}));

function showView(viewName, navKey = viewName, scrollTarget = null) {
  if (!currentUser && viewName !== "welcome" && viewName !== "auth") {
    viewName = "auth";
  }
  if (viewName === "companies") filterDirectory();
  document.documentElement.dataset.page =
    viewName === "welcome" || viewName === "auth" ? viewName : "app";
  document.querySelectorAll(".view").forEach(view => view.classList.remove("active"));
  const view = document.querySelector(`#${viewName}View`);
  if (view) view.classList.add("active");
  document.querySelectorAll(".nav-item").forEach(item => {
    const active = item.dataset.navKey === navKey || (!item.dataset.navKey && item.dataset.view === navKey);
    item.classList.toggle("active", active);
    if (active) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
  document.querySelector("#sidebar").classList.remove("open");
  if (scrollTarget) document.querySelector(`#${scrollTarget}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  else window.scrollTo({ top: 0, behavior: "smooth" });
}

document.addEventListener("click", event => {
  const companyCardEl = event.target.closest("[data-company]");
  if (companyCardEl) {
    openCompany({ currentTarget: companyCardEl });
    return;
  }
  const topicBtn = event.target.closest("[data-topic]");
  if (topicBtn) {
    const topic = topicBtn.dataset.topic;
    startQuiz(`${topic} practice`, "practice", topic);
  }
});

const modal = document.querySelector("#companyModal");
["#addCompanyButton", "#addCompanyButton2"].forEach(id =>
  document.querySelector(id)?.addEventListener("click", () => modal.classList.add("open"))
);
["#closeModal", "#cancelModal"].forEach(id =>
  document.querySelector(id).addEventListener("click", () => modal.classList.remove("open"))
);
modal.addEventListener("click", event => { if (event.target === modal) modal.classList.remove("open"); });

document.querySelector("#companyForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = new FormData(form);
  const name = values.get("company").trim();
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const process = values.get("process").trim();

  try {
    const res = await authFetch(`${API}/companies/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        slug,
        role: values.get("role").trim(),
        industry: "Community",
        rounds: process.split(/\r?\n/).filter(line => line.trim()).length || 1,
        process,
        status: values.get("type") + " · " + (values.get("date") || "Date not set"),
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      showToast(errData.detail || "Could not add company");
      return;
    }

    modal.classList.remove("open");
    form.reset();
    await loadCompanies();
    showToast(`${name} added`);
  } catch (err) {
    console.error(err);
    showToast("Backend server is not reachable");
  }
});

document.querySelector("#companySearch").addEventListener("input", () => filterDirectory());
document.querySelector("#industryFilter").addEventListener("change", () => filterDirectory());
document.querySelector("#guideFilter").addEventListener("change", () => filterDirectory());

function filterDirectory() {
  const term = document.querySelector("#companySearch").value.toLowerCase();
  const industry = document.querySelector("#industryFilter").value;
  const guideFilter = document.querySelector("#guideFilter").value;
  renderCompanyDirectory(companies.filter(company => {
    const matchesText = `${company.name} ${company.role}`.toLowerCase().includes(term);
    const matchesIndustry = !industry || company.industry === industry;
    const matchesType = guideFilter === "all" ||
      (guideFilter === "bookmarked" && bookmarkedSlugs.includes(company.slug)) ||
      (guideFilter === "community" && company.pending);
    return matchesText && matchesIndustry && matchesType;
  }));
}

document.querySelector("#globalSearch").addEventListener("keydown", event => {
  if (event.key === "Enter" && currentUser) {
    showView("companies");
    document.querySelector("#companySearch").value = event.currentTarget.value;
    filterDirectory();
  }
});
document.addEventListener("keydown", event => {
  if (event.key === "/" && currentUser && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    event.preventDefault();
    document.querySelector("#globalSearch").focus();
  }
});

document.querySelector("#menuButton").addEventListener("click", () => document.querySelector("#sidebar").classList.toggle("open"));
document.querySelector("#backToCompanies").addEventListener("click", () => showView("companies"));

initSession();
