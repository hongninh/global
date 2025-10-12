(async function(){
  'use strict';
  const $ = (id)=>document.getElementById(id);

  const {
    DATA,
    RAW_QUESTIONS,
    VISIBLE_QUESTIONS,
    QUESTIONS,
    TOTAL_MAX_POINTS,
    state,
    utils,
    isHiddenQuestion,
  } = await window.GlobalQuiz.load();

  function capitalizeFirst(s){ s = String(s||''); if(!s) return s; return s.charAt(0).toUpperCase()+s.slice(1); }
  function slug(s){ return String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-'); }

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

  init();

  function init(){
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
      timerEl.textContent = utils.formatMs(state.remainingMs);
      if(state.remainingMs <= 0){ state.remainingMs = 0; clearInterval(state.timerId); submitGame(); }
    };
    timerEl.textContent = utils.formatMs(state.remainingMs);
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
    if(total === 0){ progressBar.style.width = '0%'; progressLabel.textContent = 'Câu 0/0'; return; }
    const current = state.currentIndex + 1;
    const percent = Math.round((current/total)*100);
    progressBar.style.width = `${percent}%`;
    progressLabel.textContent = `Câu ${current}/${total}`;
  }

  function clearNode(el){ while(el.firstChild) el.removeChild(el.firstChild); }

  function renderCurrent(){
    if(QUESTIONS.length === 0){
      questionText.textContent = 'Không có câu hỏi khả dụng.';
      clearNode(mediaContainer); clearNode(questionBody);
      hintContent.hidden = true; hintContent.textContent = '';
      feedbackEl.hidden = true; feedbackEl.textContent = '';
      btnPrev.disabled = true; btnNext.disabled = true; btnSubmit.disabled = true; btnHint.disabled = true;
      return;
    }
    const q = QUESTIONS[state.currentIndex];
    renderDebug(q);
    questionText.textContent = capitalizeFirst(q.qtxt);
    clearNode(mediaContainer); clearNode(questionBody);
    hintContent.hidden = true; hintContent.textContent = '';
    feedbackEl.hidden = true; feedbackEl.textContent = '';

    renderMedia(q);
    switch(q.qtype){
      case 'mcq': renderMCQ(q); break;
      case 'multi': renderMulti(q); break;
      case 'order': renderOrder(q); break;
      case 'hotspot': renderHotspot(q); break;
      case 'image_pair': renderImagePair(q); break;
      default: questionBody.textContent = 'Loại câu hỏi chưa được hỗ trợ.';
    }

    const isFirst = state.currentIndex === 0;
    btnPrev.disabled = isFirst;
    btnNext.hidden = false;
    btnSubmit.hidden = false;
    const alreadyChecked = state.checked.has(q.qid);
    btnNext.disabled = !alreadyChecked;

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
    for(const s of scripts){ const src = s.getAttribute('src') || ''; if(src.includes('game_data.js')) return src; }
    return '(inline/overridden)';
  }

  function renderMedia(q){
    if(!q.image_json || q.image_json.length === 0) return;
    if(q.media_placement === 'background' && q.qtype === 'hotspot') return;
    for(const url of q.image_json){ const img = document.createElement('img'); img.alt = ''; img.src = url; mediaContainer.appendChild(img); }
  }

  function syncButtonsForCurrent(){
    const q = QUESTIONS[state.currentIndex];
    const answered = hasAnswer(q);
    btnCheck.disabled = !answered;
  }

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
    if(!hasAnswer(q)){ alert('Vui lòng trả lời trước khi xác nhận.'); return; }
    const { correct, points, message } = evaluateQuestion(q);
    state.checked.add(q.qid); state.perQuestionPoints.set(q.qid, points);
    feedbackEl.innerHTML = message; feedbackEl.hidden = false;
    if(q.qtype === 'hotspot'){ renderCurrent(); feedbackEl.innerHTML = message; feedbackEl.hidden = false; }
    else if(q.qtype === 'mcq' || q.qtype === 'multi'){ highlightChoices(q); }
    btnNext.disabled = false;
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
    if(q.qtype === 'mcq') return Array.isArray(q.sol_array) ? q.sol_array : [q.sol_array];
    if(q.qtype === 'multi' || q.qtype === 'order') return Array.isArray(q.sol_array) ? q.sol_array.slice() : [];
    return [];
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
        for(let i=0;i<leftCount;i++){ if(a[i] === undefined) return false; } return true;
      }
      default: return false;
    }
  }

  function evaluateQuestion(q){
    let points = 0; let correct = false; let detail = '';
    const hintPenaltyPercent = (q.hint_penalty_percent ?? DATA.main_default_hint_penalty_percent) || 0;
    const usedHint = state.usedHint.has(q.qid);

    if(q.qtype === 'mcq'){
      const chosen = state.answers.get(q.qid);
      const solution = normalizeSolutionValues(q)[0];
      correct = chosen === solution; points = correct ? q.pmax : 0; if(usedHint) points = Math.max(0, Math.round(points * (100 - hintPenaltyPercent)/100));
      detail = buildFeedback(q, correct, `Bạn chọn: ${capitalizeFirst(chosen || '(không chọn)')}`, `Đáp án đúng: ${capitalizeFirst(solution)}`);
    } else if(q.qtype === 'multi'){
      const chosen = new Set(state.answers.get(q.qid)); const solution = new Set(normalizeSolutionValues(q));
      correct = utils.setEquals(chosen, solution); points = correct ? q.pmax : 0; if(usedHint) points = Math.max(0, Math.round(points * (100 - hintPenaltyPercent)/100));
      detail = buildFeedback(q, correct, `Bạn chọn: ${(Array.from(chosen).map(capitalizeFirst)).join(', ') || '(không chọn)'}`, `Đáp án đúng: ${(Array.from(solution).map(capitalizeFirst)).join(', ')}`);
    } else if(q.qtype === 'order'){
      const chosen = state.answers.get(q.qid); const solution = normalizeSolutionValues(q);
      correct = utils.arraysEqual(chosen, solution); points = correct ? q.pmax : 0; if(usedHint) points = Math.max(0, Math.round(points * (100 - hintPenaltyPercent)/100));
      detail = buildFeedback(q, correct, `Thứ tự của bạn: ${chosen.map(capitalizeFirst).join(' → ')}`, `Thứ tự đúng: ${solution.map(capitalizeFirst).join(' → ')}`);
    } else if(q.qtype === 'hotspot'){
      const pos = state.answers.get(q.qid); const sol = q.sol_json || { x:0, y:0, radius:0 };
      const dx = pos.x - sol.x; const dy = pos.y - sol.y; const dist = Math.sqrt(dx*dx + dy*dy);
      correct = dist <= sol.radius; points = correct ? q.pmax : 0; if(usedHint) points = Math.max(0, Math.round(points * (100 - hintPenaltyPercent)/100));
      detail = buildFeedback(q, correct, `Vị trí bạn chọn: (${Math.round(pos.x)}, ${Math.round(pos.y)})`, `Vị trí đúng gần (${sol.x}, ${sol.y}) với bán kính ${sol.radius}`);
    } else if(q.qtype === 'image_pair'){
      const mapping = state.answers.get(q.qid) || {}; const total = q.image_total_number || (q.image_json ? q.image_json.length : 0); const half = Math.floor(total/2);
      let expected = {}; for(let i=0;i<half;i++){ expected[i] = i; }
      correct = true; for(let i=0;i<half;i++){ if(Number(mapping[i]) !== Number(expected[i])) { correct = false; break; } }
      points = correct ? q.pmax : 0; if(usedHint) points = Math.max(0, Math.round(points * (100 - hintPenaltyPercent)/100));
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
      if(q.expl && DATA.main_feedback_mode === 'detailed_explanation') parts.push(`<p>${escapeHtml(capitalizeFirst(q.expl))}</p>`);
    }
    return parts.join('');
  }

  function escapeHtml(s){ return String(s).replace(/[&<>"']/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;' }[c])); }
  function pairMappingToText(mapping){ const entries = Object.keys(mapping).map(k=>({ left: Number(k), right: Number(mapping[k]) })).sort((a,b)=>a.left-b.left); if(entries.length===0) return '(chưa ghép)'; return entries.map(e=>`A${e.left+1}-B${e.right+1}`).join(', '); }

  function openSubmitConfirm(){ let checkedCount = 0; for(const q of QUESTIONS){ if(state.checked.has(q.qid)) checkedCount++; } const remaining = Math.max(0, QUESTIONS.length - checkedCount); const msg = `Bạn đã xác nhận ${checkedCount}/${QUESTIONS.length} câu. Còn ${remaining} câu chưa xác nhận. Bạn có muốn nộp bài ngay không?`; submitConfirmMsg.textContent = msg; submitConfirm.hidden = false; }
  function closeSubmitConfirm(){ submitConfirm.hidden = true; }

  function submitGame(){
    if(state.finished) return;
    for(const q of QUESTIONS){ if(!state.checked.has(q.qid) && hasAnswer(q)){ const res = evaluateQuestion(q); state.checked.add(q.qid); state.perQuestionPoints.set(q.qid, res.points); } else if(!state.checked.has(q.qid)){ state.perQuestionPoints.set(q.qid, 0); } }
    const totalMax = TOTAL_MAX_POINTS || DATA.main_total_max_points; let total = 0; for(const [,p] of state.perQuestionPoints){ total += p; }
    const percent = Math.round((total/totalMax)*100); const passed = percent >= DATA.main_pass_threshold_percent;
    scoreText.textContent = `Điểm: ${total}/${totalMax} (${percent}%)`; passfailText.textContent = passed ? 'Trạng thái: Đạt' : 'Trạng thái: Chưa đạt';
    renderReview(); state.finished = true; $('quiz-view').hidden = true; $('result-view').hidden = false;
  }

  function renderReview(){ reviewList.innerHTML = ''; QUESTIONS.forEach((q, idx)=>{ const div = document.createElement('div'); div.className = 'review-item'; const h3 = document.createElement('h3'); h3.textContent = `Câu ${idx+1}: ${capitalizeFirst(q.qtxt)}`; div.appendChild(h3); const p1 = document.createElement('p'); p1.textContent = `Điểm: ${state.perQuestionPoints.get(q.qid) || 0}/${q.pmax}`; div.appendChild(p1); if(q.expl){ const p2 = document.createElement('p'); p2.textContent = capitalizeFirst(q.expl); div.appendChild(p2); } reviewList.appendChild(div); }); }

})();
