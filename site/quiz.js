// Edit these five sample questions. `answer` must exactly match one option.
const QUIZ_QUESTIONS = [
  {
    question: 'What is the big moment about?',
    options: ['A proposal 💍', 'A holiday', 'An exam'],
    answer: 'A proposal 💍'
  },
  {
    question: 'What does “Haan” mean?',
    options: ['Maybe', 'Yes', 'No'],
    answer: 'Yes'
  },
  {
    question: 'Who gets the final say?',
    options: ['The internet', 'The DJ', 'Her'],
    answer: 'Her'
  },
  {
    question: 'What should he bring for the big moment?',
    options: ['A laptop', 'A ring 💍', 'An umbrella'],
    answer: 'A ring 💍'
  },
  {
    question: 'What helps him most?',
    options: ['Courage and kind wishes ❤️', 'Spam', 'A lecture'],
    answer: 'Courage and kind wishes ❤️'
  }
];

let quizIndex = 0, quizScore = 0, quizAnswered = false, quizEls = null;
const quizById = id => document.getElementById(id);

function quizQuestionsValid() {
  return QUIZ_QUESTIONS.length > 0 && QUIZ_QUESTIONS.every(q =>
    q && typeof q.question === 'string' && q.question.trim() &&
    Array.isArray(q.options) && q.options.length > 1 &&
    q.options.every(option => typeof option === 'string' && option.trim()) &&
    q.options.includes(q.answer)
  );
}

function showQuizQuestion() {
  const q = QUIZ_QUESTIONS[quizIndex];
  quizAnswered = false;
  quizEls.progress.textContent = `Question ${quizIndex + 1} of ${QUIZ_QUESTIONS.length}`;
  quizEls.score.textContent = `Score: ${quizScore}`;
  quizEls.progressBar.setAttribute('aria-valuenow', String(quizIndex));
  quizEls.bar.style.width = `${quizIndex / QUIZ_QUESTIONS.length * 100}%`;
  quizEls.title.textContent = q.question;
  quizEls.feedback.textContent = '';
  quizEls.feedback.className = 'quiz-feedback';
  quizEls.next.hidden = true;
  quizEls.restart.hidden = true;
  quizEls.options.replaceChildren(...q.options.map((option, choice) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quiz-option';
    button.textContent = option;
    button.addEventListener('click', () => answerQuizQuestion(choice));
    return button;
  }));
}

function answerQuizQuestion(choice) {
  if (quizAnswered) return;
  quizAnswered = true;
  const q = QUIZ_QUESTIONS[quizIndex], correct = q.options[choice] === q.answer;
  if (correct) quizScore += 1;
  const buttons = [...quizEls.options.querySelectorAll('button')];
  buttons.forEach((button, index) => {
    button.disabled = true;
    if (q.options[index] === q.answer) button.classList.add('correct');
    if (index === choice && !correct) button.classList.add('wrong');
  });
  quizEls.score.textContent = `Score: ${quizScore}`;
  quizEls.progressBar.setAttribute('aria-valuenow', String(quizIndex + 1));
  quizEls.bar.style.width = `${(quizIndex + 1) / QUIZ_QUESTIONS.length * 100}%`;
  quizEls.feedback.textContent = correct ? 'Correct! 💖' : `Not quite. The answer is ${q.answer}.`;
  quizEls.feedback.className = `quiz-feedback ${correct ? 'good' : 'bad'}`;
  quizEls.next.textContent = quizIndex === QUIZ_QUESTIONS.length - 1 ? 'See my score →' : 'Next question →';
  quizEls.next.hidden = false;
  quizEls.next.focus();
}

function showQuizResult() {
  const total = QUIZ_QUESTIONS.length;
  quizEls.progress.textContent = 'Quiz complete';
  quizEls.score.textContent = `Score: ${quizScore}/${total}`;
  quizEls.progressBar.setAttribute('aria-valuenow', String(total));
  quizEls.bar.style.width = '100%';
  quizEls.title.textContent = `You scored ${quizScore} out of ${total}!`;
  quizEls.options.replaceChildren();
  quizEls.feedback.textContent = quizScore === total
    ? 'Perfect score! You know the big day like a pro. 🎉'
    : quizScore >= total * 0.6
      ? 'Lovely work! Play again and try for a perfect score.'
      : 'Every guess is part of the fun. Play again! 💖';
  quizEls.feedback.className = 'quiz-feedback good';
  quizEls.next.hidden = true;
  quizEls.restart.hidden = false;
  quizEls.restart.focus();
}

function nextQuizQuestion() {
  if (!quizAnswered) return;
  if (quizIndex < QUIZ_QUESTIONS.length - 1) {
    quizIndex += 1;
    showQuizQuestion();
  } else showQuizResult();
}

function restartQuiz() {
  quizIndex = 0;
  quizScore = 0;
  showQuizQuestion();
}

function initQuiz() {
  quizEls = {
    progress: quizById('quizProgress'), score: quizById('quizScore'),
    progressBar: quizById('quizProgressBar'), bar: quizById('quizBar'),
    title: quizById('quizTitle'), options: quizById('quizOptions'),
    feedback: quizById('quizFeedback'), next: quizById('quizNext'),
    restart: quizById('quizRestart')
  };
  quizEls.progressBar.setAttribute('aria-valuemax', String(QUIZ_QUESTIONS.length));
  quizEls.next.addEventListener('click', nextQuizQuestion);
  quizEls.restart.addEventListener('click', restartQuiz);
  if (!quizQuestionsValid()) {
    quizEls.progress.textContent = 'Quiz unavailable';
    quizEls.score.textContent = '';
    quizEls.title.textContent = 'Quiz is not ready yet';
    quizEls.feedback.textContent = 'Please check the question list in quiz.js.';
    quizEls.feedback.className = 'quiz-feedback bad';
    quizEls.options.replaceChildren();
    return;
  }
  showQuizQuestion();
}

if (typeof document !== 'undefined') initQuiz();
