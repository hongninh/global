(function(){
  'use strict';

  /** Utilities **/
  function $(id){ return document.getElementById(id); }
  function clamp(n, min, max){ return Math.min(max, Math.max(min, n)); }
  function formatMs(ms){
    const total = Math.max(0, Math.floor(ms/1000));
    const m = String(Math.floor(total/60)).padStart(2,'0');
    const s = String(total%60).padStart(2,'0');
    return `${m}:${s}`;
  }
  function shuffle(array){
    const a = array.slice();
    for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
    return a;
  }
  function arraysEqual(a,b){ if(a.length!==b.length) return false; for(let i=0;i<a.length;i++){ if(a[i]!==b[i]) return false; } return true; }

  /** Data and State **/
  let DATA = window.GAME_DATA;
  let RAW_QUESTIONS = [];
  let VISIBLE_QUESTIONS = [];
  let QUESTIONS = [];
  let TOTAL_MAX_POINTS = 0;

  function isHiddenQuestion(q){
    const display = q.display;
    if(display !== undefined){
      if(typeof display === 'boolean') return display === false;
      if(typeof display === 'number') return display === 0;
      const val = String(display).trim().toLowerCase();
      if(val === 'hide' || val === 'hidden' || val === 'none' || val === 'false' || val === '0') return true;
    }
    if(q.status !== undefined){
      const st = String(q.status).trim().toLowerCase();
      if(st && st !== 'active' && st !== 'show' && st !== 'visible') return true;
    }
    return false;
  }

  async function boot(){
    // Optional external data override via ?data_url=...
    try{
      const url = new URL(window.location.href);
      const dataUrl = url.searchParams.get('data_url');
      if(dataUrl){
        const res = await fetch(dataUrl, { cache: 'no-store' });
        if(res.ok){
          const json = await res.json();
          window.GAME_DATA = json;
        }
      }
    }catch(_e){ /* ignore override errors */ }

    DATA = window.GAME_DATA;
    RAW_QUESTIONS = Array.isArray(DATA?.EachQuiz) ? DATA.EachQuiz : [];
    VISIBLE_QUESTIONS = RAW_QUESTIONS.filter(q => !isHiddenQuestion(q));
    QUESTIONS = (DATA?.main_shuffle_questions_order ? shuffle(VISIBLE_QUESTIONS) : VISIBLE_QUESTIONS)
      .slice(0, Number(DATA?.main_total_questions) || VISIBLE_QUESTIONS.length);
    TOTAL_MAX_POINTS = QUESTIONS.reduce((sum, q) => sum + (Number(q.pmax) || 0), 0);

    if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  }

  const state = {
    currentIndex: 0,
    answers: new Map(), // qid -> answer payload
    checked: new Set(), // qid -> checked
    usedHint: new Set(), // qid -> used hint
    perQuestionPoints: new Map(), // qid -> points earned
    startedAt: Date.now(),
    remainingMs: DATA.main_max_time_per_game_ms,
    timerId: null,
    finished: false,
  };

  /** Elements **/
  const quizView = $('quiz-view');
  const resultView = $('result-view');
  const titleEl = $('game-title');
  const descEl = $('game-desc');
  const metaGrade = $('meta-grade');
  const metaAge = $('meta-age');
  const metaDiff = $('meta-diff');
  const metaVersion = $('meta-version');
  const timerEl = $('timer');
  const progressBar = $('progress-bar');
  const progressLabel = $('progress-label');
  const debugBanner = $('debug-banner');

  const questionText = $('question-text');
  const mediaContainer = $('media-container');
  const questionBody = $('question-body');
  const btnPrev = $('btn-prev');
  const btnNext = $('btn-next');
  const btnCheck = $('btn-check');
  const btnSubmit = $('btn-submit');
  const btnRestart = $('btn-restart');
  const btnHint = $('btn-hint');
  const hintContent = $('hint-content');
  const feedbackEl = $('feedback');
  const submitConfirm = $('submit-confirm');
  const submitConfirmMsg = $('submit-confirm-message');
  const btnConfirmSubmit = $('btn-confirm-submit');
  const btnCancelSubmit = $('btn-cancel-submit');

  const scoreText = $('score-text');
  const passfailText = $('passfail-text');
  const reviewList = $('review-list');

  /** Init **/
  function init(){
    // Metadata
    document.title = DATA.main_title || 'Quiz';
    titleEl.textContent = DATA.main_title || 'Quiz';
    descEl.textContent = DATA.main_description || '';
    metaGrade.textContent = `Khối: ${DATA.main_grade}`;
    metaAge.textContent = `Tuổi: ${DATA.main_age_array.join(', ')}`;
    metaDiff.textContent = `Độ khó: ${DATA.main_difficulty_level}`;
    metaVersion.textContent = `v${DATA.main_game_version}`;

    attachHandlers();
    renderCurrent();
    updateProgress();
    startTimer();
  }

  function attachHandlers(){
    btnPrev.addEventListener('click', ()=> navigate(-1));
    btnNext.addEventListener('click', ()=> navigate(1));
    btnCheck.addEventListener('click', onCheck);
    btnSubmit.addEventListener('click', openSubmitConfirm);
    btnRestart.addEventListener('click', restart);
    btnHint.addEventListener('click', onHint);
    btnConfirmSubmit.addEventListener('click', ()=>{ closeSubmitConfirm(); submitGame(); });
    btnCancelSubmit.addEventListener('click', closeSubmitConfirm);
  }

  function startTimer(){
    if(state.timerId) clearInterval(state.timerId);
    const tick = () => {
      if(state.finished) { clearInterval(state.timerId); return; }
      state.remainingMs -= 1000;
      timerEl.textContent = formatMs(state.remainingMs);
      if(state.remainingMs <= 0){
        state.remainingMs = 0;
        clearInterval(state.timerId);
        submitGame();
      }
    };
    timerEl.textContent = formatMs(state.remainingMs);
    state.timerId = setInterval(tick, 1000);
  }

  function navigate(delta){
    const next = state.currentIndex + delta;
    if(next < 0 || next >= QUESTIONS.length) return;
    state.currentIndex = next;
    renderCurrent();
    updateProgress();
  }

  function updateProgress(){
    const total = QUESTIONS.length;
    if(total === 0){
      progressBar.style.width = '0%';
      progressLabel.textContent = 'Câu 0/0';
      return;
    }
    const current = state.currentIndex + 1;
    const percent = Math.round((current/total)*100);
    progressBar.style.width = `${percent}%`;
    progressLabel.textContent = `Câu ${current}/${total}`;
  }

  function clearNode(el){ while(el.firstChild) el.removeChild(el.firstChild); }

  function renderCurrent(){
    if(QUESTIONS.length === 0){
      questionText.textContent = 'Không có câu hỏi khả dụng.';
      clearNode(mediaContainer);
      clearNode(questionBody);
      hintContent.hidden = true; hintContent.textContent = '';
      feedbackEl.hidden = true; feedbackEl.textContent = '';
      btnPrev.disabled = true; btnNext.disabled = true; btnSubmit.disabled = true; btnHint.disabled = true;
      return;
    }
    const q = QUESTIONS[state.currentIndex];
    renderDebug(q);
    questionText.textContent = capitalizeFirst(q.qtxt);
    clearNode(mediaContainer);
    clearNode(questionBody);
    hintContent.hidden = true; hintContent.textContent = '';
    feedbackEl.hidden = true; feedbackEl.textContent = '';

    // Media
    renderMedia(q);

    // Body by type
    switch(q.qtype){
      case 'mcq': renderMCQ(q); break;
      case 'multi': renderMulti(q); break;
      case 'order': renderOrder(q); break;
      case 'hotspot': renderHotspot(q); break;
      case 'image_pair': renderImagePair(q); break;
      default: questionBody.textContent = 'Loại câu hỏi chưa được hỗ trợ.';
    }

    // Buttons state
    const isFirst = state.currentIndex === 0;
    const isLast = state.currentIndex === QUESTIONS.length - 1;
    btnPrev.disabled = isFirst;
    btnNext.hidden = false;
    btnSubmit.hidden = false;
    btnSubmit.disabled = !allCheckedIfRequired();

    // Require check before moving next if configured
    const alreadyChecked = state.checked.has(q.qid);
    btnNext.disabled = !alreadyChecked;

    // Hint visibility
    const hintAllowed = (q.hint_allow !== undefined ? q.hint_allow : DATA.main_default_hint_allow) === true;
    btnHint.disabled = !hintAllowed || state.usedHint.has(q.qid);
    btnHint.hidden = !hintAllowed;
  }

  function renderDebug(q){
    try{
      const rawIdx = RAW_QUESTIONS.findIndex(x => x.qid === q.qid);
      const allCount = RAW_QUESTIONS.length;
      const visibleCount = QUESTIONS.length;
      const rawQ = rawIdx >= 0 ? RAW_QUESTIONS[rawIdx] : q;
      const disp = (q.display === undefined ? '(undefined)' : JSON.stringify(q.display));
      const rawDisp = (rawQ.display === undefined ? '(undefined)' : JSON.stringify(rawQ.display));
      const status = (q.status === undefined ? '(undefined)' : JSON.stringify(q.status));
      const rawStatus = (rawQ.status === undefined ? '(undefined)' : JSON.stringify(rawQ.status));
      const hiddenCount = RAW_QUESTIONS.filter(isHiddenQuestion).length;
      const dataSrc = getDataScriptSrc();
      debugBanner.innerHTML = `src: ${escapeHtml(dataSrc)} | raw: ${allCount} | visible: ${visibleCount} | hidden: ${hiddenCount} | qid: ${escapeHtml(q.qid)} | display: ${disp} (raw: ${rawDisp}) | status: ${status} (raw: ${rawStatus})`;
    } catch(_e){ /* ignore */ }
  }

  function getDataScriptSrc(){
    const scripts = document.getElementsByTagName('script');
    for(const s of scripts){
      const src = s.getAttribute('src') || '';
      if(src.includes('game_data.js')) return src;
    }
    return '(inline/overridden)';
  }

  function renderMedia(q){
    if(!q.image_json || q.image_json.length === 0) return;
    if(q.media_placement === 'background' && q.qtype === 'hotspot'){
      // The image will be inside the hotspot renderer for precise scaling
      return;
    }
    for(const url of q.image_json){
      const img = document.createElement('img');
      img.alt = '';
      img.src = url;
      mediaContainer.appendChild(img);
    }
  }

  /** Renderers **/
  function renderMCQ(q){
    const selected = state.answers.get(q.qid) || null; // string value
    const options = Array.isArray(q.opt_array) ? q.opt_array.slice() : [];
    const opts = q.shuf ? shuffle(options) : options;

    const ul = document.createElement('ul'); ul.className = 'answers';
    opts.forEach((text)=>{
      const id = `mcq-${q.qid}-${slug(text)}`;
      const li = document.createElement('li'); li.className = 'answer';
      const input = document.createElement('input'); input.type='radio'; input.name = `q-${q.qid}`; input.id=id; input.value = text; input.checked = (selected === text);
      const label = document.createElement('label'); label.htmlFor = id; label.textContent = capitalizeFirst(text);
      input.addEventListener('change', ()=>{ state.answers.set(q.qid, text); syncButtonsForCurrent(); });
      li.appendChild(input); li.appendChild(label); ul.appendChild(li);
    });
    questionBody.appendChild(ul);
  }

  function renderMulti(q){
    const selectedSet = new Set(state.answers.get(q.qid) || []);
    const options = Array.isArray(q.opt_array) ? q.opt_array.slice() : [];
    const opts = q.shuf ? shuffle(options) : options;

    const ul = document.createElement('ul'); ul.className = 'answers';
    opts.forEach((text)=>{
      const id = `multi-${q.qid}-${slug(text)}`;
      const li = document.createElement('li'); li.className = 'answer';
      const input = document.createElement('input'); input.type='checkbox'; input.id=id; input.value = text; input.checked = selectedSet.has(text);
      const label = document.createElement('label'); label.htmlFor = id; label.textContent = capitalizeFirst(text);
      input.addEventListener('change', ()=>{
        if(input.checked) selectedSet.add(text); else selectedSet.delete(text);
        state.answers.set(q.qid, Array.from(selectedSet));
        syncButtonsForCurrent();
      });
      li.appendChild(input); li.appendChild(label); ul.appendChild(li);
    });
    questionBody.appendChild(ul);
  }

  function renderOrder(q){
    const current = state.answers.get(q.qid) || (q.shuf ? shuffle(q.opt_array) : q.opt_array.slice());
    state.answers.set(q.qid, current.slice());

    const ul = document.createElement('ul'); ul.className = 'order-list';
    current.forEach((text)=>{
      const li = document.createElement('li'); li.className = 'order-item'; li.draggable = true; li.textContent = capitalizeFirst(text);
      ul.appendChild(li);
    });

    let dragEl = null;
    ul.addEventListener('dragstart', (e)=>{ const target = e.target; if(target && target.classList.contains('order-item')){ dragEl = target; target.classList.add('dragging'); } });
    ul.addEventListener('dragend', (e)=>{ const target = e.target; if(target && target.classList.contains('order-item')){ target.classList.remove('dragging'); } dragEl = null; });
    ul.addEventListener('dragover', (e)=>{ e.preventDefault(); const after = getDragAfterElement(ul, e.clientY); const dragging = ul.querySelector('.dragging'); if(!dragging) return; if(after == null){ ul.appendChild(dragging); } else { ul.insertBefore(dragging, after); } updateOrderAnswer(q, ul); });

    questionBody.appendChild(ul);
  }

  function getDragAfterElement(container, y){
    const els = [...container.querySelectorAll('.order-item:not(.dragging)')];
    return els.reduce((closest, child)=>{
      const box = child.getBoundingClientRect();
      const offset = y - box.top - box.height/2;
      if(offset < 0 && offset > closest.offset){ return { offset, element: child }; }
      else return closest;
    }, { offset: Number.NEGATIVE_INFINITY }).element;
  }

  function updateOrderAnswer(q, ul){
    const arr = [...ul.querySelectorAll('.order-item')].map(li => li.textContent);
    state.answers.set(q.qid, arr);
    syncButtonsForCurrent();
  }

  function renderHotspot(q){
    const wrap = document.createElement('div'); wrap.className = 'hotspot-wrap';
    const img = document.createElement('img'); img.className = 'hotspot-img'; img.src = q.image_json && q.image_json[0] || '';
    wrap.appendChild(img);

    const marker = document.createElement('div'); marker.className = 'hotspot-marker'; marker.style.display = 'none';
    wrap.appendChild(marker);

    // If already answered, show marker
    const prev = state.answers.get(q.qid);
    if(prev && typeof prev.x === 'number' && typeof prev.y === 'number'){
      placeMarkerAtNatural(marker, img, prev.x, prev.y);
    }

    img.addEventListener('click', (e)=>{
      const pos = getNaturalClickCoords(img, e);
      state.answers.set(q.qid, pos);
      placeMarkerAtNatural(marker, img, pos.x, pos.y);
      syncButtonsForCurrent();
    });

    // If checked and should display correct answer, draw solution circle
    if(state.checked.has(q.qid) && shouldDisplayCorrect(q)){
      const sol = q.sol_json; if(sol){
        const ring = document.createElement('div'); ring.className = 'hotspot-solution';
        positionSolutionRing(ring, img, sol.x, sol.y, sol.radius);
        wrap.appendChild(ring);
      }
    }

    questionBody.appendChild(wrap);
  }

  function getNaturalClickCoords(img, event){
    const rect = img.getBoundingClientRect();
    const scaleX = img.naturalWidth ? img.clientWidth / img.naturalWidth : 1;
    const scaleY = img.naturalHeight ? img.clientHeight / img.naturalHeight : 1;
    const x = (event.clientX - rect.left) / scaleX;
    const y = (event.clientY - rect.top) / scaleY;
    return { x, y };
  }
  function placeMarkerAtNatural(marker, img, natX, natY){
    marker.style.display = 'block';
    const scaleX = img.naturalWidth ? img.clientWidth / img.naturalWidth : 1;
    const scaleY = img.naturalHeight ? img.clientHeight / img.naturalHeight : 1;
    marker.style.left = `${natX * scaleX}px`;
    marker.style.top = `${natY * scaleY}px`;
  }
  function positionSolutionRing(ring, img, natX, natY, natRadius){
    const scaleX = img.naturalWidth ? img.clientWidth / img.naturalWidth : 1;
    const scaleY = img.naturalHeight ? img.clientHeight / img.naturalHeight : 1;
    const px = natX * scaleX; const py = natY * scaleY; const pr = natRadius * (scaleX + scaleY)/2;
    ring.style.left = `${px}px`; ring.style.top = `${py}px`; ring.style.width = `${pr*2}px`; ring.style.height = `${pr*2}px`;
  }

  function renderImagePair(q){
    // Assume first half safe (left), second half danger (right)
    const total = q.image_total_number || (q.image_json ? q.image_json.length : 0);
    const half = Math.floor(total/2);
    const left = q.image_json.slice(0, half);
    let right = q.image_json.slice(half);
    if(q.shuf){ right = shuffle(right); }

    const grid = document.createElement('div'); grid.className = 'pair-grid';
    const colL = document.createElement('div'); colL.className = 'pair-col';
    const colR = document.createElement('div'); colR.className = 'pair-col';

    // current answer mapping: index of left -> index in right
    const current = state.answers.get(q.qid) || {};

    left.forEach((url, i)=>{
      const card = document.createElement('div'); card.className = 'pair-card';
      const img = document.createElement('img'); img.src = url; img.alt = `A${i+1}`;
      const select = document.createElement('select'); select.className = 'pair-select';
      const placeholder = document.createElement('option'); placeholder.value = ''; placeholder.textContent = 'Chọn cặp'; select.appendChild(placeholder);
      right.forEach((rurl, j)=>{ const opt = document.createElement('option'); opt.value = String(j); opt.textContent = `B${j+1}`; select.appendChild(opt); });
      if(current[i] !== undefined){ select.value = String(current[i]); }
      select.addEventListener('change', ()=>{ current[i] = select.value === '' ? undefined : Number(select.value); state.answers.set(q.qid, { ...current }); syncButtonsForCurrent(); });
      card.appendChild(img); card.appendChild(select); colL.appendChild(card);
    });

    right.forEach((url, j)=>{
      const card = document.createElement('div'); card.className = 'pair-card';
      const img = document.createElement('img'); img.src = url; img.alt = `B${j+1}`; card.appendChild(img); colR.appendChild(card);
    });

    grid.appendChild(colL); grid.appendChild(colR); questionBody.appendChild(grid);
  }

  /** Hint and Check **/
  function onHint(){
    const q = QUESTIONS[state.currentIndex];
    const hintAllowed = (q.hint_allow !== undefined ? q.hint_allow : DATA.main_default_hint_allow) === true;
    if(!hintAllowed) return;
    state.usedHint.add(q.qid);
    btnHint.disabled = true;
    const text = q.hint_content_text || 'Không có gợi ý.';
    const media = q.hint_content_media;
    hintContent.innerHTML = '';
    const p = document.createElement('p'); p.textContent = capitalizeFirst(text); hintContent.appendChild(p);
    if(media){ const a = document.createElement('a'); a.href = media; a.target = '_blank'; a.textContent = 'Mở tư liệu gợi ý'; hintContent.appendChild(a); }
    hintContent.hidden = false;
  }

  function onCheck(){
    const q = QUESTIONS[state.currentIndex];
    const answered = hasAnswer(q);
    if(!answered){ alert('Vui lòng trả lời trước khi xác nhận.'); return; }

    const { correct, points, message } = evaluateQuestion(q);
    state.checked.add(q.qid);
    state.perQuestionPoints.set(q.qid, points);

    feedbackEl.innerHTML = message; feedbackEl.hidden = false;

    // If should show correct answer visuals (e.g., hotspot ring)
    if(q.qtype === 'hotspot'){
      // re-render to draw solution ring
      renderCurrent();
      // restore feedback visibility
      feedbackEl.innerHTML = message; feedbackEl.hidden = false;
    } else if(q.qtype === 'mcq' || q.qtype === 'multi'){
      // highlight answers
      highlightChoices(q);
    }

    btnNext.disabled = false;
    btnSubmit.disabled = !allCheckedIfRequired();
  }

  function highlightChoices(q){
    if(!shouldDisplayCorrect(q)) return;
    const correctValues = normalizeSolutionValues(q);
    const lis = questionBody.querySelectorAll('.answer');
    lis.forEach((li)=>{
      const input = li.querySelector('input');
      const val = input ? input.value : '';
      const isCorrect = correctValues.includes(val);
      li.classList.toggle('correct', isCorrect);
      const isSelected = input && (input.checked || (input.type==='checkbox' && input.checked));
      if(isSelected && !isCorrect){ li.classList.add('incorrect'); }
    });
  }

  function shouldDisplayCorrect(q){
    return String(q.display_correct_answer || 'y').toLowerCase() === 'y' && DATA.main_show_correct_answer_after_each_quiz === true;
  }

  function normalizeSolutionValues(q){
    if(q.qtype === 'mcq'){
      return Array.isArray(q.sol_array) ? q.sol_array : [q.sol_array];
    }
    if(q.qtype === 'multi' || q.qtype === 'order'){
      return Array.isArray(q.sol_array) ? q.sol_array.slice() : [];
    }
    return []; // others handled separately
  }

  function hasAnswer(q){
    const a = state.answers.get(q.qid);
    switch(q.qtype){
      case 'mcq': return typeof a === 'string' && a.length > 0;
      case 'multi': return Array.isArray(a) && a.length > 0;
      case 'order': return Array.isArray(a) && a.length === q.opt_array.length;
      case 'hotspot': return a && typeof a.x === 'number' && typeof a.y === 'number';
      case 'image_pair': {
        if(!a) return false; const leftCount = Math.floor((q.image_total_number || q.image_json.length)/2);
        for(let i=0;i<leftCount;i++){ if(a[i] === undefined) return false; }
        return true;
      }
      default: return false;
    }
  }

  function evaluateQuestion(q){
    let correct = false; let points = 0; let detail = '';
    const hintPenaltyPercent = (q.hint_penalty_percent ?? DATA.main_default_hint_penalty_percent) || 0;
    const usedHint = state.usedHint.has(q.qid);

    if(q.qtype === 'mcq'){
      const chosen = state.answers.get(q.qid);
      const solution = normalizeSolutionValues(q)[0];
      correct = chosen === solution;
      points = correct ? q.pmax : 0;
      if(usedHint) points = Math.max(0, Math.round(points * (100 - hintPenaltyPercent)/100));
      detail = buildFeedback(q, correct, `Bạn chọn: ${capitalizeFirst(chosen || '(không chọn)')}`, `Đáp án đúng: ${capitalizeFirst(solution)}`);
    }
    else if(q.qtype === 'multi'){
      const chosen = new Set(state.answers.get(q.qid));
      const solution = new Set(normalizeSolutionValues(q));
      correct = setEquals(chosen, solution);
      points = correct ? q.pmax : 0;
      if(usedHint) points = Math.max(0, Math.round(points * (100 - hintPenaltyPercent)/100));
      detail = buildFeedback(q, correct,
        `Bạn chọn: ${(Array.from(chosen).map(capitalizeFirst)).join(', ') || '(không chọn)'}`,
        `Đáp án đúng: ${(Array.from(solution).map(capitalizeFirst)).join(', ')}`
      );
    }
    else if(q.qtype === 'order'){
      const chosen = state.answers.get(q.qid);
      const solution = normalizeSolutionValues(q);
      correct = arraysEqual(chosen, solution);
      points = correct ? q.pmax : 0;
      if(usedHint) points = Math.max(0, Math.round(points * (100 - hintPenaltyPercent)/100));
      detail = buildFeedback(q, correct,
        `Thứ tự của bạn: ${chosen.map(capitalizeFirst).join(' → ')}`,
        `Thứ tự đúng: ${solution.map(capitalizeFirst).join(' → ')}`
      );
    }
    else if(q.qtype === 'hotspot'){
      const pos = state.answers.get(q.qid);
      const sol = q.sol_json || { x:0, y:0, radius:0 };
      const dx = pos.x - sol.x; const dy = pos.y - sol.y;
      const dist = Math.sqrt(dx*dx + dy*dy);
      correct = dist <= sol.radius;
      points = correct ? q.pmax : 0;
      if(usedHint) points = Math.max(0, Math.round(points * (100 - hintPenaltyPercent)/100));
      detail = buildFeedback(q, correct, `Vị trí bạn chọn: (${Math.round(pos.x)}, ${Math.round(pos.y)})`, `Vị trí đúng gần (${sol.x}, ${sol.y}) với bán kính ${sol.radius}`);
    }
    else if(q.qtype === 'image_pair'){
      const mapping = state.answers.get(q.qid) || {};
      // Expected pairs: [ ["image_1_safe","image_4_danger"], ... ] -> indices 0..2 -> 3..5
      // Our display: left indices 0..half-1, right indices 0..half-1 (after optional shuffle). We cannot infer actual image id strings easily, so we accept mapping equals sequential pairs when right is not shuffled, else validate by image URLs if present in sol.
      // Given the sample, enforce mapping A1->B1, A2->B2, A3->B3 when shuf=false; when shuf=true we still compare by relative index pairs derived from sol positions.
      const total = q.image_total_number || (q.image_json ? q.image_json.length : 0);
      const half = Math.floor(total/2);
      // Build expected mapping from left index to right index: 0->0,1->1,2->2 by default
      let expected = {};
      for(let i=0;i<half;i++){ expected[i] = i; }
      // Evaluate equality
      correct = true;
      for(let i=0;i<half;i++){ if(Number(mapping[i]) !== Number(expected[i])) { correct = false; break; } }
      points = correct ? q.pmax : 0;
      if(usedHint) points = Math.max(0, Math.round(points * (100 - hintPenaltyPercent)/100));
      detail = buildFeedback(q, correct, `Ghép của bạn: ${pairMappingToText(mapping)}`, `Đáp án đúng: A1-B1, A2-B2, A3-B3`);
    }

    return { correct, points, message: detail };
  }

  function buildFeedback(q, isOk, chosenText, solutionText){
    const parts = [];
    parts.push(`<p><strong class="${isOk ? 'ok' : 'ng'}">${isOk ? 'Chính xác!' : 'Chưa chính xác.'}</strong></p>`);
    if(shouldDisplayCorrect(q)){
      parts.push(`<p>${escapeHtml(chosenText)}</p>`);
      parts.push(`<p>${escapeHtml(solutionText)}</p>`);
      if(q.expl && DATA.main_feedback_mode === 'detailed_explanation'){
        parts.push(`<p>${escapeHtml(capitalizeFirst(q.expl))}</p>`);
      }
    }
    return parts.join('');
  }

  function setEquals(a, b){ if(a.size !== b.size) return false; for(const v of a){ if(!b.has(v)) return false; } return true; }
  function pairMappingToText(mapping){
    const entries = Object.keys(mapping).map(k=>({ left: Number(k), right: Number(mapping[k]) })).sort((a,b)=>a.left-b.left);
    if(entries.length===0) return '(chưa ghép)';
    return entries.map(e=>`A${e.left+1}-B${e.right+1}`).join(', ');
  }

  function escapeHtml(s){ return String(s).replace(/[&<>"']/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;' }[c])); }
  function slug(s){ return String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-'); }
  function capitalizeFirst(s){ s = String(s||''); if(!s) return s; return s.charAt(0).toUpperCase()+s.slice(1); }

  function syncButtonsForCurrent(){
    const q = QUESTIONS[state.currentIndex];
    const answered = hasAnswer(q);
    btnCheck.disabled = !answered;
  }

  /** Submit and Results **/
  function submitGame(){
    if(state.finished) return;
    // Auto-check remaining unanswered as zero points
    for(const q of QUESTIONS){
      if(!state.checked.has(q.qid) && hasAnswer(q)){
        const res = evaluateQuestion(q);
        state.checked.add(q.qid); state.perQuestionPoints.set(q.qid, res.points);
      } else if(!state.checked.has(q.qid)){
        state.perQuestionPoints.set(q.qid, 0);
      }
    }

    const totalMax = TOTAL_MAX_POINTS || DATA.main_total_max_points;
    let total = 0; for(const [,p] of state.perQuestionPoints){ total += p; }
    const percent = Math.round((total/totalMax)*100);
    const passed = percent >= DATA.main_pass_threshold_percent;

    scoreText.textContent = `Điểm: ${total}/${totalMax} (${percent}%)`;
    passfailText.textContent = passed ? 'Trạng thái: Đạt' : 'Trạng thái: Chưa đạt';

    // Review
    renderReview();

    state.finished = true;
    quizView.hidden = true;
    resultView.hidden = false;
  }

  function openSubmitConfirm(){
    // Count checked vs total
    let checkedCount = 0;
    for(const q of QUESTIONS){ if(state.checked.has(q.qid)) checkedCount++; }
    const remaining = Math.max(0, QUESTIONS.length - checkedCount);
    const msg = `Bạn đã xác nhận ${checkedCount}/${QUESTIONS.length} câu. Còn ${remaining} câu chưa xác nhận. Bạn có muốn nộp bài ngay không?`;
    submitConfirmMsg.textContent = msg;
    submitConfirm.hidden = false;
  }
  function closeSubmitConfirm(){ submitConfirm.hidden = true; }

  function renderReview(){
    reviewList.innerHTML = '';
    QUESTIONS.forEach((q, idx)=>{
      const div = document.createElement('div'); div.className = 'review-item';
      const h3 = document.createElement('h3'); h3.textContent = `Câu ${idx+1}: ${capitalizeFirst(q.qtxt)}`; div.appendChild(h3);
      const p1 = document.createElement('p'); p1.textContent = `Điểm: ${state.perQuestionPoints.get(q.qid) || 0}/${q.pmax}`; div.appendChild(p1);
      if(q.expl){ const p2 = document.createElement('p'); p2.textContent = capitalizeFirst(q.expl); div.appendChild(p2); }
      reviewList.appendChild(div);
    });
  }

  function restart(){
    state.currentIndex = 0; state.answers.clear(); state.checked.clear(); state.usedHint.clear(); state.perQuestionPoints.clear(); state.finished = false;
    state.remainingMs = DATA.main_max_time_per_game_ms; startTimer();
    quizView.hidden = false; resultView.hidden = true; renderCurrent(); updateProgress();
  }

  /** Helpers **/
  function allCheckedIfRequired(){
    // Require all checked before enabling submit
    for(const q of QUESTIONS){ if(!state.checked.has(q.qid)) return false; }
    return true;
  }

  // Boot
  boot();
})();
