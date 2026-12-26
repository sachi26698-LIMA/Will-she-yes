(() => {
  'use strict';
  const app = document.getElementById('userApp');
  const sample = document.getElementById('sampleView');
  if (!app || !sample) return;

  const storage = {
    get(key, fallback = null) { try { const raw = localStorage.getItem(key); return raw === null ? fallback : JSON.parse(raw); } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} },
    remove(key) { try { localStorage.removeItem(key); } catch {} }
  };
  const el = (tag, cls = '', text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; };
  const button = (text, cls = 'btn line', fn) => { const b = el('button', cls, text); b.type = 'button'; if (fn) b.onclick = fn; return b; };
  const link = (text, href, cls = 'btn line') => { const a = el('a', cls, text); a.href = href; return a; };
  const input = (props = {}) => { const n = el('input'); Object.assign(n, props); return n; };
  const textarea = (props = {}) => { const n = el('textarea'); Object.assign(n, props); return n; };
  const ownerKey = id => `quiz_owner_${id}`, playerKey = room => `quiz_player_${room}`, hostKey = room => `quiz_host_${room}`;
  const ownerFor = id => storage.get(ownerKey(id), '');
  function rememberMine(quiz) {
    const mine = storage.get('quiz_mine', []);
    const list = Array.isArray(mine) ? mine.filter(item => item && item.id !== quiz.id) : [];
    storage.set('quiz_mine', [{ id: quiz.id, title: quiz.title, is_public: !!quiz.is_public }, ...list].slice(0, 50));
  }
  const playerFor = room => storage.get(playerKey(room), null);
  const hostFor = room => storage.get(hostKey(room), '');
  let viewToken = 0, liveTimer = null, liveRoom = '', livePlayer = null, liveHost = '', liveCard = null, liveState = null, liveNotice = '', livePollBusy = false, liveActionBusy = false;

  function viewShell(title, subtitle) {
    app.replaceChildren();
    const back = link('← Back to sample quiz', '#sample', 'back');
    const head = el('header', 'quiz-head');
    head.append(el('p', 'tagline', 'User quizzes 🎮'), el('h1', '', title), el('p', 'sub', subtitle));
    const card = el('section', 'card user-card');
    app.append(back, head, card);
    return card;
  }
  function share(hash) {
    const base = location.origin && location.origin !== 'null' ? `${location.origin}/quiz.html` : location.href.split('#')[0];
    return `${base}#${hash}`;
  }
  function formatDate(value) { try { return new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch { return ''; } }
  // Keep copy feedback local without requiring a toast element on this page.
  function copyLink(text, value) {
    const b = button(text, 'btn line', async () => {
      try { await navigator.clipboard.writeText(value); b.textContent = 'Copied ✓'; }
      catch { prompt('Copy this link', value); return; }
      setTimeout(() => { b.textContent = text; }, 1800);
    });
    return b;
  }
  async function call(fn, args = {}) {
    try {
      const result = await window.rpc(fn, args);
      if (!result || result.error) { const e = new Error(result?.error || 'network'); e.code = result?.error || 'network'; throw e; }
      return result;
    } catch (e) {
      if (e.code) throw e;
      const err = new Error('network'); err.code = 'network'; throw err;
    }
  }
  function errorText(e) {
    const messages = {
      bad: 'Please check the details and try again.', slow: 'Too many attempts from this network. Please wait a little.',
      auth: 'That private key is missing or no longer valid.', expired: 'This room has expired. Ask the host for a new room.',
      full: 'This room already has 8 players.', started: 'This room has already started. Rejoin with your saved player link or play asynchronously.',
      need_players: 'At least 2 players need to join before the host can start.', network: 'No connection. Your entries are still here; try again.',
      rude: 'Please remove abusive language from the quiz.', link: 'Links, phone numbers and email addresses are not allowed.',
      muted: 'This network is temporarily muted from writing.', paused: 'Writing is paused for a while. Please try again soon.', wait: 'Please review the quiz content and try again.'
    };
    return messages[e?.code] || 'Something went wrong. Please try again.';
  }
  function showError(card, e) {
    card.querySelectorAll('.err').forEach(n => n.remove());
    const p = el('p', 'err', typeof e === 'string' ? e : errorText(e)); p.setAttribute('role', 'alert'); card.append(p); return p;
  }
  async function startLiveForQuiz(quizId, secret, card) {
    try {
      const room = await call('user_quiz_room_create', { p_quiz: quizId, p_owner_secret: secret });
      storage.set(hostKey(room.id), room.host_secret);
      location.hash = `live=${room.id}`;
    } catch (e) { showError(card, e); }
  }

  function renderCreate() {
    const card = viewShell('Create a quiz', 'No login needed. Add your questions, choose private or public visibility, and share the play link.');
    const form = el('form', 'user-form'); form.noValidate = true;
    const title = input({ type: 'text', maxLength: 100, required: true, placeholder: 'My favourite quiz' });
    const description = textarea({ maxLength: 280, rows: 3, placeholder: 'A little introduction (optional)' });
    const titleLabel = el('label', '', 'Quiz title'); titleLabel.append(title);
    const descriptionLabel = el('label', '', 'Description (optional)'); descriptionLabel.append(description);
    const isPublic = input({ type: 'checkbox' }); isPublic.checked = false;
    const publicLabel = el('label', '', ''); publicLabel.append(isPublic, document.createTextNode(' List this quiz in the public directory (optional)'));
    const editors = el('div', 'question-editors'); let editorSerial = 0;
    const error = el('p', 'err'); error.setAttribute('role', 'alert');
    const submit = button('Create quiz', 'btn pink full'); submit.type = 'submit';

    function renumberQuestions() { [...editors.children].forEach((editor, i) => { editor.querySelector('legend').textContent = `Question ${i + 1}`; }); }
    function renumberOptions(editor) { [...editor.querySelectorAll('.option-editor')].forEach((row, i) => { row.querySelector('.option-input').placeholder = `Option ${i + 1}`; }); }
    function addOption(editor, value = '') {
      const rows = () => [...editor.querySelectorAll('.option-editor')];
      const row = el('div', 'option-editor');
      const radio = input({ type: 'radio', name: `correct_${editorSerial}`, 'aria-label': 'Correct answer' });
      const text = input({ type: 'text', maxLength: 120, placeholder: `Option ${rows().length + 1}` }); text.className = 'option-input'; text.value = value;
      const remove = button('Remove', 'txt', () => { if (rows().length > 2) { row.remove(); renumberOptions(editor); } });
      row.append(radio, text, remove); editor.querySelector('.option-editors').append(row); renumberOptions(editor);
    }
    function addQuestion() {
      if (editors.children.length >= 20) return;
      editorSerial += 1;
      const editor = el('fieldset', 'question-editor');
      const question = input({ type: 'text', maxLength: 200, placeholder: 'What do you want to ask?' }); question.className = 'question-input';
      const questionLabel = el('label', '', 'Question'); questionLabel.append(question);
      const options = el('div', 'option-editors');
      const addOptionButton = button('Add option', 'btn line', () => { if (options.children.length < 6) addOption(editor); });
      const remove = button('Remove question', 'txt', () => { if (editors.children.length > 1) { editor.remove(); renumberQuestions(); } });
      const actions = el('div', 'editor-actions'); actions.append(addOptionButton, remove);
      editor.append(el('legend', '', `Question ${editors.children.length + 1}`), questionLabel, options, actions);
      editors.append(editor); addOption(editor); addOption(editor); addOption(editor); renumberQuestions();
    }
    const addQuestionButton = button('Add question', 'btn line', addQuestion);
    form.append(titleLabel, descriptionLabel, publicLabel, el('h3', '', 'Questions'), editors, addQuestionButton, submit, error);
    card.append(form); addQuestion();

    form.onsubmit = async e => {
      e.preventDefault();
      const questions = [];
      for (const editor of editors.children) {
        const question = editor.querySelector('.question-input').value.trim();
        const rows = [...editor.querySelectorAll('.option-editor')];
        const options = rows.map(row => row.querySelector('.option-input').value.trim());
        const answer = rows.findIndex(row => row.querySelector('input[type=radio]').checked);
        if (question.length < 2 || options.length < 2 || options.some(option => !option) || new Set(options).size !== options.length || answer < 0) {
          showError(card, 'Each question needs text, 2–6 different non-empty options, and one correct answer.'); return;
        }
        questions.push({ question, options, answer });
      }
      submit.disabled = true;
      try {
        const created = await call('user_quiz_create', { p_title: title.value.trim(), p_description: description.value.trim(), p_is_public: isPublic.checked, p_questions: questions });
        storage.set(ownerKey(created.id), created.owner_secret);
        rememberMine(created);
        showCreated(card, created);
      } catch (e) { showError(card, e); }
      finally { submit.disabled = false; }
    };
  }

  function showCreated(card, created) {
    card.replaceChildren();
    const success = el('div', 'quiz-success');
    const playUrl = share(`play=${created.id}`);
    success.append(el('h2', '', 'Quiz created! 🎉'), el('p', 'sub', created.is_public ? 'It is in the public directory. Anyone can play it.' : 'It is private. Only people with this link can play it.'));
    const code = el('code', '', playUrl);
    const row = el('div', 'row'); row.append(copyLink('Copy play link', playUrl), link('Play now', `#play=${created.id}`, 'btn pink'));
    const host = button('Start a live room', 'btn gold', () => startLiveForQuiz(created.id, created.owner_secret, card));
    success.append(code, row, host, el('p', 'sub', 'The private owner key is saved in this browser so you can host this quiz later.'));
    const browse = link('Browse quizzes', '#browse', 'btn line'); success.append(browse);
    card.append(success);
  }

  async function renderBrowse() {
    const token = viewToken, card = viewShell('Browse quizzes', 'Public quizzes made by visitors. Private quizzes stay available only through their share link.');
    card.append(el('p', 'sub', 'Loading quizzes...'));
    try {
      const result = await call('user_quiz_list');
      if (token !== viewToken) return;
      card.replaceChildren();
      const create = link('Create your own quiz', '#create', 'btn pink'); card.append(create);
      const mine = storage.get('quiz_mine', []);
      const privateMine = Array.isArray(mine) ? mine.filter(quiz => quiz && !quiz.is_public && ownerFor(quiz.id)) : [];
      if (privateMine.length) {
        const own = el('section', 'quiz-list'); own.append(el('h2', '', 'Your private quizzes'));
        for (const quiz of privateMine) {
          const item = el('article', 'card quiz-list-item');
          item.append(el('h3', '', quiz.title), el('p', 'quiz-meta-line', 'Private share link'));
          const row = el('div', 'row'); row.append(link('Play', `#play=${quiz.id}`, 'btn pink'), copyLink('Copy link', share(`play=${quiz.id}`)), button('Host live', 'btn gold', () => startLiveForQuiz(quiz.id, ownerFor(quiz.id), item)));
          item.append(row); own.append(item);
        }
        card.append(own);
      }
      if (!result.quizzes.length) { card.append(el('p', 'empty', 'No public quizzes yet. Be the first to create one!')); return; }
      const list = el('div', 'quiz-list');
      for (const quiz of result.quizzes) {
        const item = el('article', 'card quiz-list-item');
        item.append(el('h3', '', quiz.title), el('p', 'sub', quiz.description || 'A visitor-made quiz.'));
        item.append(el('p', 'quiz-meta-line', `${quiz.question_count} questions · ${formatDate(quiz.created_at)}`));
        const row = el('div', 'row');
        row.append(link('Play', `#play=${quiz.id}`, 'btn pink'), copyLink('Copy link', share(`play=${quiz.id}`)));
        if (ownerFor(quiz.id)) row.append(button('Host live', 'btn gold', () => startLiveForQuiz(quiz.id, ownerFor(quiz.id), item)));
        item.append(row); list.append(item);
      }
      card.append(list);
    } catch (e) { if (token === viewToken) showError(card, e); }
  }

  async function renderPlay(id) {
    const token = viewToken, card = viewShell('Loading quiz...', 'Getting the questions safely...');
    try {
      const quiz = await call('user_quiz_get', { p_id: id });
      if (token !== viewToken) return;
      renderAsyncQuiz(quiz);
    } catch (e) { if (token === viewToken) showError(card, e); }
  }

  function renderAsyncQuiz(quiz) {
    const card = viewShell(quiz.title, quiz.description || 'Answer all questions and submit for your score.');
    const name = input({ type: 'text', maxLength: 40, required: true, placeholder: 'Your name', value: storage.get('quiz_player_name', '') });
    const nameLabel = el('label', '', 'Your name'); nameLabel.append(name);
    const progress = el('p', 'quiz-meta-line'), stats = el('p', 'quiz-game-stats');
    const progressTrack = el('div', 'quiz-progress-track'), progressFill = el('i');
    progressTrack.setAttribute('role', 'progressbar'); progressTrack.setAttribute('aria-label', 'Quiz progress');
    progressTrack.setAttribute('aria-valuemin', '0'); progressTrack.setAttribute('aria-valuemax', String(quiz.questions.length));
    progressTrack.append(progressFill);
    const options = el('div', 'quiz-options'), error = el('p', 'err');
    const previous = button('← Back', 'btn line'), next = button('Next question →', 'btn pink full');
    const nav = el('div', 'quiz-game-nav'); nav.append(previous, next); next.hidden = true;
    error.setAttribute('role', 'alert'); card.append(nameLabel, progress, progressTrack, stats, options, nav, error);
    let index = 0; const answers = Array(quiz.questions.length).fill(null);

    async function submitQuiz() {
      if (answers.some(answer => answer === null)) { showError(card, 'Please answer every question first.'); return; }
      if (name.value.trim().length < 2) { showError(card, 'Please add your name (at least 2 letters).'); name.focus(); return; }
      next.disabled = true;
      try {
        const result = await call('user_quiz_submit', { p_id: quiz.id, p_player_name: name.value.trim(), p_answers: answers });
        storage.set('quiz_player_name', name.value.trim());
        showAsyncResult(card, quiz, result);
      } catch (e) { showError(card, e); }
      finally { next.disabled = false; }
    }
    function draw() {
      const q = quiz.questions[index], answered = answers.filter(answer => answer !== null).length;
      progress.textContent = `Question ${index + 1} of ${quiz.questions.length}`;
      stats.textContent = `${answered} of ${quiz.questions.length} answered`;
      progressTrack.setAttribute('aria-valuenow', String(index + 1));
      progressFill.style.width = `${(index + 1) / quiz.questions.length * 100}%`;
      options.replaceChildren(...q.options.map((option, choice) => {
        const b = button(option, 'quiz-option', () => { answers[index] = choice; draw(); });
        b.setAttribute('data-key', String(choice + 1)); b.setAttribute('aria-label', `${choice + 1}. ${option}`);
        if (answers[index] === choice) b.classList.add('selected'); return b;
      }));
      previous.hidden = index === 0;
      previous.onclick = () => { if (index > 0) { index -= 1; draw(); } };
      next.hidden = answers[index] === null;
      next.textContent = index === quiz.questions.length - 1 ? 'Submit quiz' : 'Next question →';
      next.onclick = () => { if (answers[index] === null) return; if (index < quiz.questions.length - 1) { index += 1; draw(); } else submitQuiz(); };
    }
    draw();
  }

  function showAsyncResult(card, quiz, result) {
    card.replaceChildren();
    const resultUrl = share(`result=${result.id}`), total = Number(result.total) || 0, score = Number(result.score) || 0;
    const percent = total ? Math.round(score / total * 100) : 0;
    const hero = el('div', 'quiz-result-hero'); hero.append(el('strong', '', `${percent}%`), el('span', '', 'accuracy'));
    const row = el('div', 'row'); row.append(copyLink('Copy result link', resultUrl), link('Play this quiz again', `#play=${quiz.id}`, 'btn pink'));
    card.append(hero, el('h2', '', `You scored ${result.score} out of ${result.total}!`), el('p', 'sub', 'Your score is saved as a shareable result link.'), el('code', '', resultUrl), row, link('Browse quizzes', '#browse', 'btn line'));
  }

  async function renderResult(id) {
    const token = viewToken, card = viewShell('Loading result...', 'Getting the shared score...');
    try {
      const result = await call('user_quiz_result', { p_attempt: id });
      if (token !== viewToken) return;
      card.replaceChildren();
      const total = Number(result.total) || 0, score = Number(result.score) || 0, percent = total ? Math.round(score / total * 100) : 0;
      const hero = el('div', 'quiz-result-hero'); hero.append(el('strong', '', `${percent}%`), el('span', '', 'accuracy'));
      card.append(hero, el('h2', '', `${result.player_name} scored ${result.score}/${result.total}`), el('p', 'sub', `${result.quiz_title} · ${formatDate(result.created_at)}`));
      const row = el('div', 'row'); row.append(link('Play this quiz', `#play=${result.quiz_id}`, 'btn pink'), copyLink('Copy result link', share(`result=${id}`)));
      card.append(row, link('Browse quizzes', '#browse', 'btn line'));
    } catch (e) { if (token === viewToken) showError(card, e); }
  }

  function parseRoom(value) { const match = String(value || '').match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i); return match ? match[0] : ''; }
  function renderLiveEntry() {
    const card = viewShell('Join a live quiz', 'Paste a room link or room ID. Live rooms hold 2–8 players for 30 minutes.');
    const room = input({ type: 'text', placeholder: 'Room link or ID' }); const label = el('label', '', 'Room link or ID'); label.append(room);
    const open = button('Open room', 'btn pink', () => { const id = parseRoom(room.value); if (!id) { showError(card, 'Please paste a valid room link or ID.'); return; } location.hash = `live=${id}`; });
    card.append(label, open);
  }
  function showLiveJoin() {
    const card = viewShell('Join live quiz', `Room ${liveRoom}`); liveCard = card;
    const name = input({ type: 'text', maxLength: 24, required: true, placeholder: 'Your player name', value: storage.get('quiz_player_name', '') });
    const label = el('label', '', 'Player name'); label.append(name);
    const join = button('Join room', 'btn pink'); const error = el('p', 'err'); error.setAttribute('role', 'alert');
    join.onclick = async () => {
      if (name.value.trim().length < 2) { showError(card, 'Please add your name (at least 2 letters).'); return; }
      join.disabled = true;
      try {
        const joined = await call('user_quiz_room_join', { p_room: liveRoom, p_name: name.value.trim() });
        livePlayer = { id: joined.player_id, secret: joined.player_secret, name: joined.name };
        storage.set(playerKey(liveRoom), livePlayer); storage.set('quiz_player_name', joined.name);
        await renderLive(liveRoom);
      } catch (e) { showError(card, e); }
      finally { join.disabled = false; }
    };
    card.append(label, join, error);
    if (liveHost) card.append(el('p', 'sub', 'Host controls are saved in this browser. Join as a player too if you want to play.'));
  }

  async function renderLive(room) {
    clearTimeout(liveTimer); liveRoom = room; livePlayer = playerFor(room); liveHost = hostFor(room); liveState = null; liveNotice = '';
    if (!room) { renderLiveEntry(); return; }
    if (livePlayer && (!livePlayer.id || !livePlayer.secret)) livePlayer = null;
    const token = viewToken, card = viewShell('Live quiz', 'Joining the room...'); liveCard = card;
    if (livePlayer) {
      try {
        const joined = await call('user_quiz_room_join', { p_room: room, p_name: livePlayer.name, p_player_id: livePlayer.id, p_player_secret: livePlayer.secret });
        if (token !== viewToken) return;
        livePlayer = { id: joined.player_id, secret: joined.player_secret, name: joined.name }; storage.set(playerKey(room), livePlayer);
      } catch (e) {
        if (token !== viewToken) return;
        if (e.code === 'auth') { storage.remove(playerKey(room)); livePlayer = null; showLiveJoin(); return; }
        showError(card, e); return;
      }
    }
    if (!livePlayer) { showLiveJoin(); return; }
    await loadLiveState();
  }

  function scheduleLive() {
    clearTimeout(liveTimer);
    if (!liveRoom || !location.hash.startsWith('#live=')) return;
    liveTimer = setTimeout(() => { if (!liveActionBusy) loadLiveState(); }, 2500);
  }
  async function loadLiveState() {
    if (!liveRoom || livePollBusy || liveActionBusy || !liveCard) return;
    const token = viewToken, room = liveRoom, args = { p_room: room };
    if (livePlayer) { args.p_player_id = livePlayer.id; args.p_player_secret = livePlayer.secret; }
    if (liveHost) args.p_host_secret = liveHost;
    livePollBusy = true;
    try {
      const state = await call('user_quiz_room_state', args);
      if (token !== viewToken || room !== liveRoom) return;
      liveState = state; drawLive(state);
    } catch (e) {
      if (token !== viewToken || room !== liveRoom) return;
      liveCard.replaceChildren(el('h2', '', 'Live room unavailable'), el('p', 'err', errorText(e)), link('Browse quizzes', '#browse', 'btn pink'));
    } finally { livePollBusy = false; scheduleLive(); }
  }
  function drawLive(state) {
    if (!liveCard) return;
    const heading = app.querySelector('.quiz-head h1'), sub = app.querySelector('.quiz-head .sub');
    if (heading) heading.textContent = state.title; if (sub) sub.textContent = state.description || 'Live quiz room';
    liveCard.replaceChildren();
    const statusRow = el('div', 'live-status-row');
    const badge = el('span', 'live-badge', state.status === 'playing' ? 'LIVE' : state.status === 'lobby' ? 'LOBBY' : 'FINISHED');
    statusRow.append(badge, el('p', 'quiz-meta-line', `Room ${state.room_id} · ${state.players.length}/${state.max_players} players · expires ${formatDate(state.expires_at)}`));
    liveCard.append(statusRow);
    const shareRow = el('div', 'row'); shareRow.append(copyLink('Copy room link', share(`live=${state.room_id}`)), link('Async play instead', `#play=${state.quiz_id}`)); liveCard.append(shareRow);
    const players = el('ul', 'player-list');
    state.players.forEach(player => {
      const item = el('li'), left = el('span', '', `${player.name}${livePlayer?.id === player.id ? ' (you)' : ''}`);
      const right = el('span', '', `${player.score} pts${player.answered ? ' · answered' : ''}`); if (player.answered) right.classList.add('answered');
      item.append(left, right); players.append(item);
    });
    liveCard.append(el('h3', '', 'Players'), players);
    if (liveNotice) liveCard.append(el('p', 'live-notice', liveNotice));
    if (state.status === 'lobby') drawLobby(state);
    else if (state.status === 'playing') drawLiveQuestion(state);
    else drawLiveFinished(state);
  }
  function drawLobby(state) {
    liveCard.append(el('h2', '', 'Lobby'));
    if (state.is_host) {
      const start = button(state.players.length < 2 ? 'Need 2 players to start' : 'Start quiz', 'btn pink', () => liveHostAction('start')); start.disabled = state.players.length < 2;
      liveCard.append(start, el('p', 'sub', 'The game starts when you are ready. Players can join for up to 30 minutes.'));
    } else liveCard.append(el('p', 'sub', 'Waiting for the host to start the quiz...'));
  }
  function drawLiveQuestion(state) {
    const q = state.question; if (!q) { liveCard.append(el('p', 'err', 'Question state is unavailable.')); return; }
    const progressTrack = el('div', 'quiz-progress-track'), progressFill = el('i');
    progressTrack.setAttribute('role', 'progressbar'); progressTrack.setAttribute('aria-label', 'Live quiz progress');
    progressTrack.setAttribute('aria-valuemin', '0'); progressTrack.setAttribute('aria-valuemax', String(state.total_questions));
    progressTrack.setAttribute('aria-valuenow', String(state.current_question + 1)); progressFill.style.width = `${(state.current_question + 1) / state.total_questions * 100}%`;
    progressTrack.append(progressFill);
    liveCard.append(el('p', 'quiz-meta-line', `Question ${state.current_question + 1} of ${state.total_questions}`), progressTrack, el('h2', '', q.question));
    const me = state.players.find(player => player.id === livePlayer?.id), options = el('div', 'quiz-options');
    if (me?.answered) options.append(el('p', 'sub', 'Answer submitted ✓'));
    else q.options.forEach((option, choice) => {
      const b = button(option, 'quiz-option', () => liveAnswer(choice));
      b.setAttribute('data-key', String(choice + 1)); b.setAttribute('aria-label', `${choice + 1}. ${option}`);
      options.append(b);
    });
    liveCard.append(options);
    if (state.is_host) {
      const panel = el('div', 'host-panel'); panel.append(el('h3', '', 'Host controls'));
      if (q.answer !== undefined) panel.append(el('p', 'sub', `Correct answer: ${q.options[q.answer]}`));
      panel.append(button(state.current_question + 1 < state.total_questions ? 'Next question' : 'Finish quiz', 'btn gold', () => liveHostAction('next'))); liveCard.append(panel);
    } else if (me?.answered) liveCard.append(el('p', 'sub', 'Waiting for the host to move on...'));
  }
  function drawLiveFinished(state) {
    liveCard.append(el('h2', '', 'Final scores'), el('p', 'sub', 'Round complete. Check the scores above and play another round when you are ready.'));
    if (state.is_host) liveCard.append(button('Play again', 'btn gold', () => liveHostAction('restart')));
    else liveCard.append(el('p', 'sub', 'Waiting for the host to start another round...'));
  }
  async function liveAnswer(choice) {
    if (!livePlayer || liveActionBusy || !liveState) return;
    const token = viewToken, room = liveRoom;
    liveActionBusy = true;
    try {
      const result = await call('user_quiz_room_answer', { p_room: room, p_player_id: livePlayer.id, p_player_secret: livePlayer.secret, p_question: liveState.current_question, p_answer: choice });
      if (token !== viewToken || room !== liveRoom) return;
      liveNotice = result.correct ? 'Correct! 💖' : 'Not quite. Wait for the next question.';
    } catch (e) { if (token === viewToken && room === liveRoom) liveNotice = errorText(e); }
    finally { liveActionBusy = false; }
    if (token === viewToken && room === liveRoom) await loadLiveState();
  }
  async function liveHostAction(action) {
    if (!liveHost || liveActionBusy) return;
    const token = viewToken, room = liveRoom;
    liveActionBusy = true; liveNotice = '';
    try { await call('user_quiz_room_host', { p_room: room, p_host_secret: liveHost, p_action: action }); }
    catch (e) { if (token === viewToken && room === liveRoom) liveNotice = errorText(e); }
    finally { liveActionBusy = false; }
    if (token === viewToken && room === liveRoom) await loadLiveState();
  }

  function route() {
    const hash = location.hash.replace(/^#/, ''); viewToken += 1; clearTimeout(liveTimer); liveTimer = null;
    if (typeof quizStopTimer === 'function') quizStopTimer();
    liveRoom = ''; livePlayer = null; liveHost = ''; liveCard = null; liveState = null; livePollBusy = false; liveActionBusy = false;
    const sampleRoute = !hash || hash === 'sample'; sample.hidden = !sampleRoute; app.hidden = sampleRoute;
    if (sampleRoute && typeof quizResumeTimer === 'function') quizResumeTimer();
    const section = hash.startsWith('play=') || hash.startsWith('result=') ? 'browse' : hash.split('=')[0];
    document.querySelectorAll('.quiz-nav a').forEach(a => a.classList.toggle('active', a.getAttribute('href') === `#${sampleRoute ? 'sample' : section}`));
    if (sampleRoute) return;
    if (hash === 'create') renderCreate();
    else if (hash === 'browse') renderBrowse();
    else if (hash.startsWith('play=')) renderPlay(decodeURIComponent(hash.slice(5)));
    else if (hash.startsWith('result=')) renderResult(decodeURIComponent(hash.slice(7)));
    else if (hash === 'live') renderLiveEntry();
    else if (hash.startsWith('live=')) renderLive(decodeURIComponent(hash.slice(5)));
    else location.hash = 'sample';
  }
  window.addEventListener('hashchange', route);
  route();
})();
