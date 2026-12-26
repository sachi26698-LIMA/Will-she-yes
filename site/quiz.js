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

const QUIZ_SECONDS = 20;
let quizIndex = 0, quizScore = 0, quizAnswered = false, quizEls = null;
let quizStreak = 0, quizBestStreak = 0, quizAnsweredCount = 0;
let quizTimerId = null, quizDeadline = 0;
const quizById = id => document.getElementById(id);

function quizQuestionsValid() {
  return QUIZ_QUESTIONS.length > 0 && QUIZ_QUESTIONS.every(q =>
    q && typeof q.question === 'string' && q.question.trim() &&
    Array.isArray(q.options) && q.options.length > 1 &&
    q.options.every(option => typeof option === 'string' && option.trim()) &&
    q.options.includes(q.answer)
  );
}

function quizStopTimer() {
  if (quizTimerId !== null && typeof clearInterval === 'function') clearInterval(quizTimerId);
  quizTimerId = null;
}

function quizUpdateStats() {
  if (quizEls?.streak) quizEls.streak.textContent = String(quizStreak);
  if (quizEls?.accuracy) {
    const accuracy = quizAnsweredCount ? Math.round(quizScore / quizAnsweredCount * 100) : 0;
    quizEls.accuracy.textContent = quizAnsweredCount ? `${accuracy}%` : '—';
  }
}

function quizUpdateTimer(remaining) {
  if (!quizEls?.timerLabel || !quizEls?.timerBar) return;
  const total = QUIZ_SECONDS * 1000, left = Math.max(0, remaining);
  quizEls.timerLabel.textContent = `${Math.ceil(left / 1000)}s`;
  quizEls.timerBar.style.width = `${Math.min(100, left / total * 100)}%`;
  if (quizEls.timer) quizEls.timer.setAttribute('aria-valuenow', String(Math.ceil(left / 1000)));
}

function quizStartTimer() {
  quizStopTimer();
  if (quizById('sampleView')?.hidden || !quizEls?.timer || typeof setInterval !== 'function') return;
  quizDeadline = Date.now() + QUIZ_SECONDS * 1000;
  quizUpdateTimer(QUIZ_SECONDS * 1000);
  quizTimerId = setInterval(() => {
    if (quizById('sampleView')?.hidden) { quizStopTimer(); return; }
    const left = quizDeadline - Date.now();
    quizUpdateTimer(left);
    if (left <= 0) answerQuizQuestion(-1, true);
  }, 200);
}

function quizResumeTimer() {
  if (!quizEls || quizAnswered || !quizQuestionsValid() || quizById('sampleView')?.hidden) return;
  quizStartTimer();
}

function showQuizQuestion() {
  const q = QUIZ_QUESTIONS[quizIndex];
  quizAnswered = false;
  quizStopTimer();
  quizEls.progress.textContent = `Question ${quizIndex + 1} of ${QUIZ_QUESTIONS.length}`;
  quizEls.score.textContent = `Score: ${quizScore}`;
  quizEls.progressBar.setAttribute('aria-valuenow', String(quizIndex));
  quizEls.bar.style.width = `${quizIndex / QUIZ_QUESTIONS.length * 100}%`;
  quizEls.title.textContent = q.question;
  quizEls.feedback.textContent = '';
  quizEls.feedback.className = 'quiz-feedback';
  quizEls.next.hidden = true;
  quizEls.restart.hidden = true;
  if (quizEls.resultStats) quizEls.resultStats.hidden = true;
  if (quizEls.keyboardHint) quizEls.keyboardHint.hidden = false;
  if (quizEls.timer) quizEls.timer.hidden = false;
  quizEls.options.replaceChildren(...q.options.map((option, choice) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quiz-option';
    button.textContent = option;
    button.setAttribute('data-key', String(choice + 1));
    button.setAttribute('aria-label', `${choice + 1}. ${option}`);
    button.addEventListener('click', () => answerQuizQuestion(choice));
    return button;
  }));
  quizUpdateStats();
  quizUpdateTimer(QUIZ_SECONDS * 1000);
  quizStartTimer();
}

function answerQuizQuestion(choice, timedOut = false) {
  if (quizAnswered || quizById('sampleView')?.hidden) return;
  quizAnswered = true;
  quizStopTimer();
  const q = QUIZ_QUESTIONS[quizIndex], correct = !timedOut && q.options[choice] === q.answer;
  quizAnsweredCount += 1;
  if (correct) {
    quizScore += 1;
    quizStreak += 1;
    quizBestStreak = Math.max(quizBestStreak, quizStreak);
  } else quizStreak = 0;
  const buttons = [...quizEls.options.querySelectorAll('button')];
  buttons.forEach((button, index) => {
    button.disabled = true;
    if (q.options[index] === q.answer) button.classList.add('correct');
    if (index === choice && !correct) button.classList.add('wrong');
  });
  quizEls.score.textContent = `Score: ${quizScore}`;
  quizEls.progressBar.setAttribute('aria-valuenow', String(quizIndex + 1));
  quizEls.bar.style.width = `${(quizIndex + 1) / QUIZ_QUESTIONS.length * 100}%`;
  quizEls.feedback.textContent = timedOut
    ? `Time's up! The answer is ${q.answer}.`
    : correct ? 'Correct! 💖' : `Not quite. The answer is ${q.answer}.`;
  quizEls.feedback.className = `quiz-feedback ${correct ? 'good' : 'bad'}`;
  quizEls.next.textContent = quizIndex === QUIZ_QUESTIONS.length - 1 ? 'See my score →' : 'Next question →';
  quizEls.next.hidden = false;
  if (quizEls.timer) quizEls.timer.hidden = true;
  quizUpdateStats();
  quizEls.next.focus();
}

function showQuizResult() {
  quizStopTimer();
  const total = QUIZ_QUESTIONS.length;
  const accuracy = total ? Math.round(quizScore / total * 100) : 0;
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
  if (quizEls.resultStats) {
    quizEls.resultStats.hidden = false;
    quizEls.resultStats.textContent = `Accuracy: ${accuracy}% · Best streak: ${quizBestStreak}`;
  }
  if (quizEls.timer) quizEls.timer.hidden = true;
  if (quizEls.keyboardHint) quizEls.keyboardHint.hidden = true;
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
  quizStopTimer();
  quizIndex = 0;
  quizScore = 0;
  quizStreak = 0;
  quizBestStreak = 0;
  quizAnsweredCount = 0;
  showQuizQuestion();
}

function initQuiz() {
  quizEls = {
    progress: quizById('quizProgress'), score: quizById('quizScore'),
    progressBar: quizById('quizProgressBar'), bar: quizById('quizBar'),
    title: quizById('quizTitle'), options: quizById('quizOptions'),
    feedback: quizById('quizFeedback'), next: quizById('quizNext'),
    restart: quizById('quizRestart'), streak: quizById('quizStreak'),
    accuracy: quizById('quizAccuracy'), timer: quizById('quizTimer'),
    timerLabel: quizById('quizTimerLabel'), timerBar: quizById('quizTimerBar'),
    resultStats: quizById('quizResultStats'), keyboardHint: quizById('quizKeyboardHint')
  };
  quizEls.progressBar.setAttribute('aria-valuemax', String(QUIZ_QUESTIONS.length));
  quizEls.next.addEventListener('click', nextQuizQuestion);
  quizEls.restart.addEventListener('click', restartQuiz);
  if (!quizQuestionsValid()) {
    quizStopTimer();
    quizEls.progress.textContent = 'Quiz unavailable';
    quizEls.score.textContent = '';
    quizEls.title.textContent = 'Quiz is not ready yet';
    quizEls.feedback.textContent = 'Please check the question list in quiz.js.';
    quizEls.feedback.className = 'quiz-feedback bad';
    quizEls.options.replaceChildren();
    if (quizEls.timer) quizEls.timer.hidden = true;
    if (quizEls.keyboardHint) quizEls.keyboardHint.hidden = true;
    return;
  }
  showQuizQuestion();
}

if (typeof document !== 'undefined') {
  initQuiz();
  if (typeof document.addEventListener === 'function') document.addEventListener('keydown', event => {
    if (quizById('sampleView')?.hidden || event.ctrlKey || event.metaKey || event.altKey) return;
    const q = QUIZ_QUESTIONS[quizIndex], number = Number(event.key);
    if (!quizAnswered && q && number >= 1 && number <= q.options.length) {
      event.preventDefault();
      answerQuizQuestion(number - 1);
    } else if (quizAnswered && event.key === 'Enter' && !quizEls.next.hidden) {
      event.preventDefault();
      nextQuizQuestion();
    }
  });
}
