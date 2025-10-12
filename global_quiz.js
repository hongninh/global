(function(){
  'use strict';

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
  function setEquals(a, b){ if(a.size !== b.size) return false; for(const v of a){ if(!b.has(v)) return false; } return true; }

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

  async function load(options){
    const opts = Object.assign({ allowOverrideFromURL: true }, options || {});
    let data = window.GAME_DATA;

    if(opts.allowOverrideFromURL){
      try{
        const url = new URL(window.location.href);
        const dataUrl = url.searchParams.get('data_url');
        if(dataUrl){
          const res = await fetch(dataUrl, { cache: 'no-store' });
          if(res.ok){
            try {
              const json = await res.json();
              data = json;
            } catch(_e){
              // If not JSON, ignore override
            }
          }
        }
      }catch(_e){ /* ignore */ }
    }

    const RAW_QUESTIONS = Array.isArray(data?.EachQuiz) ? data.EachQuiz : [];
    const VISIBLE_QUESTIONS = RAW_QUESTIONS.filter(q => !isHiddenQuestion(q));
    const QUESTIONS = (data?.main_shuffle_questions_order ? shuffle(VISIBLE_QUESTIONS) : VISIBLE_QUESTIONS)
      .slice(0, Number(data?.main_total_questions) || VISIBLE_QUESTIONS.length);
    const TOTAL_MAX_POINTS = QUESTIONS.reduce((sum, q) => sum + (Number(q.pmax) || 0), 0);

    const state = {
      currentIndex: 0,
      answers: new Map(),
      checked: new Set(),
      usedHint: new Set(),
      perQuestionPoints: new Map(),
      startedAt: Date.now(),
      remainingMs: data?.main_max_time_per_game_ms || 0,
      timerId: null,
      finished: false,
    };

    return {
      DATA: data,
      RAW_QUESTIONS,
      VISIBLE_QUESTIONS,
      QUESTIONS,
      TOTAL_MAX_POINTS,
      state,
      utils: { formatMs, shuffle, arraysEqual, setEquals },
      isHiddenQuestion,
    };
  }

  window.GlobalQuiz = { load, utils: { formatMs, shuffle, arraysEqual, setEquals }, isHiddenQuestion };
})();
