const demoCompanies = [
  { name:"Amazon", slug:"amazon", logo:"a", className:"amazon", industry:"Product", role:"SDE Intern", rounds:5, status:"Sample guide" },
  { name:"Microsoft", slug:"microsoft", logo:"M", className:"microsoft", industry:"Product", role:"Software Engineer", rounds:4, status:"Sample guide" },
  { name:"Google", slug:"google", logo:"G", className:"google", industry:"Product", role:"SWE Intern", rounds:5, status:"Sample guide" },
  { name:"Adobe", slug:"adobe", logo:"A", className:"adobe", industry:"Product", role:"MTS Intern", rounds:4, status:"Sample guide" },
  { name:"Accenture", slug:"accenture", logo:"A", className:"accenture", industry:"Service", role:"ASE", rounds:3, status:"Sample guide" },
  { name:"NVIDIA", slug:"nvidia", logo:"N", className:"nvidia", industry:"Product", role:"Hardware Engineer", rounds:4, status:"Sample guide" },
];

const savedCompanies = JSON.parse(localStorage.getItem("placecraft-companies") || "[]");
const companies = [...demoCompanies, ...savedCompanies];
const validThemes = ["sage", "sky", "lavender", "warm"];
const roundNames = [
  ["Online Assessment","45-90 minutes","Aptitude, logical reasoning, coding and data structures"],
  ["Technical Screening","30-45 minutes","Code discussion and problem solving over a video call"],
  ["Technical Interview","60 minutes","Data structures, algorithms and core computer science"],
  ["Manager Interview","45 minutes","Project discussion, system design and behavioral fit"],
  ["HR & Offer","30 minutes","Salary discussion, location, joining and offer letter"],
];

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;",
  })[character]);
}

function companyCard(company) {
  return `<button class="company-card" data-company="${company.slug}">
    <div class="company-card-top"><span class="company-logo ${company.className}">${company.logo}</span><span class="round-count">${company.rounds} rounds</span></div>
    <h3>${escapeHtml(company.name)}</h3><p>${escapeHtml(company.role)}</p>
  </button>`;
}

function renderCompanies(list) {
  document.querySelector("#companyGrid").innerHTML = list.slice(0,6).map(companyCard).join("");
  renderCompanyDirectory(list);
}

function renderCompanyDirectory(list) {
  document.querySelector("#companyDirectory").innerHTML = list.map(company => `<button class="directory-card" data-company="${company.slug}">
    <span class="company-logo ${company.className}">${company.logo}</span>
    <h3>${escapeHtml(company.name)}</h3><p>${escapeHtml(company.industry)} · ${escapeHtml(company.role)}</p>
    <div class="directory-card-footer"><span>${company.rounds} guide rounds</span><span class="${company.pending ? "pending-label" : ""}">${company.pending ? "Local draft" : "View →"}</span></div>
  </button>`).join("") || `<p>No companies match your search.</p>`;
}

renderCompanies(companies);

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
    startQuiz("Mock test preview", navKey);
    return;
  }
  showView(view, navKey, action === "roadmap" ? "roadmapSteps" : null);
}));

function showView(viewName, navKey = viewName, scrollTarget = null) {
  if (viewName === "companies") filterDirectory();
  document.documentElement.dataset.page = viewName === "welcome" ? "welcome" : "app";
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
  if (scrollTarget) document.querySelector(`#${scrollTarget}`)?.scrollIntoView({behavior:"smooth",block:"start"});
  else window.scrollTo({top:0,behavior:"smooth"});
}

function openCompany(event) {
  const slug = event.currentTarget.dataset.company;
  const company = companies.find(item => item.slug === slug);
  if (!company) return;
  const isBookmarked = getBookmarks().includes(company.slug);
  const rounds = company.process
    ? company.process.split(/\r?\n/).map((text, index) => [text.trim(), "Community shared", "Student-submitted hiring round"]).filter(round => round[0])
    : roundNames.slice(0, company.rounds);
  showView("companyDetail");
  document.querySelector("#companyDetail").innerHTML = `
    <div class="company-detail-header">
      <div class="company-detail-title"><span class="company-logo ${company.className}">${escapeHtml(company.logo)}</span><div><h1>${escapeHtml(company.name)}</h1><p>${escapeHtml(company.role)} · ${escapeHtml(company.status)}</p></div></div>
      <button class="secondary-button" id="bookmarkCompany">${isBookmarked ? "★ Bookmarked" : "☆ Bookmark"}</button>
    </div>
    <p class="data-note">${company.pending ? "Community draft saved in this browser; it has not been submitted to a placement office." : "Sample preparation guide. Hiring rounds can differ by role, year and location; check the current official recruiter or campus placement notice."}</p>
    <div class="detail-tabs"><button class="detail-tab active" data-tab="process">Hiring process</button><button class="detail-tab" data-tab="questions">Interview questions</button><button class="detail-tab" data-tab="resources">Resources</button></div>
    <div id="companyTabContent"></div>`;
  renderCompanyTab(company, "process", rounds);
  document.querySelectorAll(".detail-tab").forEach(tab => tab.addEventListener("click", () => {
    document.querySelectorAll(".detail-tab").forEach(item => item.classList.remove("active"));
    tab.classList.add("active");
    renderCompanyTab(company, tab.dataset.tab, rounds);
  }));
  document.querySelector("#bookmarkCompany").addEventListener("click", event => {
    const bookmarks = getBookmarks();
    const next = bookmarks.includes(company.slug) ? bookmarks.filter(slugValue => slugValue !== company.slug) : [...bookmarks, company.slug];
    localStorage.setItem("placecraft-bookmarks", JSON.stringify(next));
    event.currentTarget.textContent = next.includes(company.slug) ? "★ Bookmarked" : "☆ Bookmark";
  });
}

function getBookmarks() {
  return JSON.parse(localStorage.getItem("placecraft-bookmarks") || "[]");
}

function renderCompanyTab(company, tabName, rounds) {
  const container = document.querySelector("#companyTabContent");
  if (tabName === "process") {
    container.innerHTML = `<div class="detail-layout">
      <section class="panel timeline">${rounds.map((round,index) => `<article class="timeline-item"><span class="timeline-number">${index+1}</span><div class="timeline-content"><div class="round-tags"><span class="tag">${escapeHtml(round[1])}</span></div><h3>${escapeHtml(round[0])}</h3><p>${escapeHtml(round[2])}</p></div></article>`).join("")}</section>
      <aside class="panel round-detail"><h3>Preparation plan</h3><ul><li>Practise coding questions</li><li>Review core CS concepts</li><li>Try a short mock preview</li><li>Reflect on interview experiences</li></ul><button class="primary-button" id="prepareCompany">Start preparation</button></aside>
    </div>`;
    document.querySelector("#prepareCompany").addEventListener("click", () => showView("practice"));
  } else if (tabName === "questions") {
    container.innerHTML = `<section class="panel question-list"><p class="eyebrow">${escapeHtml(company.name)} practice</p><h2>Common interview topics</h2>
      <button class="topic-row" data-start-practice><strong>Arrays, strings & hashing</strong><span>Easy–Medium · Practice →</span></button>
      <button class="topic-row" data-start-practice><strong>Trees, graphs & traversal</strong><span>Medium · Practice →</span></button>
      <button class="topic-row" data-start-practice><strong>Problem solving & complexity</strong><span>All levels · Practice →</span></button></section>`;
    container.querySelectorAll("[data-start-practice]").forEach(button => button.addEventListener("click", () => startQuiz("Company practice")));
  } else {
    container.innerHTML = `<section class="panel resource-list"><p class="eyebrow">Preparation resources</p><h2>Build your study plan</h2>
      <div class="topic-row"><strong>Review the hiring rounds</strong><span>${rounds.length} rounds mapped</span></div>
      <div class="topic-row"><strong>Try a short mock preview</strong><button class="text-button" id="resourceMock">Start →</button></div>
      <div class="topic-row"><strong>Practice your weaker topics</strong><button class="text-button" id="resourcePractice">Start →</button></div></section>`;
    document.querySelector("#resourceMock").addEventListener("click", () => startQuiz("Mock test"));
    document.querySelector("#resourcePractice").addEventListener("click", () => startQuiz("Topic practice"));
  }
}

document.addEventListener("click", event => {
  const card = event.target.closest("[data-company]");
  if (card) openCompany({currentTarget:card});
});

const modal = document.querySelector("#companyModal");
["#addCompanyButton","#addCompanyButton2"].forEach(id => document.querySelector(id)?.addEventListener("click", () => modal.classList.add("open")));
["#closeModal","#cancelModal"].forEach(id => document.querySelector(id).addEventListener("click", () => modal.classList.remove("open")));
modal.addEventListener("click", event => { if(event.target === modal) modal.classList.remove("open"); });
document.querySelector("#companyForm").addEventListener("submit", event => {
  event.preventDefault();
  const values = new FormData(event.currentTarget);
  const name = values.get("company").trim();
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (companies.some(company => company.name.toLowerCase() === name.toLowerCase())) {
    showToast("That company is already in the directory");
    return;
  }
  const process = values.get("process").trim();
  const company = {
    name,
    slug,
    logo: name.charAt(0).toUpperCase(),
    className: "accenture",
    industry: "Community",
    role: values.get("role").trim(),
    rounds: process.split(/\r?\n/).filter(round => round.trim()).length,
    process,
    status: values.get("type") + " · " + (values.get("date") || "Date not set"),
    pending: true,
  };
  companies.push(company);
  const pendingCompanies = companies.filter(item => item.pending);
  localStorage.setItem("placecraft-companies", JSON.stringify(pendingCompanies));
  modal.classList.remove("open");
  event.currentTarget.reset();
  renderCompanies(companies);
  showToast(`${name} saved as a local draft`);
});

document.querySelector("#companySearch").addEventListener("input", event => filterDirectory());
document.querySelector("#industryFilter").addEventListener("change", () => filterDirectory());
document.querySelector("#guideFilter").addEventListener("change", () => filterDirectory());
function filterDirectory() {
  const term = document.querySelector("#companySearch").value.toLowerCase();
  const industry = document.querySelector("#industryFilter").value;
  const guideFilter = document.querySelector("#guideFilter").value;
  const bookmarks = getBookmarks();
  renderCompanyDirectory(companies.filter(company => {
    const matchesText = `${company.name} ${company.role}`.toLowerCase().includes(term);
    const matchesIndustry = !industry || company.industry === industry;
    const matchesType = guideFilter === "all" ||
      (guideFilter === "bookmarked" && bookmarks.includes(company.slug)) ||
      (guideFilter === "community" && company.pending);
    return matchesText && matchesIndustry && matchesType;
  }));
}

document.querySelector("#globalSearch").addEventListener("keydown", event => {
  if(event.key === "Enter") { showView("companies"); document.querySelector("#companySearch").value = event.currentTarget.value; filterDirectory(); }
});
document.addEventListener("keydown", event => { if(event.key === "/" && document.activeElement.tagName !== "INPUT") { event.preventDefault(); document.querySelector("#globalSearch").focus(); } });

document.querySelector("#menuButton").addEventListener("click", () => document.querySelector("#sidebar").classList.toggle("open"));
document.querySelector("#backToCompanies").addEventListener("click", () => showView("companies"));

const roadmapKey = "placecraft-roadmap";
function renderRoadmap() {
  const completedSteps = JSON.parse(localStorage.getItem(roadmapKey) || "[]");
  document.querySelectorAll("[data-roadmap-step]").forEach(button => {
    const completed = completedSteps.includes(Number(button.dataset.roadmapStep));
    button.classList.toggle("completed", completed);
    button.setAttribute("aria-pressed", String(completed));
  });
  document.querySelector("#roadmapProgress").textContent = completedSteps.length;
  document.querySelector("#roadmapProgressBar").style.width = `${completedSteps.length * 25}%`;
}

document.querySelectorAll("[data-roadmap-step]").forEach(button => {
  button.addEventListener("click", () => {
    const step = Number(button.dataset.roadmapStep);
    const completed = JSON.parse(localStorage.getItem(roadmapKey) || "[]");
    const updated = completed.includes(step) ? completed.filter(item => item !== step) : [...completed, step];
    localStorage.setItem(roadmapKey, JSON.stringify(updated));
    renderRoadmap();
  });
});
renderRoadmap();

const topicRows = [
  ["Data Structures","72%"],["Algorithms","68%"],["Operating Systems","61%"],["DBMS","74%"],["System Design","55%"],["Aptitude","81%"],
];
document.querySelector("#topicList").innerHTML = topicRows.map(([name,score]) => `<button class="topic-row" data-topic="${escapeHtml(name)}"><strong>${escapeHtml(name)}</strong><span>${score} accuracy · Practice →</span></button>`).join("");
const mastery = [["Data Structures",82],["Algorithms",76],["DBMS",74],["Operating Systems",61],["System Design",55],["Aptitude",81]];
document.querySelector("#masteryList").innerHTML = mastery.map(([name,score]) => `<div class="mastery-row"><strong>${name}</strong><div class="mastery-bar"><span style="width:${score}%"></span></div><span>${score}%</span></div>`).join("");
document.querySelector("#downloadReport").addEventListener("click", () => {
  const rows = [["Topic","Sample mastery score (%)"], ...mastery];
  const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const downloadUrl = URL.createObjectURL(new Blob([csv], {type:"text/csv;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = "placecraft-sample-performance.csv";
  link.click();
  URL.revokeObjectURL(downloadUrl);
  showToast("Sample performance report exported");
});

const practiceQuestions = [
  { prompt:"Which data structure is best suited for checking whether a value has been seen before in constant average time?", options:["Linked list","Hash set","Binary tree without balancing","Queue"], answer:1, explanation:"A hash set provides average O(1) membership checks." },
  { prompt:"What is the time complexity of binary search on a sorted array?", options:["O(1)","O(log n)","O(n)","O(n log n)"], answer:1, explanation:"Each step halves the remaining search interval." },
  { prompt:"Which operating-system mechanism allows a process to wait until an event occurs?", options:["Busy waiting only","Blocking","Compilation","Paging"], answer:1, explanation:"A blocked process yields the CPU until the event it needs is available." },
];
let quizIndex = 0;
let quizCorrect = 0;
let selectedAnswer = null;
let quizAnswered = false;

function startQuiz(mode, navKey = "practice") {
  quizIndex = 0;
  quizCorrect = 0;
  document.querySelector("#quizMode").textContent = mode;
  document.querySelector("#quizPanel").hidden = false;
  showView("practice", navKey);
  renderQuizQuestion();
  document.querySelector("#quizPanel").scrollIntoView({behavior:"smooth",block:"start"});
}

function renderQuizQuestion() {
  const question = practiceQuestions[quizIndex];
  selectedAnswer = null;
  quizAnswered = false;
  document.querySelector("#quizTitle").textContent = `Question ${quizIndex + 1} of ${practiceQuestions.length}`;
  document.querySelector("#quizProgress").textContent = `${quizIndex + 1} / ${practiceQuestions.length}`;
  document.querySelector("#quizQuestion").textContent = question.prompt;
  document.querySelector("#quizFeedback").textContent = "";
  document.querySelector("#quizFeedback").classList.remove("incorrect");
  document.querySelector("#checkAnswer").hidden = false;
  document.querySelector("#checkAnswer").disabled = true;
  document.querySelector("#nextQuestion").hidden = true;
  document.querySelector("#quizOptions").innerHTML = question.options.map((option,index) =>
    `<button class="quiz-choice" data-answer="${index}"><span>${String.fromCharCode(65 + index)}.</span>${escapeHtml(option)}</button>`
  ).join("");
  document.querySelectorAll(".quiz-choice").forEach(button => button.addEventListener("click", () => {
    if (quizAnswered) return;
    selectedAnswer = Number(button.dataset.answer);
    document.querySelectorAll(".quiz-choice").forEach(choice => choice.classList.toggle("selected", choice === button));
    document.querySelector("#checkAnswer").disabled = false;
  }));
}

document.querySelector("#checkAnswer").addEventListener("click", () => {
  if (selectedAnswer === null || quizAnswered) return;
  quizAnswered = true;
  const question = practiceQuestions[quizIndex];
  const correct = selectedAnswer === question.answer;
  if (correct) quizCorrect += 1;
  document.querySelectorAll(".quiz-choice").forEach(button => {
    const answerIndex = Number(button.dataset.answer);
    if (answerIndex === question.answer) button.classList.add("correct");
    else if (answerIndex === selectedAnswer) button.classList.add("incorrect");
  });
  const feedback = document.querySelector("#quizFeedback");
  feedback.textContent = `${correct ? "Correct." : "Not quite."} ${question.explanation}`;
  feedback.classList.toggle("incorrect", !correct);
  document.querySelector("#checkAnswer").hidden = true;
  document.querySelector("#nextQuestion").hidden = false;
});

document.querySelector("#nextQuestion").addEventListener("click", () => {
  quizIndex += 1;
  if (quizIndex < practiceQuestions.length) {
    renderQuizQuestion();
    return;
  }
  document.querySelector("#quizTitle").textContent = "Session complete";
  document.querySelector("#quizQuestion").textContent = `You answered ${quizCorrect} of ${practiceQuestions.length} questions correctly.`;
  document.querySelector("#quizOptions").innerHTML = "";
  document.querySelector("#quizFeedback").textContent = "Take a moment to review the explanations, then try another topic.";
  document.querySelector("#quizProgress").textContent = "Complete";
  document.querySelector("#checkAnswer").hidden = true;
  document.querySelector("#nextQuestion").hidden = true;
  showToast(`Practice complete: ${quizCorrect}/${practiceQuestions.length} correct`);
});

document.querySelector("#exitQuiz").addEventListener("click", () => {
  document.querySelector("#quizPanel").hidden = true;
});
document.querySelector("#startPractice").addEventListener("click", () => startQuiz("Daily practice set"));
document.querySelector("#startMock").addEventListener("click", () => startQuiz("Mock test preview"));
document.querySelectorAll("[data-topic]").forEach(item => item.addEventListener("click", () => startQuiz(`${item.dataset.topic} practice`)));
function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2500);
}
