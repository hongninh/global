// Quiz data: you can edit/extend freely
const QUESTIONS = [
  {
    id: 1,
    text: "Trong JavaScript, từ khóa nào dùng để khai báo hằng?",
    answers: [
      { id: "a", text: "let" },
      { id: "b", text: "const" },
      { id: "c", text: "var" },
      { id: "d", text: "static" }
    ],
    correctAnswerId: "b"
  },
  {
    id: 2,
    text: "Phương thức nào chuyển chuỗi thành số nguyên?",
    answers: [
      { id: "a", text: "Number.parseInt" },
      { id: "b", text: "String.toInt" },
      { id: "c", text: "JSON.parseInt" },
      { id: "d", text: "Math.parse" }
    ],
    correctAnswerId: "a"
  },
  {
    id: 3,
    text: "Array.prototype.map dùng để làm gì?",
    answers: [
      { id: "a", text: "Lọc phần tử của mảng" },
      { id: "b", text: "Biến đổi từng phần tử thành mảng mới" },
      { id: "c", text: "Tính tổng các phần tử" },
      { id: "d", text: "Sắp xếp mảng tăng dần" }
    ],
    correctAnswerId: "b"
  },
  {
    id: 4,
    text: "DOM là viết tắt của?",
    answers: [
      { id: "a", text: "Document Object Model" },
      { id: "b", text: "Data Object Model" },
      { id: "c", text: "Document Option Mode" },
      { id: "d", text: "Display Object Manager" }
    ],
    correctAnswerId: "a"
  },
  {
    id: 5,
    text: "Toán tử nào kiểm tra cả giá trị và kiểu?",
    answers: [
      { id: "a", text: "==" },
      { id: "b", text: "!=" },
      { id: "c", text: "===" },
      { id: "d", text: "!==" }
    ],
    correctAnswerId: "c"
  }
];

// State
let currentIndex = 0; // index trong QUESTIONS
const selectedAnswerIdByQuestionId = new Map();

// Elements
const quizView = document.getElementById("quiz-view");
const resultView = document.getElementById("result-view");
const questionText = document.getElementById("question-text");
const answersList = document.getElementById("answers-list");
const btnPrev = document.getElementById("btn-prev");
const btnNext = document.getElementById("btn-next");
const btnSubmit = document.getElementById("btn-submit");
const btnRestart = document.getElementById("btn-restart");
const scoreText = document.getElementById("score-text");
const reviewList = document.getElementById("review-list");
const progressBar = document.getElementById("progress-bar");
const progressLabel = document.getElementById("progress-label");

function init() {
  attachEventHandlers();
  renderCurrentQuestion();
  updateProgress();
}

function attachEventHandlers() {
  btnPrev.addEventListener("click", () => navigate(-1));
  btnNext.addEventListener("click", () => navigate(1));
  btnSubmit.addEventListener("click", submitQuiz);
  btnRestart.addEventListener("click", restartQuiz);
}

function navigate(delta) {
  const nextIndex = currentIndex + delta;
  if (nextIndex < 0 || nextIndex >= QUESTIONS.length) return;
  currentIndex = nextIndex;
  renderCurrentQuestion();
  updateProgress();
}

function updateProgress() {
  const total = QUESTIONS.length;
  const current = currentIndex + 1;
  const percent = Math.round((current / total) * 100);
  progressBar.style.width = `${percent}%`;
  progressLabel.textContent = `Câu ${current}/${total}`;
}

function renderCurrentQuestion() {
  const total = QUESTIONS.length;
  const isLast = currentIndex === total - 1;
  const isFirst = currentIndex === 0;
  const q = QUESTIONS[currentIndex];

  questionText.textContent = q.text;
  answersList.innerHTML = "";

  const selectedId = selectedAnswerIdByQuestionId.get(q.id) ?? null;

  q.answers.forEach((ans) => {
    const li = document.createElement("li");
    li.className = "answer";

    const input = document.createElement("input");
    input.type = "radio";
    input.name = `q-${q.id}`;
    input.value = ans.id;
    input.checked = ans.id === selectedId;
    input.id = `q-${q.id}-${ans.id}`;

    const label = document.createElement("label");
    label.setAttribute("for", input.id);
    label.textContent = ans.text;

    input.addEventListener("change", () => {
      selectedAnswerIdByQuestionId.set(q.id, ans.id);
      syncActionButtons();
    });

    li.appendChild(input);
    li.appendChild(label);
    answersList.appendChild(li);
  });

  btnPrev.disabled = isFirst;
  btnNext.hidden = isLast;
  btnSubmit.hidden = !isLast;

  syncActionButtons();
}

function syncActionButtons() {
  const q = QUESTIONS[currentIndex];
  const hasSelected = selectedAnswerIdByQuestionId.has(q.id);
  if (currentIndex === QUESTIONS.length - 1) {
    btnSubmit.disabled = !hasSelected;
  } else {
    btnNext.disabled = !hasSelected;
  }
}

function submitQuiz() {
  const total = QUESTIONS.length;
  let correct = 0;

  QUESTIONS.forEach((q) => {
    const chosen = selectedAnswerIdByQuestionId.get(q.id);
    if (chosen === q.correctAnswerId) correct += 1;
  });

  showResult(correct, total);
}

function showResult(correct, total) {
  // Build review list
  reviewList.innerHTML = "";
  QUESTIONS.forEach((q) => {
    const chosen = selectedAnswerIdByQuestionId.get(q.id);
    const correctAns = q.answers.find((a) => a.id === q.correctAnswerId);
    const chosenAns = q.answers.find((a) => a.id === chosen);

    const wrap = document.createElement("div");
    wrap.className = "review-item";

    const h3 = document.createElement("h3");
    h3.textContent = q.text;

    const p1 = document.createElement("p");
    p1.innerHTML = `Bạn chọn: <strong class="${chosen === q.correctAnswerId ? "ok" : "ng"}">${chosenAns ? chosenAns.text : "(chưa chọn)"}</strong>`;

    const p2 = document.createElement("p");
    p2.innerHTML = `Đáp án đúng: <strong class="ok">${correctAns.text}</strong>`;

    wrap.appendChild(h3);
    wrap.appendChild(p1);
    wrap.appendChild(p2);
    reviewList.appendChild(wrap);
  });

  scoreText.textContent = `Điểm: ${correct}/${total} (${Math.round((correct/total)*100)}%)`;

  quizView.hidden = true;
  resultView.hidden = false;
}

function restartQuiz() {
  selectedAnswerIdByQuestionId.clear();
  currentIndex = 0;
  quizView.hidden = false;
  resultView.hidden = true;
  renderCurrentQuestion();
  updateProgress();
}

// Init on DOM ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
