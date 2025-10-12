// Dữ liệu câu hỏi quiz
const quizData = [
    {
        question: "HTML là viết tắt của gì?",
        answers: [
            "Hyper Text Markup Language",
            "High Tech Modern Language",
            "Home Tool Markup Language",
            "Hyperlinks and Text Markup Language"
        ],
        correct: 0
    },
    {
        question: "JavaScript được tạo ra bởi ai?",
        answers: [
            "James Gosling",
            "Brendan Eich",
            "Guido van Rossum",
            "Dennis Ritchie"
        ],
        correct: 1
    },
    {
        question: "CSS dùng để làm gì?",
        answers: [
            "Tạo cơ sở dữ liệu",
            "Xử lý logic",
            "Trang trí giao diện web",
            "Lập trình server"
        ],
        correct: 2
    },
    {
        question: "Đâu là kiểu dữ liệu trong JavaScript?",
        answers: [
            "String",
            "Boolean",
            "Number",
            "Tất cả đáp án trên"
        ],
        correct: 3
    },
    {
        question: "DOM là viết tắt của gì?",
        answers: [
            "Document Object Model",
            "Data Object Management",
            "Digital Online Media",
            "Document Oriented Methodology"
        ],
        correct: 0
    },
    {
        question: "Cách khai báo biến trong JavaScript ES6?",
        answers: [
            "var",
            "let và const",
            "variable",
            "define"
        ],
        correct: 1
    },
    {
        question: "Thẻ nào dùng để nhúng JavaScript vào HTML?",
        answers: [
            "<javascript>",
            "<js>",
            "<script>",
            "<code>"
        ],
        correct: 2
    },
    {
        question: "addEventListener() dùng để làm gì?",
        answers: [
            "Thêm phần tử mới",
            "Lắng nghe sự kiện",
            "Thêm CSS",
            "Xóa phần tử"
        ],
        correct: 1
    },
    {
        question: "JSON là viết tắt của gì?",
        answers: [
            "JavaScript Object Notation",
            "Java Standard Object Notation",
            "JavaScript Online Network",
            "Java Syntax Object Node"
        ],
        correct: 0
    },
    {
        question: "querySelector() là gì?",
        answers: [
            "Tạo phần tử mới",
            "Chọn phần tử HTML",
            "Xóa phần tử",
            "Thay đổi CSS"
        ],
        correct: 1
    }
];

// Biến trạng thái
let currentQuestion = 0;
let score = 0;
let selectedAnswer = null;

// Lấy các phần tử DOM
const startSection = document.getElementById('quiz-start');
const gameSection = document.getElementById('quiz-game');
const resultSection = document.getElementById('quiz-result');

const startBtn = document.getElementById('start-btn');
const nextBtn = document.getElementById('next-btn');
const restartBtn = document.getElementById('restart-btn');

const questionText = document.getElementById('question-text');
const answersContainer = document.getElementById('answers-container');
const currentQuestionSpan = document.getElementById('current-question');
const totalQuestionCount = document.getElementById('total-question-count');
const progressFill = document.getElementById('progress-fill');

const scoreText = document.getElementById('score-text');
const totalScore = document.getElementById('total-score');
const correctCount = document.getElementById('correct-count');
const wrongCount = document.getElementById('wrong-count');
const percentage = document.getElementById('percentage');
const resultMessage = document.getElementById('result-message');

// Khởi tạo
document.getElementById('total-questions').textContent = quizData.length;
totalQuestionCount.textContent = quizData.length;
totalScore.textContent = quizData.length;

// Event Listeners
startBtn.addEventListener('click', startQuiz);
nextBtn.addEventListener('click', nextQuestion);
restartBtn.addEventListener('click', restartQuiz);

// Bắt đầu quiz
function startQuiz() {
    currentQuestion = 0;
    score = 0;
    selectedAnswer = null;
    
    startSection.classList.remove('active');
    gameSection.classList.add('active');
    
    loadQuestion();
}

// Tải câu hỏi
function loadQuestion() {
    const question = quizData[currentQuestion];
    
    questionText.textContent = question.question;
    currentQuestionSpan.textContent = currentQuestion + 1;
    
    // Cập nhật thanh tiến trình
    const progress = ((currentQuestion + 1) / quizData.length) * 100;
    progressFill.style.width = progress + '%';
    
    // Xóa câu trả lời cũ
    answersContainer.innerHTML = '';
    selectedAnswer = null;
    nextBtn.disabled = true;
    
    // Tạo các nút trả lời
    question.answers.forEach((answer, index) => {
        const button = document.createElement('button');
        button.className = 'answer-btn';
        button.textContent = answer;
        button.addEventListener('click', () => selectAnswer(index));
        answersContainer.appendChild(button);
    });
}

// Chọn đáp án
function selectAnswer(index) {
    if (selectedAnswer !== null) return; // Đã chọn rồi
    
    selectedAnswer = index;
    const question = quizData[currentQuestion];
    const buttons = answersContainer.querySelectorAll('.answer-btn');
    
    // Disable tất cả các nút
    buttons.forEach(btn => btn.classList.add('disabled'));
    
    // Hiển thị đáp án đúng/sai
    if (index === question.correct) {
        buttons[index].classList.add('correct');
        score++;
    } else {
        buttons[index].classList.add('wrong');
        buttons[question.correct].classList.add('correct');
    }
    
    // Cho phép chuyển câu tiếp theo
    nextBtn.disabled = false;
}

// Câu hỏi tiếp theo
function nextQuestion() {
    currentQuestion++;
    
    if (currentQuestion < quizData.length) {
        loadQuestion();
    } else {
        showResult();
    }
}

// Hiển thị kết quả
function showResult() {
    gameSection.classList.remove('active');
    resultSection.classList.add('active');
    
    const wrong = quizData.length - score;
    const percent = Math.round((score / quizData.length) * 100);
    
    scoreText.textContent = score;
    correctCount.textContent = score;
    wrongCount.textContent = wrong;
    percentage.textContent = percent + '%';
    
    // Thông điệp dựa trên điểm số
    if (percent === 100) {
        resultMessage.textContent = '🏆 Xuất sắc! Bạn đã trả lời đúng tất cả!';
    } else if (percent >= 80) {
        resultMessage.textContent = '🌟 Tuyệt vời! Bạn làm rất tốt!';
    } else if (percent >= 60) {
        resultMessage.textContent = '👍 Khá tốt! Hãy cố gắng thêm!';
    } else if (percent >= 40) {
        resultMessage.textContent = '💪 Cần cải thiện thêm!';
    } else {
        resultMessage.textContent = '📚 Hãy học thêm và thử lại!';
    }
}

// Làm lại quiz
function restartQuiz() {
    resultSection.classList.remove('active');
    startSection.classList.add('active');
    
    currentQuestion = 0;
    score = 0;
    selectedAnswer = null;
    progressFill.style.width = '0%';
}
