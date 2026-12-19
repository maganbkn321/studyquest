
/* ==================================================
   STUDYQUEST - MAIN APPLICATION ENGINE
   Version 1.1
   Added: All Topics Practice
================================================== */

"use strict";

/* ---------- APPLICATION STATE ---------- */

const App = {
  currentExam: null,
  currentSubject: null,
  currentTopic: null,
  questions: [],
  remoteQuestions: [],
  currentIndex: 0,
  answers: {},
  markedForReview: [],
  timer: null,
  timeLeft: 0,
  duration: 0,
  negativeMarking: 0,
  marksPerQuestion: 1,
  lastResult: null,
  isSubmitting: false,
  testMode: "practice",
  friendChallengeCode: null
};

/* ---------- LOCAL STORAGE ---------- */

const STORAGE_KEY = "studyquest_user_data";

function getUserData() {
  const defaultData = {
    xp: 0,
    streak: 0,
    lastStudyDate: null,
    dailyXP: 0,
    dailyDate: null,
    tests: 0,
    totalCorrect: 0
  };

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? { ...defaultData, ...JSON.parse(saved) } : defaultData;
  } catch (error) {
    console.error("User data loading error:", error);
    return defaultData;
  }
}

let userData = getUserData();

function saveUserData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(userData));
  } catch (error) {
    console.error("Could not save user data:", error);
  }
}

/* ---------- DATE HELPERS ---------- */

function getToday() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getYesterday() {
  const date = new Date();
  date.setDate(date.getDate() - 1);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/* ---------- SCREEN MANAGEMENT ---------- */

const SCREEN_IDS = [
  "homeScreen",
  "examScreen",
  "subjectScreen",
  "topicScreen",
  "settingsScreen",
  "quizScreen",
  "resultScreen",
  "profileScreen",
  "leaderboardScreen",
  "adminScreen"
];

function showScreen(screenId) {
  SCREEN_IDS.forEach(id => {
    const screen = document.getElementById(id);

    if (screen) {
      screen.classList.add("hidden");
      screen.classList.remove("active");
    }
  });

  const target = document.getElementById(screenId);

  if (target) {
    target.classList.remove("hidden");
    target.classList.add("active");
  }

  updateNavigation(screenId);

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

function updateNavigation(screenId) {
  const navItems = document.querySelectorAll(".nav-item");

  navItems.forEach(item => item.classList.remove("active"));

  if (screenId === "homeScreen") {
    navItems[0]?.classList.add("active");
  }

  if ([
    "examScreen",
    "subjectScreen",
    "topicScreen",
    "settingsScreen",
    "quizScreen"
  ].includes(screenId)) {
    navItems[1]?.classList.add("active");
  }

  if (screenId === "profileScreen") {
    navItems[2]?.classList.add("active");
  }

  if (screenId === "leaderboardScreen") {
    document.querySelectorAll(".nav-item")[3]?.classList.add("active");
  }

  if (screenId === "adminScreen") {
    document.querySelector(".admin-nav-item")?.classList.add("active");
  }
}

/* ---------- HOME ---------- */

function goHome() {
  if (App.timer) {
    clearInterval(App.timer);
    App.timer = null;
  }

  updateDashboard();
  showScreen("homeScreen");
}

function updateDashboard() {
  const today = getToday();

  if (userData.dailyDate !== today) {
    userData.dailyXP = 0;
    userData.dailyDate = today;
    saveUserData();
  }

  setText("totalXP", userData.xp);
  setText("streakCount", userData.streak + " Days");
  setText("goalText", Math.min(userData.dailyXP, 20) + " / 20 XP");

  const progress = Math.min((userData.dailyXP / 20) * 100, 100);
  setWidth("goalProgress", progress + "%");

  const challengeDone = localStorage.getItem("studyquest_daily_challenge_date") === today;
  const challengeButton = document.getElementById("dailyChallengeButton");
  const challengeStatus = document.getElementById("dailyChallengeStatus");
  if (challengeDone) {
    if (challengeButton) { challengeButton.textContent = "Completed ✓"; challengeButton.disabled = true; }
    if (challengeStatus) challengeStatus.textContent = "आज का Daily Challenge पूरा हो गया! कल फिर आएँ।";
  } else {
    if (challengeButton) { challengeButton.textContent = "Start →"; challengeButton.disabled = false; }
    if (challengeStatus) challengeStatus.textContent = "10 questions • 10 minutes • Earn XP.";
  }

  setText("profileXP", userData.xp);
  setText("profileStreak", userData.streak);
  setText("profileTests", userData.tests);
}

/* ---------- EXAM SELECTION ---------- */

function showExams() {
  const container = document.getElementById("examList");
  if (!container) return;

  container.innerHTML = "";

  STUDY_DATA.exams.forEach(exam => {
    const button = document.createElement("button");

    button.innerHTML = `
      <span>
        <strong>${exam.icon} ${escapeHTML(exam.name)}</strong>
        <br>
        <small>${escapeHTML(exam.subtitle)}</small>
      </span>
      <span>→</span>
    `;

    button.addEventListener("click", () => selectExam(exam.name));
    container.appendChild(button);
  });

  showScreen("examScreen");
}

function selectExam(examName) {
  const exam = STUDY_DATA.exams.find(
    item => item.name === examName || item.id === examName
  );

  if (!exam) {
    alert("Exam not found.");
    return;
  }

  App.currentExam = exam;
  showSubjects();
}

/* ---------- SUBJECT SELECTION ---------- */

function showSubjects() {
  if (!App.currentExam) {
    showExams();
    return;
  }

  const container = document.getElementById("subjectList");
  if (!container) return;

  setText("selectedExamName", App.currentExam.name);
  container.innerHTML = "";

  App.currentExam.subjects.forEach(subjectId => {
    const subject = STUDY_DATA.subjects[subjectId];
    if (!subject) return;

    const button = document.createElement("button");

    button.innerHTML = `
      <span>
        <strong>${subject.icon} ${escapeHTML(subject.name)}</strong>
        <br>
        <small>${subject.topics.length} Topics</small>
      </span>
      <span>→</span>
    `;

    button.addEventListener("click", () => selectSubject(subjectId));
    container.appendChild(button);
  });

  showScreen("subjectScreen");
}

function selectSubject(subjectId) {
  const subject = STUDY_DATA.subjects[subjectId];
  if (!subject) return;

  App.currentSubject = subjectId;
  showTopics();
}

/* ---------- TOPIC SELECTION ---------- */

async function loadPublishedQuestions() {
  try {
    const [{ data: subjects, error: subjectError }, { data: rows, error: questionError }] = await Promise.all([
      supabaseClient.from("subjects").select("id,slug").eq("is_active", true),
      supabaseClient.from("questions")
        .select("id,subject_id,topic,question,options,correct_index,explanation,difficulty")
        .eq("is_published", true)
        .order("created_at", { ascending: false })
    ]);

    if (subjectError) throw subjectError;
    if (questionError) throw questionError;

    const subjectKeys = {
      hindi: "hindi",
      english: "english",
      reasoning: "reasoning",
      maths: "mathematics",
      mathematics: "mathematics",
      gk: "general_knowledge",
      general_knowledge: "general_knowledge",
      "rajasthan-gk": "rajasthan_gk",
      rajasthan_gk: "rajasthan_gk",
      science: "science",
      computer: "computer"
    };

    const slugById = new Map((subjects || []).map(s => [Number(s.id), s.slug]));
    App.remoteQuestions = (rows || []).map(q => {
      const slug = slugById.get(Number(q.subject_id));
      const subjectKey = subjectKeys[slug];
      if (!subjectKey || !Array.isArray(q.options) || q.options.length !== 4) return null;

      return {
        id: "db-" + q.id,
        subject: subjectKey,
        topic: q.topic,
        question: q.question,
        options: q.options,
        answer: Number(q.correct_index),
        explanation: q.explanation || "",
        difficulty: q.difficulty || "medium"
      };
    }).filter(Boolean);

    console.log("Published questions loaded:", App.remoteQuestions.length);
    return true;
  } catch (error) {
    console.error("Published questions could not load:", error);
    return false;
  }
}

function getAllQuestions() {
  return [...QUESTIONS, ...(App.remoteQuestions || [])];
}

async function showTopics() {
  if (!App.currentSubject) {
    showSubjects();
    return;
  }

  const subject = STUDY_DATA.subjects[App.currentSubject];
  if (!subject) return;

  const container = document.getElementById("topicList");
  if (!container) return;

  setText("selectedSubjectName", subject.name);
  container.innerHTML = "<p>Loading topics and questions...</p>";

  await loadPublishedQuestions();

  container.innerHTML = "";
  const subjectQuestions = getAllQuestions().filter(q => q.subject === App.currentSubject);
  const topicNames = [...new Set([
    ...subject.topics,
    ...subjectQuestions.map(q => q.topic).filter(Boolean)
  ])];

  // ALL TOPICS PRACTICE OPTION
  if (subjectQuestions.length > 0) {
    const allButton = document.createElement("button");

    allButton.innerHTML = `
      <span>
        <strong>📚 सभी Topics से अभ्यास</strong>
        <br>
        <small>${subjectQuestions.length} Questions Available</small>
      </span>
      <span>→</span>
    `;

    allButton.addEventListener("click", () => selectTopic("all"));
    container.appendChild(allButton);
  }

  // LOCAL + DATABASE TOPICS
  topicNames.forEach(topic => {
    const button = document.createElement("button");
    const available = subjectQuestions.filter(q => q.topic === topic).length;

    button.innerHTML = `
      <span>
        <strong>📖 ${escapeHTML(topic)}</strong>
        <br>
        <small>${available} Questions Available</small>
      </span>
      <span>→</span>
    `;

    button.addEventListener("click", () => selectTopic(topic));
    container.appendChild(button);
  });

  showScreen("topicScreen");
}

function selectTopic(topic) {
  App.currentTopic = topic;

  setText(
    "settingsTopic",
    topic === "all" ? "सभी Topics" : topic
  );

  const available = getAvailableQuestions();
  const countSelect = document.getElementById("questionCount");

  if (countSelect) {
    Array.from(countSelect.options).forEach(option => {
      option.disabled = Number(option.value) > available.length;
    });

    const firstAvailable = Array.from(countSelect.options).find(
      option => !option.disabled && Number(option.value) > 0
    );

    if (firstAvailable) {
      countSelect.value = firstAvailable.value;
    }
  }

  if (available.length === 0) {
    alert("इस Topic के लिए अभी MCQs उपलब्ध नहीं हैं।");
    return;
  }

  showScreen("settingsScreen");
}

/* ---------- QUESTION FILTERING ---------- */

function getAvailableQuestions() {
  return getAllQuestions().filter(question => {
    const sameSubject = question.subject === App.currentSubject;

    if (App.currentTopic === "all") {
      return sameSubject;
    }

    return sameSubject && question.topic === App.currentTopic;
  });
}

function shuffleArray(array) {
  const result = [...array];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}


/* ---------- FRIENDS CHALLENGE ---------- */
function showFriendChallenge() {
  const box = document.getElementById("friendChallengeResults");
  if (box) box.innerHTML = "";
  setFriendChallengeStatus("");
  showScreen("friendChallengeScreen");
}

function setFriendChallengeStatus(message, isError = false) {
  const el = document.getElementById("friendChallengeStatus");
  if (!el) return;
  el.textContent = message;
  el.className = "friend-challenge-status" + (isError ? " error" : "");
}

async function loadFriendChallengeQuestions(ids) {
  const { data, error } = await supabaseClient.from("questions")
    .select("id,subject_id,topic,question,options,correct_index,explanation,difficulty")
    .in("id", ids);
  if (error) throw error;
  const ordered = ids.map(id => data.find(q => Number(q.id) === Number(id))).filter(Boolean);
  if (ordered.length !== ids.length) throw new Error("कुछ सवाल अब उपलब्ध नहीं हैं।");
  const { data: subjects, error: subjectError } = await supabaseClient.from("subjects").select("id,slug").eq("is_active", true);
  if (subjectError) throw subjectError;
  const subjectKeys = {hindi:"hindi",english:"english",reasoning:"reasoning",maths:"mathematics",mathematics:"mathematics",gk:"general_knowledge",general_knowledge:"general_knowledge","rajasthan-gk":"rajasthan_gk",rajasthan_gk:"rajasthan_gk",science:"science",computer:"computer"};
  const slugs = new Map(subjects.map(s => [Number(s.id),s.slug]));
  return ordered.map(q => ({
    id:"db-"+q.id, subject:subjectKeys[slugs.get(Number(q.subject_id))] || "general_knowledge",
    topic:q.topic, question:q.question, options:q.options, answer:Number(q.correct_index),
    explanation:q.explanation || "", difficulty:q.difficulty || "medium"
  }));
}

async function startFriendChallenge(code, ids) {
  const questions = await loadFriendChallengeQuestions(ids);
  App.testMode = "friend";
  App.friendChallengeCode = code;
  App.questions = questions;
  App.currentIndex = 0;
  App.answers = {};
  App.markedForReview = [];
  App.negativeMarking = 0;
  App.marksPerQuestion = 1;
  App.duration = Math.max(5, questions.length) * 60;
  App.timeLeft = App.duration;
  App.lastResult = null;
  App.isSubmitting = false;
  setFriendChallengeStatus("Challenge " + code + " शुरू हो रहा है...");
  startTimer();
  renderQuestion();
  showScreen("quizScreen");
}

async function createFriendChallenge() {
  const button = document.getElementById("createFriendChallengeBtn");
  const count = Number(document.getElementById("friendQuestionCount").value);
  button.disabled = true;
  setFriendChallengeStatus("Challenge बनाया जा रहा है...");
  try {
    const { data, error } = await supabaseClient.rpc("create_friend_challenge", {p_question_count:count});
    if (error) throw error;
    const codeBox = document.getElementById("createdFriendCode");
    codeBox.innerHTML = "";
    codeBox.classList.remove("hidden");

    const codeTitle = document.createElement("div");
    codeTitle.textContent = "आपका Challenge Code";
    codeTitle.className = "friend-code-title";
    const codeValue = document.createElement("div");
    codeValue.textContent = data.code;
    codeValue.className = "friend-code-value";
    codeBox.append(codeTitle, codeValue);

    const inviteText = "StudyQuest पर मेरे साथ Friends Challenge खेलो! 😎\n\nवेबसाइट खोलो: https://maganbkn321.github.io/studyquest/\nFriends Challenge → Join Challenge में यह code डालो: " + data.code + "\n\nचलो देखते हैं किसका score ज्यादा आता है! 🏆";
    const shareRow = document.createElement("div");
    shareRow.className = "friend-share-actions";

    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.className = "secondary-btn";
    copyButton.textContent = "📋 Copy Invite";
    copyButton.onclick = async () => {
      try {
        await navigator.clipboard.writeText(inviteText);
        copyButton.textContent = "✓ Copied!";
      } catch (copyError) {
        const temp = document.createElement("textarea");
        temp.value = inviteText;
        document.body.appendChild(temp);
        temp.select();
        const copied = document.execCommand("copy");
        temp.remove();
        copyButton.textContent = copied ? "✓ Copied!" : "Copy नहीं हुआ";
      }
    };

    const whatsappLink = document.createElement("a");
    whatsappLink.className = "whatsapp-share-btn";
    whatsappLink.textContent = "WhatsApp पर भेजें";
    whatsappLink.href = "https://wa.me/?text=" + encodeURIComponent(inviteText);
    whatsappLink.target = "_blank";
    whatsappLink.rel = "noopener";

    shareRow.append(copyButton, whatsappLink);
    codeBox.appendChild(shareRow);

    const ids = data.question_ids;
    const start = document.createElement("button");
    start.className = "primary-btn full-btn";
    start.textContent = "Start My Challenge";
    start.onclick = () => startFriendChallenge(data.code, ids).catch(e => setFriendChallengeStatus(e.message,true));
    codeBox.appendChild(start);
    setFriendChallengeStatus("Code तैयार है! दोस्त के join करने के बाद test शुरू करें।");
  } catch (error) {
    setFriendChallengeStatus(error.message || "Challenge नहीं बन पाया।", true);
  } finally {
    button.disabled = false;
  }
}

async function joinFriendChallenge() {
  const code = document.getElementById("joinFriendCode").value.trim().toUpperCase();
  if (!/^[A-F0-9]{6}$/.test(code)) {
    setFriendChallengeStatus("कृपया 6 अक्षर का सही code डालें।", true);
    return;
  }
  setFriendChallengeStatus("Challenge खोज रहे हैं...");
  try {
    const { data, error } = await supabaseClient.rpc("join_friend_challenge", {p_code:code});
    if (error) throw error;
    await startFriendChallenge(data.code, data.question_ids);
  } catch (error) {
    setFriendChallengeStatus(error.message || "Join नहीं हो पाया।", true);
  }
}

async function loadFriendChallengeResults(code) {
  const { data, error } = await supabaseClient.rpc("get_friend_challenge_results", {p_code:code});
  if (error) throw error;
  const box = document.getElementById("friendChallengeResults");
  box.innerHTML = "<h3>Challenge " + code + " — Scoreboard</h3>";
  (data.results || []).forEach((player,index) => {
    const row = document.createElement("div");
    row.className = "friend-result-row";
    const name = document.createElement("strong");
    name.textContent = (index+1) + ". " + player.username;
    const score = document.createElement("span");
    score.textContent = player.submitted ? player.score + " / " + player.total : "अभी खेला नहीं";
    row.append(name,score);
    box.appendChild(row);
  });
}



function beginTest() {
  App.testMode = "practice";
  const available = getAvailableQuestions();

  if (available.length === 0) {
    alert("इस Topic में कोई Question नहीं है।");
    return;
  }

  const questionCountElement = document.getElementById("questionCount");
  const durationElement = document.getElementById("testDuration");
  const negativeElement = document.getElementById("negativeMarking");

  if (!questionCountElement || !durationElement || !negativeElement) {
    alert("Test Settings में कोई जरूरी विकल्प नहीं मिला।");
    return;
  }

  const requestedCount = Number(questionCountElement.value);
  const minutes = Number(durationElement.value);

  App.negativeMarking = Number(negativeElement.value);
  App.marksPerQuestion = 1;

  if (
    !Number.isFinite(requestedCount) ||
    requestedCount <= 0 ||
    !Number.isFinite(minutes) ||
    minutes <= 0
  ) {
    alert("कृपया सही Test Settings चुनें।");
    return;
  }

  App.questions = shuffleArray(available).slice(0, requestedCount);

  App.currentIndex = 0;
  App.answers = {};
  App.markedForReview = [];

  App.duration = minutes * 60;
  App.timeLeft = App.duration;
  App.lastResult = null;
  App.isSubmitting = false;

  startTimer();
  renderQuestion();
  showScreen("quizScreen");
}


/* ---------- FULL MOCK TEST ---------- */

async function startFullMockTest() {
  const button = document.getElementById("fullMockTestButton");
  if (button) button.disabled = true;
  try {
    const loaded = await loadPublishedQuestions();
    if (!loaded) throw new Error("Questions load नहीं हुए। Internet जाँचें और फिर कोशिश करें।");

    const all = getAllQuestions();
    const subjects = [
      "hindi", "english", "reasoning", "mathematics",
      "general_knowledge", "rajasthan_gk", "science", "computer"
    ];

    // पहले हर विषय से 6 प्रश्न, फिर बाकी 2 स्थान उपलब्ध प्रश्नों से।
    const selected = [];
    subjects.forEach(subject => {
      const pool = shuffleArray(all.filter(q => q.subject === subject));
      selected.push(...pool.slice(0, 6));
    });

    const selectedIds = new Set(selected.map(q => String(q.id)));
    const remaining = shuffleArray(all.filter(q => !selectedIds.has(String(q.id))));
    selected.push(...remaining.slice(0, Math.max(0, 50 - selected.length)));

    if (selected.length < 50) {
      throw new Error("50 प्रश्न उपलब्ध नहीं हैं। पहले Question Bank बढ़ाएँ।");
    }

    App.testMode = "mock";
    App.questions = shuffleArray(selected).slice(0, 50);
    App.currentIndex = 0;
    App.answers = {};
    App.markedForReview = [];
    App.marksPerQuestion = 2;
    App.negativeMarking = 2 / 3;
    App.duration = 60 * 60;
    App.timeLeft = App.duration;
    App.lastResult = null;
    App.isSubmitting = false;

    startTimer();
    renderQuestion();
    showScreen("quizScreen");
  } catch (error) {
    alert(error.message || "Mock Test शुरू नहीं हो पाया।");
  } finally {
    if (button) button.disabled = false;
  }
}

/* ---------- DAILY CHALLENGE ---------- */

async function startDailyChallenge() {
  const today = getToday();
  if (localStorage.getItem("studyquest_daily_challenge_date") === today) {
    alert("आज का Daily Challenge आप पूरा कर चुके हैं। कल नया Challenge मिलेगा!");
    updateDashboard();
    return;
  }

  const loaded = await loadPublishedQuestions();
  if (!loaded) {
    alert("Questions load नहीं हो पाए। Internet जाँचकर फिर कोशिश करें।");
    return;
  }

  const available = getAllQuestions();
  if (available.length < 1) {
    alert("अभी Daily Challenge के लिए प्रश्न उपलब्ध नहीं हैं।");
    return;
  }

  App.testMode = "daily";
  App.questions = shuffleArray(available).slice(0, Math.min(10, available.length));
  App.currentIndex = 0;
  App.answers = {};
  App.markedForReview = [];
  App.negativeMarking = 0;
  App.marksPerQuestion = 1;
  App.duration = 10 * 60;
  App.timeLeft = App.duration;
  App.lastResult = null;
  App.isSubmitting = false;

  startTimer();
  renderQuestion();
  showScreen("quizScreen");
}

/* ---------- TIMER ---------- */

function startTimer() {
  if (App.timer) clearInterval(App.timer);

  updateTimerDisplay();

  App.timer = setInterval(() => {
    App.timeLeft--;
    updateTimerDisplay();

    if (App.timeLeft <= 0) {
      clearInterval(App.timer);
      App.timer = null;

      alert("समय समाप्त! आपका Test Submit हो रहा है।");
      submitTest(true);
    }
  }, 1000);
}

function updateTimerDisplay() {
  const minutes = Math.floor(App.timeLeft / 60);
  const seconds = App.timeLeft % 60;

  const display =
    String(minutes).padStart(2, "0") +
    ":" +
    String(seconds).padStart(2, "0");

  setText("timer", display);
}

/* ---------- RENDER QUESTION ---------- */

function renderQuestion() {
  const question = App.questions[App.currentIndex];
  if (!question) return;

  setText(
    "questionNumber",
    `Question ${App.currentIndex + 1} / ${App.questions.length}`
  );

  setText(
    "answeredCount",
    Object.keys(App.answers).length + " Answered"
  );

  setText("questionText", question.question);

  const subject = STUDY_DATA.subjects[question.subject];

  setText(
    "quizSubject",
    subject ? subject.name : question.subject
  );

  const progress =
    ((App.currentIndex + 1) / App.questions.length) * 100;

  setWidth("quizProgress", progress + "%");

  const optionsContainer = document.getElementById("optionsList");
  if (!optionsContainer) return;

  optionsContainer.innerHTML = "";

  question.options.forEach((option, index) => {
    const button = document.createElement("button");

    button.textContent =
      String.fromCharCode(65 + index) + ". " + option;

    const selected = App.answers[App.currentIndex];

    if (selected === index) {
      button.classList.add("selected");
    }

    if (selected !== undefined) {
      button.disabled = true;

      if (index === question.answer) {
        button.classList.add("correct");
      }

      if (index === selected && selected !== question.answer) {
        button.classList.add("wrong");
      }
    }

    button.addEventListener("click", () => selectAnswer(index));
    optionsContainer.appendChild(button);
  });

  const explanation = document.getElementById("explanationBox");

  if (explanation) {
    if (App.answers[App.currentIndex] !== undefined) {
      const selected = App.answers[App.currentIndex];

      explanation.textContent =
        (selected === question.answer ? "✅ सही उत्तर! " : "❌ गलत उत्तर। ") +
        question.explanation;

      explanation.classList.remove("hidden");
    } else {
      explanation.classList.add("hidden");
      explanation.textContent = "";
    }
  }

  const previousButton = document.getElementById("previousBtn");

  if (previousButton) {
    previousButton.disabled = App.currentIndex === 0;
  }

  const nextButton = document.getElementById("nextBtn");

  if (nextButton) {
    nextButton.textContent =
      App.currentIndex === App.questions.length - 1
        ? "Finish →"
        : "Next →";
  }

  const reviewButton = document.getElementById("reviewQuestionBtn");
  if (reviewButton) {
    const marked = App.markedForReview.includes(App.currentIndex);
    reviewButton.textContent = marked ? "★ Marked for Review" : "☆ Mark for Review";
    reviewButton.classList.toggle("marked", marked);
  }

  renderQuestionPalette();
}

function renderQuestionPalette() {
  const palette = document.getElementById("questionPalette");
  if (!palette) return;

  palette.innerHTML = "";
  App.questions.forEach((question, index) => {
    const button = document.createElement("button");
    const answered = App.answers[index] !== undefined;
    const marked = App.markedForReview.includes(index);

    button.type = "button";
    button.className = "palette-question";
    if (answered) button.classList.add("answered");
    if (marked) button.classList.add("review");
    if (index === App.currentIndex) button.classList.add("current");
    button.textContent = String(index + 1);
    button.setAttribute("aria-label", "Question " + (index + 1) +
      (answered ? ", answered" : ", not answered") +
      (marked ? ", marked for review" : ""));
    button.addEventListener("click", () => {
      App.currentIndex = index;
      renderQuestion();
    });
    palette.appendChild(button);
  });
}

function toggleReviewQuestion() {
  const index = App.currentIndex;
  const position = App.markedForReview.indexOf(index);

  if (position >= 0) {
    App.markedForReview.splice(position, 1);
  } else {
    App.markedForReview.push(index);
  }

  renderQuestion();
}

/* ---------- ANSWER SELECTION ---------- */

function selectAnswer(index) {
  const question = App.questions[App.currentIndex];
  if (!question) return;

  if (App.answers[App.currentIndex] !== undefined) return;

  App.answers[App.currentIndex] = index;

  const buttons = document.querySelectorAll("#optionsList button");

  buttons.forEach((button, buttonIndex) => {
    button.disabled = true;

    if (buttonIndex === question.answer) {
      button.classList.add("correct");
    }

    if (buttonIndex === index && index !== question.answer) {
      button.classList.add("wrong");
    }
  });

  const explanation = document.getElementById("explanationBox");

  if (explanation) {
    explanation.textContent =
      (index === question.answer ? "✅ सही उत्तर! " : "❌ गलत उत्तर। ") +
      question.explanation;

    explanation.classList.remove("hidden");
  }

  setText(
    "answeredCount",
    Object.keys(App.answers).length + " Answered"
  );

  renderQuestionPalette();
}

/* ---------- QUESTION NAVIGATION ---------- */

function nextQuestion() {
  if (App.currentIndex < App.questions.length - 1) {
    App.currentIndex++;
    renderQuestion();
  } else {
    submitTest();
  }
}

function previousQuestion() {
  if (App.currentIndex > 0) {
    App.currentIndex--;
    renderQuestion();
  }
}

/* ---------- EXIT CONFIRMATION ---------- */

function confirmExit() {
  const confirmed = confirm(
    "क्या आप Test से बाहर जाना चाहते हैं? आपकी मौजूदा Test Progress समाप्त हो जाएगी।"
  );

  if (!confirmed) return;

  if (App.timer) {
    clearInterval(App.timer);
    App.timer = null;
  }

  showTopics();
}

/* ---------- SUBMIT TEST ---------- */

async function submitTest(autoSubmit = false) {
  if (App.questions.length === 0 || App.isSubmitting) return;

  if (!autoSubmit) {
    const confirmed = confirm("क्या आप अपना Test Submit करना चाहते हैं?");
    if (!confirmed) return;
  }

  App.isSubmitting = true;

  if (App.timer) {
    clearInterval(App.timer);
    App.timer = null;
  }

  let correct = 0;
  let wrong = 0;
  let skipped = 0;

  App.questions.forEach((question, index) => {
    const selected = App.answers[index];

    if (selected === undefined) {
      skipped++;
    } else if (selected === question.answer) {
      correct++;
    } else {
      wrong++;
    }
  });

  const total = App.questions.length;
  const positiveMarks = correct * App.marksPerQuestion;
  const negativeMarks = wrong * App.negativeMarking;
  const score = positiveMarks - negativeMarks;
  const accuracy = total > 0 ? (correct / total) * 100 : 0;
  const earnedXP = correct * 10;
  const timeTakenSeconds = Math.max(0, App.duration - App.timeLeft);
  const subjectNames = {
    hindi: "Hindi", english: "English", reasoning: "Reasoning",
    mathematics: "Mathematics", general_knowledge: "General Knowledge",
    rajasthan_gk: "Rajasthan GK", science: "Science", computer: "Computer"
  };
  const subjectBreakdown = {};
  App.questions.forEach((question, index) => {
    const key = question.subject || "other";
    if (!subjectBreakdown[key]) {
      subjectBreakdown[key] = { name: subjectNames[key] || key, total: 0, correct: 0, wrong: 0, skipped: 0 };
    }
    subjectBreakdown[key].total++;
    if (App.answers[index] === undefined) subjectBreakdown[key].skipped++;
    else if (App.answers[index] === question.answer) subjectBreakdown[key].correct++;
    else subjectBreakdown[key].wrong++;
  });

  App.lastResult = {
    correct, wrong, skipped, total,
    score: Number(score.toFixed(2)),
    accuracy: Number(accuracy.toFixed(1)),
    earnedXP,
    positiveMarks: Number(positiveMarks.toFixed(2)),
    negativeMarks: Number(negativeMarks.toFixed(2)),
    marksPerQuestion: App.marksPerQuestion,
    negativeMarking: App.negativeMarking,
    maxMarks: total * App.marksPerQuestion,
    timeTakenSeconds,
    subjectBreakdown,
    testMode: App.testMode
  };

  if (App.testMode === "friend") {
    try {
      const { data: submitted, error } = await supabaseClient.rpc("submit_friend_challenge", {p_code:App.friendChallengeCode, p_answers:Object.fromEntries(Object.entries(App.answers).map(([index,value]) => [String(Number(index)+1), value]))});
      if (error) throw error;
      App.lastResult = {...App.lastResult, ...submitted, accuracy:Number(((submitted.correct/submitted.total)*100).toFixed(1)), earnedXP:0};
    } catch (error) {
      App.isSubmitting = false;
      alert("Challenge result save नहीं हुआ: " + error.message);
      return;
    }
  } else {
    await saveSubjectAnalytics(App.lastResult);
    await saveTestAttempt(App.lastResult);
  }

  const wasFriendChallenge = App.testMode === "friend";
  if (App.testMode === "daily") {
    localStorage.setItem("studyquest_daily_challenge_date", getToday());
    App.testMode = "practice";
  }

  userData.xp += earnedXP;
  userData.tests++;
  userData.totalCorrect += correct;

  updateStreak(earnedXP);
  saveUserData();

  displayResult(App.lastResult);
  showScreen("resultScreen");
  if (wasFriendChallenge) {
    const status = document.getElementById("resultSaveStatus");
    if (status) status.textContent = "Friends Challenge result saved!";
    App.testMode = "practice";
    loadFriendChallengeResults(App.friendChallengeCode).catch(error => {
      if (status) status.textContent = "Score saved; scoreboard load error: " + error.message;
    });
  }
}

async function saveTestAttempt(result) {
  const status = document.getElementById("resultSaveStatus");
  if (status) status.textContent = "Saving result to your account...";

  try {
    const { data: userData, error: userError } = await supabaseClient.auth.getUser();
    if (userError) throw userError;
    const user = userData?.user;
    if (!user?.id) throw new Error("Login session not found. Please log in again.");

    const { error } = await supabaseClient.from("test_attempts").insert({
      user_id: user.id,
      total_questions: result.total,
      correct_answers: result.correct,
      wrong_answers: result.wrong,
      score: result.score
    });

    if (error) throw error;
    if (status) status.textContent = "☁️ Result saved to your account!";
    return true;
  } catch (error) {
    console.error("Test result save error:", error);
    if (status) status.textContent = "⚠️ Save failed: " + (error.message || "Please try again.");
    return false;
  }
}

/* ---------- STREAK SYSTEM ---------- */

function updateStreak(earnedXP) {
  const today = getToday();
  const yesterday = getYesterday();

  if (userData.lastStudyDate !== today) {
    if (userData.lastStudyDate === yesterday) {
      userData.streak++;
    } else {
      userData.streak = 1;
    }

    userData.lastStudyDate = today;
  }

  if (userData.dailyDate !== today) {
    userData.dailyXP = 0;
    userData.dailyDate = today;
  }

  userData.dailyXP += earnedXP;
}

/* ---------- RESULT DISPLAY ---------- */

function formatResultTime(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(safe / 60);
  const remaining = safe % 60;
  return minutes + " min " + remaining + " sec";
}

function displayResult(result) {
  const resultStatus = document.getElementById("resultSaveStatus");
  if (resultStatus && App.friendChallengeCode && App.testMode === "friend") resultStatus.textContent = "Friends Challenge result saved!";
  else if (resultStatus) resultStatus.textContent = "";
  setText("finalScore", result.score);
  setText("correctCount", result.correct);
  setText("wrongCount", result.wrong);
  setText("skippedCount", result.skipped);
  setText("accuracyValue", result.accuracy + "%");
  setText("earnedXP", result.earnedXP + " XP");
  setText("positiveMarksValue", "+" + Number(result.positiveMarks ?? result.correct).toFixed(2));
  setText("negativeMarksValue", "-" + Number(result.negativeMarks ?? 0).toFixed(2));
  setText("maximumMarksValue", Number(result.maxMarks ?? result.total).toFixed(2));
  setText("timeTakenValue", formatResultTime(result.timeTakenSeconds));
  setText("testModeLabel", result.testMode === "mock" ? "Full Mock Test" : result.testMode === "daily" ? "Daily Challenge" : result.testMode === "friend" ? "Friends Challenge" : "Practice Test");

  const breakdown = document.getElementById("subjectBreakdownList");
  if (breakdown) {
    const entries = Object.values(result.subjectBreakdown || {});
    breakdown.innerHTML = entries.length ? entries.map(item => {
      const percent = item.total ? Math.round(item.correct / item.total * 100) : 0;
      return '<div class="subject-result-row"><div class="subject-result-top"><strong>' +
        escapeHTML(item.name) + '</strong><span>' + item.correct + '/' + item.total +
        ' सही (' + percent + '%)</span></div><div class="subject-result-track"><span style="width:' +
        percent + '%"></span></div><small>गलत: ' + item.wrong + ' · छोड़े: ' + item.skipped +
        '</small></div>';
    }).join("") : '<p class="muted">विषयवार जानकारी उपलब्ध नहीं है।</p>';
  }

  renderAnswerReview();
  updateDashboard();
}

/* ---------- ANSWER REVIEW ---------- */

function renderAnswerReview() {
  const container = document.getElementById("answerReviewList");
  if (!container) return;

  if (!App.questions.length) {
    container.innerHTML = '<p class="muted">इस टेस्ट के उत्तर उपलब्ध नहीं हैं।</p>';
    return;
  }

  container.innerHTML = App.questions.map((question, index) => {
    const selected = App.answers[index];
    const correct = Number(question.answer);
    const wasSkipped = selected === undefined;
    const isCorrect = !wasSkipped && selected === correct;
    const status = wasSkipped ? "छोड़ा गया" : isCorrect ? "सही उत्तर" : "गलत उत्तर";
    const statusClass = wasSkipped ? "review-skipped" : isCorrect ? "review-correct" : "review-wrong";
    const options = (question.options || []).map((option, optionIndex) => {
      let optionClass = "";
      if (optionIndex === correct) optionClass = "review-option-correct";
      else if (optionIndex === selected && !isCorrect) optionClass = "review-option-wrong";
      return '<div class="answer-review-option ' + optionClass + '">' +
        String.fromCharCode(65 + optionIndex) + '. ' + escapeHTML(option) +
        (optionIndex === correct ? ' <strong>✓ सही</strong>' : optionIndex === selected ? ' <strong>आपका उत्तर</strong>' : '') +
        '</div>';
    }).join("");

    return '<article class="answer-review-item">' +
      '<div class="answer-review-heading"><strong>प्रश्न ' + (index + 1) + '</strong><span class="' + statusClass + '">' + status + '</span></div>' +
      '<p class="answer-review-question">' + escapeHTML(question.question) + '</p>' +
      '<div class="answer-review-options">' + options + '</div>' +
      '<p class="answer-review-explanation"><strong>व्याख्या:</strong> ' + escapeHTML(question.explanation || "इस प्रश्न की व्याख्या उपलब्ध नहीं है।") + '</p>' +
      '</article>';
  }).join("");
}

function toggleAnswerReview() {
  const list = document.getElementById("answerReviewList");
  const button = document.getElementById("answerReviewToggle");
  if (!list || !button) return;
  const willShow = list.classList.contains("hidden");
  list.classList.toggle("hidden", !willShow);
  button.textContent = willShow ? "🙈 उत्तर छिपाएँ" : "📖 सभी उत्तर और Explanation देखें";
}

/* ---------- RESTART TEST ---------- */

function restartTest() {
  if (App.friendChallengeCode) { App.friendChallengeCode = null; }
  if (App.testMode === "mock") {
    startFullMockTest();
    return;
  }
  if (App.testMode === "daily") {
    goHome();
    return;
  }
  if (!App.currentTopic) {
    goHome();
    return;
  }

  beginTest();
}

/* ---------- PROFILE ---------- */

async function showProfile() {
  updateDashboard();
  showScreen("profileScreen");
  await Promise.all([loadTestHistory(), loadPerformanceDashboard()]);
}

async function getAnalyticsStorageKey() {
  const { data, error } = await supabaseClient.auth.getUser();
  if (error) throw error;
  if (!data?.user?.id) throw new Error("Login session not found.");
  return "studyquest_subject_analytics_" + data.user.id;
}

async function saveSubjectAnalytics(result) {
  try {
    const key = await getAnalyticsStorageKey();
    const saved = JSON.parse(localStorage.getItem(key) || "{}");
    Object.entries(result.subjectBreakdown || {}).forEach(([subject, item]) => {
      if (!saved[subject]) saved[subject] = {name:item.name, tests:0, total:0, correct:0};
      saved[subject].tests += 1;
      saved[subject].total += Number(item.total || 0);
      saved[subject].correct += Number(item.correct || 0);
      saved[subject].name = item.name || saved[subject].name;
    });
    localStorage.setItem(key, JSON.stringify(saved));
  } catch (error) {
    console.warn("Subject analytics could not be saved:", error);
  }
}

async function loadPerformanceDashboard() {
  const totalEl = document.getElementById("analyticsTotalTests");
  const correctEl = document.getElementById("analyticsCorrect");
  const accuracyEl = document.getElementById("analyticsAccuracy");
  const trendEl = document.getElementById("analyticsTrend");
  const subjectEl = document.getElementById("analyticsSubjectList");
  if (!totalEl || !subjectEl) return;

  totalEl.textContent = correctEl.textContent = accuracyEl.textContent = trendEl.textContent = "…";
  subjectEl.innerHTML = '<p class="muted">Analytics लोड हो रहा है...</p>';

  try {
    const { data: authData, error: authError } = await supabaseClient.auth.getUser();
    if (authError) throw authError;
    const user = authData?.user;
    if (!user?.id) throw new Error("Login session not found.");

    const { data: attempts, error } = await supabaseClient.from("test_attempts")
      .select("total_questions,correct_answers,wrong_answers,score,completed_at")
      .eq("user_id", user.id)
      .order("completed_at", {ascending:false})
      .limit(100);
    if (error) throw error;

    const rows = attempts || [];
    const totalQuestions = rows.reduce((sum,row) => sum + Number(row.total_questions || 0), 0);
    const totalCorrect = rows.reduce((sum,row) => sum + Number(row.correct_answers || 0), 0);
    const accuracy = totalQuestions ? Math.round(totalCorrect / totalQuestions * 100) : 0;
    totalEl.textContent = rows.length;
    correctEl.textContent = totalCorrect;
    accuracyEl.textContent = rows.length ? accuracy + "%" : "—";

    if (rows.length >= 2) {
      const recent = rows.slice(0,5);
      const previous = rows.slice(5,10);
      const rate = group => {
        const q = group.reduce((sum,row) => sum + Number(row.total_questions || 0),0);
        const c = group.reduce((sum,row) => sum + Number(row.correct_answers || 0),0);
        return q ? c/q*100 : 0;
      };
      if (previous.length) {
        const difference = Math.round((rate(recent)-rate(previous))*10)/10;
        trendEl.textContent = (difference > 0 ? "+" : "") + difference + "%";
        trendEl.className = difference > 0 ? "trend-positive" : difference < 0 ? "trend-negative" : "";
      } else {
        trendEl.textContent = "और टेस्ट दें";
      }
    } else {
      trendEl.textContent = "और टेस्ट दें";
    }

    // Weekly activity: test days in the last seven local calendar days.
    const today = new Date();
    today.setHours(0,0,0,0);
    const dayKeys = [];
    const dayCounts = {};
    for (let offset = 6; offset >= 0; offset--) {
      const day = new Date(today);
      day.setDate(today.getDate() - offset);
      const key = day.getFullYear() + "-" + String(day.getMonth()+1).padStart(2,"0") + "-" + String(day.getDate()).padStart(2,"0");
      dayKeys.push({key, label:day.toLocaleDateString("en-IN",{weekday:"short"})});
      dayCounts[key] = 0;
    }
    const activeDays = new Set();
    rows.forEach(row => {
      if (!row.completed_at) return;
      const date = new Date(row.completed_at);
      const key = date.getFullYear() + "-" + String(date.getMonth()+1).padStart(2,"0") + "-" + String(date.getDate()).padStart(2,"0");
      activeDays.add(key);
      if (Object.prototype.hasOwnProperty.call(dayCounts,key)) dayCounts[key]++;
    });
    let streak = 0;
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate()-1);
    const keyForDate = date => date.getFullYear() + "-" + String(date.getMonth()+1).padStart(2,"0") + "-" + String(date.getDate()).padStart(2,"0");
    let cursor = activeDays.has(keyForDate(today)) ? new Date(today) : yesterday;
    while (activeDays.has(keyForDate(cursor))) {
      streak++;
      cursor.setDate(cursor.getDate()-1);
    }
    const weeklyTests = dayKeys.reduce((sum,day) => sum + dayCounts[day.key],0);
    const streakEl = document.getElementById("weeklyStudyStreak");
    const activeEl = document.getElementById("weeklyActiveDays");
    const countEl = document.getElementById("weeklyTestCount");
    const chartEl = document.getElementById("weeklyActivityChart");
    if (streakEl) streakEl.textContent = streak + (streak === 1 ? " Day" : " Days");
    if (activeEl) activeEl.textContent = dayKeys.filter(day => dayCounts[day.key] > 0).length + "/7 Days";
    if (countEl) countEl.textContent = weeklyTests + (weeklyTests === 1 ? " Test" : " Tests");
    if (chartEl) {
      const maxCount = Math.max(1,...dayKeys.map(day => dayCounts[day.key]));
      chartEl.innerHTML = dayKeys.map(day =>
        '<div class="weekly-bar-item"><div class="weekly-bar-track"><span style="height:' +
        Math.max(dayCounts[day.key] ? 8 : 0, dayCounts[day.key]/maxCount*100) +
        '%"></span></div><b>' + dayCounts[day.key] + '</b><small>' + day.label + '</small></div>'
      ).join("");
    }

    const key = "studyquest_subject_analytics_" + user.id;
    const subjectStats = JSON.parse(localStorage.getItem(key) || "{}");
    const subjects = Object.values(subjectStats).filter(item => Number(item.total) > 0)
      .map(item => ({...item, accuracy:Math.round(item.correct/item.total*100)}))
      .sort((a,b) => a.accuracy-b.accuracy);

    if (!subjects.length) {
      subjectEl.innerHTML = '<p class="muted">अगले टेस्ट से यहाँ Subject-wise Accuracy दिखेगी।</p>';
    } else {
      subjectEl.innerHTML = subjects.map(item =>
        '<div class="analytics-subject"><div class="analytics-subject-top"><strong>' +
        escapeHTML(item.name) + '</strong><span>' + item.accuracy + '%</span></div>' +
        '<div class="analytics-track"><span style="width:' + item.accuracy + '%"></span></div>' +
        '<small>' + item.correct + '/' + item.total + ' सही · ' + item.tests + ' टेस्ट</small></div>'
      ).join("");
      const weakest = subjects[0];
      const strongest = subjects[subjects.length-1];
      subjectEl.insertAdjacentHTML("beforeend",
        '<p class="analytics-insight">कमज़ोर विषय: <strong>' + escapeHTML(weakest.name) +
        '</strong> · सबसे अच्छा: <strong>' + escapeHTML(strongest.name) + '</strong></p>');
    }
  } catch (error) {
    console.error("Performance dashboard error:", error);
    totalEl.textContent = correctEl.textContent = accuracyEl.textContent = trendEl.textContent = "—";
    subjectEl.innerHTML = '<p class="muted">Analytics नहीं खुल पाया: ' + escapeHTML(error.message || "Refresh करें") + '</p>';
  }
}

async function loadTestHistory() {
  const container = document.getElementById("testHistoryList");
  if (!container) return;
  container.innerHTML = '<p class="muted">Loading your test history...</p>';

  try {
    const { data: userData, error: userError } = await supabaseClient.auth.getUser();
    if (userError) throw userError;
    const user = userData?.user;
    if (!user?.id) throw new Error("Login session not found. Please log in again.");

    const { data, error } = await supabaseClient
      .from("test_attempts")
      .select("id,total_questions,correct_answers,wrong_answers,score,completed_at")
      .eq("user_id", user.id)
      .order("completed_at", { ascending: false })
      .limit(20);

    if (error) throw error;

    if (!data || data.length === 0) {
      container.innerHTML = '<p class="muted">अभी कोई Test History नहीं है। अपना पहला Test दें!</p>';
      return;
    }

    container.innerHTML = data.map(attempt => {
      const date = attempt.completed_at
        ? new Date(attempt.completed_at).toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short"
          })
        : "Date unavailable";

      return `
        <div class="history-item">
          <div class="history-top">
            <strong>📝 Practice Test</strong>
            <span>${escapeHTML(date)}</span>
          </div>
          <div class="history-score">${escapeHTML(attempt.score ?? 0)} Marks</div>
          <div class="history-details">
            <span>✅ ${Number(attempt.correct_answers || 0)} Correct</span>
            <span>❌ ${Number(attempt.wrong_answers || 0)} Wrong</span>
            <span>📋 ${Number(attempt.total_questions || 0)} Total</span>
          </div>
        </div>
      `;
    }).join("");
  } catch (error) {
    console.error("Test history loading error:", error);
    container.innerHTML = '<p class="muted">History error: ' + escapeHTML(error.message || "Please refresh.") + '</p>';
  }
}

/* ---------- SAFE HTML ---------- */

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

/* ---------- DOM HELPERS ---------- */

function setText(id, value) {
  const element = document.getElementById(id);

  if (element) {
    element.textContent = value;
  }
}

function setWidth(id, value) {
  const element = document.getElementById(id);

  if (element) {
    element.style.width = value;
  }
}

/* ---------- INITIALIZATION ---------- */

function initializeStudyQuest() {
  updateDashboard();
  showScreen("homeScreen");

  console.log("StudyQuest initialized successfully!");
}

document.addEventListener("DOMContentLoaded", initializeStudyQuest);

/* ==================================================
   STUDYQUEST APPLICATION ENGINE READY
================================================== */


/* ---------- LEADERBOARD ---------- */
let currentLeaderboardPeriod = "all_time";

async function showLeaderboard() {
  currentLeaderboardPeriod = "all_time";
  showScreen("leaderboardScreen");
  updateLeaderboardTabs();
  await loadLeaderboard();
}

window.changeLeaderboardPeriod = function changeLeaderboardPeriod(period) {
  if (period !== "weekly" && period !== "all_time") return;
  currentLeaderboardPeriod = period;
  updateLeaderboardTabs();
  loadLeaderboard();
};

function updateLeaderboardTabs() {
  document.getElementById("weeklyRankTab")?.classList.toggle("active", currentLeaderboardPeriod === "weekly");
  document.getElementById("allTimeRankTab")?.classList.toggle("active", currentLeaderboardPeriod === "all_time");
}

async function loadLeaderboard() {
  const container = document.getElementById("leaderboardList");
  if (!container) return;
  container.innerHTML = '<p class="muted">Loading leaderboard...</p>';

  try {
    const { data: authData, error: authError } = await supabaseClient.auth.getUser();
    if (authError) throw authError;
    const user = authData?.user;
    if (!user?.id) throw new Error("Please log in to view the leaderboard.");

    const { data: profile } = await supabaseClient.from("profiles").select("username").eq("id", user.id).maybeSingle();
    const myUsername = profile?.username || user.user_metadata?.username || user.email?.split("@")[0];
    const { data, error } = await supabaseClient.rpc("get_leaderboard", { p_period: currentLeaderboardPeriod });
    if (error) throw error;

    if (!data || data.length === 0) {
      container.innerHTML = '<p class="muted">इस अवधि में अभी कोई Test Result नहीं है। Test देकर शुरुआत करें!</p>';
      return;
    }

    const isCurrentUser = row => String(row.username || "").toLowerCase() === String(myUsername || "").toLowerCase();
    const podiumRows = data.filter(row => Number(row.rank) <= 3);
    const otherRows = data.filter(row => Number(row.rank) > 3);
    const podium = podiumRows.map(row => {
      const rank = Number(row.rank);
      const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : "🥉";
      const isMe = isCurrentUser(row);
      return `<div class="podium-card podium-${rank} ${isMe ? "leaderboard-me" : ""}">
        <div class="podium-medal">${medal}</div>
        <strong>${escapeHTML(row.username || "Student")}${isMe ? " (You)" : ""}</strong>
        <div class="podium-marks">${Number(row.total_score).toFixed(2)} <small>Marks</small></div>
        <small>${row.tests_completed} Tests</small>
      </div>`;
    }).join("");
    const ranking = otherRows.map(row => {
      const isMe = isCurrentUser(row);
      return `<div class="leaderboard-item ${isMe ? "leaderboard-me" : ""}">
        <div class="leaderboard-rank">#${row.rank}</div>
        <div class="leaderboard-user"><strong>${escapeHTML(row.username || "Student")}${isMe ? " (You)" : ""}</strong><small>${row.tests_completed} Tests · ${row.total_correct} Correct</small></div>
        <div class="leaderboard-score">${Number(row.total_score).toFixed(2)}<small>Marks</small></div>
      </div>`;
    }).join("");
    container.innerHTML = `<div class="leaderboard-podium">${podium}</div>${otherRows.length ? '<h3 class="leaderboard-subtitle">All Rankings</h3>' + ranking : ''}`;
  } catch (error) {
    console.error("Leaderboard loading error:", error);
    container.innerHTML = '<p class="leaderboard-error">Leaderboard load nahi hua: ' + escapeHTML(error.message || "Unknown error") + '</p>';
  }
}
