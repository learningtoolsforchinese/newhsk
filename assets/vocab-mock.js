(function () {
  let state = {
    L: 1,
    words: [],
    doneSet: new Set(),
    onSyncDone: null,
    count: 10,
    scope: 'all',      // 'all' | 'todo'
    section: 'mixed',  // 'mixed' | 'listen_tf' | 'listen_mcq' | 'read_match' | 'read_mcq'
    questions: [],
    answers: {},
    cur: 0,
    timerSec: 300,
    totalSec: 300,
    paused: false,
    submitted: false,
    timerId: null,
    hintShown: false,
  };

  function stopTimer() {
    if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
  }

  function fmt(sec) {
    const m = Math.floor(sec / 60), s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pickIndices() {
    let idxs = state.words.map((_, i) => i);
    if (state.scope === 'todo') {
      const todo = idxs.filter(i => !state.doneSet.has(i));
      if (todo.length >= 5) idxs = todo;
    }
    return shuffle(idxs);
  }

  function pickDistractors(targetIdx, poolIdxs, needed) {
    const targetHz = state.words[targetIdx][0];
    const picked = [];
    for (const i of shuffle(poolIdxs)) {
      if (i !== targetIdx && state.words[i][0] !== targetHz && !picked.includes(i)) {
        picked.push(i);
        if (picked.length === needed) break;
      }
    }
    return picked;
  }

  function buildQuestions() {
    const poolIdxs = pickIndices();
    const qs = [];
    const types = state.section === 'mixed'
      ? ['listen_tf', 'listen_mcq', 'read_match', 'read_mcq']
      : [state.section];

    let cursor = 0;
    const nextIdx = () => {
      if (cursor >= poolIdxs.length) cursor = 0;
      return poolIdxs[cursor++];
    };

    for (let q = 0; q < state.count; q++) {
      const t = types[q % types.length];
      if (t === 'listen_tf') {
        const idx = nextIdx();
        const isTrue = Math.random() < 0.5;
        let shownIdx = idx;
        if (!isTrue) {
          const dist = pickDistractors(idx, poolIdxs, 1);
          if (dist.length) shownIdx = dist[0];
        }
        qs.push({
          type: 'listen_tf',
          wordIdx: idx,
          shownIdx,
          isTrue: shownIdx === idx,
        });
      } else if (t === 'listen_mcq') {
        const idx = nextIdx();
        const dist = pickDistractors(idx, poolIdxs, 3);
        const optIdxs = shuffle([idx, ...dist]);
        qs.push({
          type: 'listen_mcq',
          wordIdx: idx,
          optIdxs,
          answer: optIdxs.indexOf(idx),
        });
      } else if (t === 'read_match') {
        const items = [];
        for (let k = 0; k < 5; k++) {
          let cand = nextIdx();
          let guard = 0;
          while (items.includes(cand) && guard++ < 20) cand = nextIdx();
          items.push(cand);
        }
        const shuffledDefs = shuffle(items);
        qs.push({
          type: 'read_match',
          wordIdxs: items,        // 5 Chinese words
          defIdxs: shuffledDefs,  // 5 shuffled definitions A..E
          // correct answer for row r is defIdxs.indexOf(wordIdxs[r])
        });
      } else {
        const idx = nextIdx();
        const dist = pickDistractors(idx, poolIdxs, 3);
        const optIdxs = shuffle([idx, ...dist]);
        qs.push({
          type: 'read_mcq',
          wordIdx: idx,
          optIdxs,
          answer: optIdxs.indexOf(idx),
        });
      }
    }
    state.questions = qs;
    state.answers = {};
    state.cur = 0;
    state.submitted = false;
    state.paused = false;
    state.hintShown = false;
    state.totalSec = state.count * 30;
    state.timerSec = state.totalSec;
    stopTimer();
    state.timerId = setInterval(() => {
      if (!state.paused && !state.submitted && state.timerSec > 0) {
        state.timerSec--;
        const el = document.getElementById('vmTimer');
        if (el) el.textContent = fmt(state.timerSec);
        if (state.timerSec === 0) {
          state.submitted = true;
          render();
        }
      }
    }, 1000);
  }

  function isAnswered(i) {
    const q = state.questions[i];
    const a = state.answers[i];
    if (!q || a === undefined) return false;
    if (q.type === 'read_match') {
      return Array.isArray(a) && a.length === q.wordIdxs.length && a.every(v => v !== null && v !== undefined && v !== '');
    }
    return true;
  }

  function isCorrect(i) {
    const q = state.questions[i];
    const a = state.answers[i];
    if (!q || a === undefined) return false;
    if (q.type === 'listen_tf') return a === q.isTrue;
    if (q.type === 'listen_mcq' || q.type === 'read_mcq') return a === q.answer;
    if (q.type === 'read_match') {
      if (!Array.isArray(a)) return false;
      return q.wordIdxs.every((wIdx, r) => Number(a[r]) === q.defIdxs.indexOf(wIdx));
    }
    return false;
  }

  function wordDefHtml(w) {
    return (w[3] ? '<span class="ekm">' + w[3] + '</span>' : '') + (w[3] && w[2] ? ', ' : '') + (w[2] || '');
  }

  function renderSetupBar() {
    const secOpts = [
      ['mixed', '全真模拟'],
      ['listen_tf', '听力判断'],
      ['listen_mcq', '听音选词'],
      ['read_match', '阅读配对'],
      ['read_mcq', '选词辨义'],
    ];
    return (
      '<div class="card" style="margin-top:0;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between">' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' +
          '<button type="button" class="chip' + (state.count === 10 ? ' on' : '') + '" data-cnt="10">10 题</button>' +
          '<button type="button" class="chip' + (state.count === 20 ? ' on' : '') + '" data-cnt="20">20 题</button>' +
          '<button type="button" class="chip' + (state.scope === 'all' ? ' on' : '') + '" data-scp="all">本级全部</button>' +
          '<button type="button" class="chip' + (state.scope === 'todo' ? ' on' : '') + '" data-scp="todo">仅练还没会</button>' +
        '</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' +
          secOpts.map(([k, lbl]) => '<button type="button" class="chip' + (state.section === k ? ' on' : '') + '" data-sec="' + k + '">' + lbl + '</button>').join('') +
        '</div>' +
      '</div>'
    );
  }

  function renderResults() {
    stopTimer();
    let score = 0;
    const masteredIdxs = [];
    state.questions.forEach((q, i) => {
      if (isCorrect(i)) {
        score++;
        if (q.type === 'read_match') masteredIdxs.push(...q.wordIdxs);
        else masteredIdxs.push(q.wordIdx);
      }
    });
    const pct = Math.round(score * 100 / state.questions.length);
    const usedSec = state.totalSec - state.timerSec;
    const pass = pct >= 60;

    const reviewHtml = state.questions.map((q, i) => {
      const ok = isCorrect(i);
      if (q.type === 'read_match') {
        const rows = q.wordIdxs.map((wIdx, r) => {
          const w = state.words[wIdx];
          return '<div><b>' + w[0] + '</b> (' + w[1] + ') → ' + wordDefHtml(w) + '</div>';
        }).join('');
        return '<div class="fb ' + (ok ? 'ok' : 'no') + '"><strong>' + (i + 1) + '. 阅读配对 ' + (ok ? '✓ 全部正确' : '✗ 有配对错误') + '</strong>' + rows + '</div>';
      }
      const w = state.words[q.wordIdx];
      return (
        '<div class="fb ' + (ok ? 'ok' : 'no') + '" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
          '<div><strong>' + (i + 1) + '. ' + w[0] + '</strong> (' + w[1] + ') — ' + wordDefHtml(w) + '</div>' +
          '<button type="button" class="spk" data-say="' + w[0].replace(/"/g, '&quot;') + '">🔊</button>' +
        '</div>'
      );
    }).join('');

    return (
      renderSetupBar() +
      '<div class="card">' +
        '<div style="text-align:center;padding:12px 0 16px;border-bottom:1px solid #eee">' +
          '<div style="font-size:46px;font-weight:900;color:var(--ac)">' + pct + '% <span style="font-size:22px">(' + score + '/' + state.questions.length + ')</span></div>' +
          '<h2>' + (pass ? '🎉 模拟合格！ជាប់តេស្ត!' : '💪 未达 60%，再接再厉！') + '</h2>' +
          '<div style="font-size:13.5px;color:#666">用时 ' + fmt(usedSec) + '</div>' +
          '<div style="display:flex;justify-content:center;gap:10px;margin-top:14px;flex-wrap:wrap">' +
            (masteredIdxs.length ? '<button type="button" class="btn-primary" id="vmSync">✓ 将答对的 ' + masteredIdxs.length + ' 词标记为已会</button>' : '') +
            '<button type="button" class="btn-ghost" id="vmRestart">🔄 再做一套模拟题</button>' +
          '</div>' +
        '</div>' +
        reviewHtml +
      '</div>'
    );
  }

  function renderQuestion() {
    const q = state.questions[state.cur];
    const showPy = state.L <= 2; // Real HSK shows pinyin for levels 1-2, hanzi-only for 3-9
    const TYPE_NAMES = {
      listen_tf: '听力第一部分 · 听音判断正误 (Listening T/F)',
      listen_mcq: '听力第二部分 · 听音选词 (Listening MCQ)',
      read_match: '阅读配对 · 词义匹配 A–E (Reading Match)',
      read_mcq: '阅读理解 · 选词辨义 (Reading MCQ)',
    };

    const navHtml = state.questions.map((_, i) => {
      const cls = 'qnum' + (i === state.cur ? ' cur' : '') + (isAnswered(i) ? ' ok' : '');
      return '<button type="button" class="' + cls + '" data-qi="' + i + '">' + (i + 1) + '</button>';
    }).join('');

    let bodyHtml = '';
    if (q.type === 'listen_tf') {
      const wAudio = state.words[q.wordIdx];
      const wShown = state.words[q.shownIdx];
      const ans = state.answers[state.cur];
      bodyHtml =
        '<div style="text-align:center;padding:18px;border-radius:14px;background:#fcfaf3;border:1.5px dashed #d6cfbc">' +
          '<div style="font-size:13px;color:#777;margin-bottom:8px">点击播放语音，判断所听词语与下方释义是否一致 / ស្ដាប់ហើយពិនិត្យអត្ថន័យ</div>' +
          '<div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap">' +
            '<button type="button" class="spk" id="vmSay" data-say="' + wAudio[0].replace(/"/g, '&quot;') + '">🔊 标准朗读</button>' +
            '<button type="button" class="spk" id="vmSaySlow" data-say="' + wAudio[0].replace(/"/g, '&quot;') + '">🐢 慢速朗读</button>' +
          '</div>' +
          '<div style="font-size:20px;font-weight:800;margin-top:14px;color:#222">' + wordDefHtml(wShown) + '</div>' +
        '</div>' +
        '<div class="opts" style="grid-template-columns:1fr 1fr">' +
          '<button type="button" class="opt' + (ans === true ? ' ok' : '') + '" data-tf="1">✓ 正确 (ត្រូវ)</button>' +
          '<button type="button" class="opt' + (ans === false ? ' ok' : '') + '" data-tf="0">✗ 错误 (ខុស)</button>' +
        '</div>';
    } else if (q.type === 'listen_mcq') {
      const wAudio = state.words[q.wordIdx];
      const ans = state.answers[state.cur];
      bodyHtml =
        '<div style="text-align:center;padding:18px;border-radius:14px;background:#fcfaf3;border:1.5px dashed #d6cfbc">' +
          '<div style="font-size:13px;color:#777;margin-bottom:8px">听语音，选出对应的汉语词语 / ស្ដាប់ហើយរើសពាក្យចិន</div>' +
          '<div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap">' +
            '<button type="button" class="spk" id="vmSay" data-say="' + wAudio[0].replace(/"/g, '&quot;') + '">🔊 标准朗读</button>' +
            '<button type="button" class="spk" id="vmSaySlow" data-say="' + wAudio[0].replace(/"/g, '&quot;') + '">🐢 慢速朗读</button>' +
          '</div>' +
        '</div>' +
        '<div class="opts">' +
          q.optIdxs.map((idx, oi) => {
            const ow = state.words[idx];
            return '<button type="button" class="opt' + (ans === oi ? ' ok' : '') + '" data-opt="' + oi + '">' +
              '<b>' + String.fromCharCode(65 + oi) + '. ' + ow[0] + '</b>' +
              (showPy ? '<div style="font-size:13px;color:var(--ac)">' + ow[1] + '</div>' : '') +
            '</button>';
          }).join('') +
        '</div>';
    } else if (q.type === 'read_match') {
      const ans = Array.isArray(state.answers[state.cur]) ? state.answers[state.cur] : Array(5).fill('');
      const letters = ['A', 'B', 'C', 'D', 'E'];
      bodyHtml =
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:8px">' +
          '<div style="display:flex;flex-direction:column;gap:8px">' +
            q.wordIdxs.map((wIdx, r) => {
              const w = state.words[wIdx];
              return (
                '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 11px;border-radius:10px;background:#fcfaf4;border:1px solid #e4dcc6">' +
                  '<div><b style="font-size:19px">' + (r + 1) + '. ' + w[0] + '</b>' + (showPy ? ' <span style="font-size:13px;color:var(--ac)">' + w[1] + '</span>' : '') + '</div>' +
                  '<select class="rm-sel" data-row="' + r + '" style="padding:6px 10px;border-radius:8px;border:1.5px solid var(--ac);font-weight:800;background:#fff">' +
                    '<option value="">选 A-E</option>' +
                    letters.map((lt, li) => '<option value="' + li + '"' + (String(ans[r]) === String(li) ? ' selected' : '') + '>' + lt + '</option>').join('') +
                  '</select>' +
                '</div>'
              );
            }).join('') +
          '</div>' +
          '<div style="display:flex;flex-direction:column;gap:8px">' +
            q.defIdxs.map((dIdx, di) => {
              const w = state.words[dIdx];
              return '<div style="padding:9px 11px;border-radius:10px;background:var(--soft);font-size:13.5px;line-height:1.45"><b>' + letters[di] + '.</b> ' + wordDefHtml(w) + '</div>';
            }).join('') +
          '</div>' +
        '</div>';
    } else {
      const w = state.words[q.wordIdx];
      const ans = state.answers[state.cur];
      bodyHtml =
        '<div style="padding:16px;border-radius:14px;background:#fcfaf3;border:1.5px dashed #d6cfbc;text-align:center">' +
          '<div style="font-size:13px;color:#777">根据释义选出正确的汉语词语 / ជ្រើសរើសពាក្យចិនតាមអត្ថន័យ</div>' +
          '<div style="font-size:21px;font-weight:800;margin-top:8px;color:#222">' + wordDefHtml(w) + '</div>' +
          (state.hintShown ? '<div style="font-size:15px;font-weight:700;color:var(--ac);margin-top:4px">' + w[1] + '</div>' : '<button type="button" class="btn-ghost" id="vmHint" style="margin-top:8px;padding:4px 10px;font-size:12px">💡 提示拼音</button>') +
        '</div>' +
        '<div class="opts">' +
          q.optIdxs.map((idx, oi) => {
            const ow = state.words[idx];
            return '<button type="button" class="opt' + (ans === oi ? ' ok' : '') + '" data-opt="' + oi + '"><b>' + String.fromCharCode(65 + oi) + '. ' + ow[0] + '</b></button>';
          }).join('') +
        '</div>';
    }

    return (
      renderSetupBar() +
      '<div class="card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px">' +
          '<span class="q-badge">' + TYPE_NAMES[q.type] + '</span>' +
          '<div style="display:flex;align-items:center;gap:8px">' +
            '<span class="timer-pill">⏱ <span id="vmTimer">' + fmt(state.timerSec) + '</span></span>' +
            '<button type="button" class="btn-ghost" id="vmPause">' + (state.paused ? '▶ 继续' : '⏸ 暂停') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="qnav-grid">' + navHtml + '</div>' +
        bodyHtml +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:16px;flex-wrap:wrap;gap:8px">' +
          '<div style="display:flex;gap:8px">' +
            '<button type="button" class="btn-ghost" id="vmPrev"' + (state.cur === 0 ? ' disabled' : '') + '>← 上一题</button>' +
            '<button type="button" class="btn-ghost" id="vmNext"' + (state.cur === state.questions.length - 1 ? ' disabled' : '') + '>下一题 →</button>' +
          '</div>' +
          '<button type="button" class="btn-primary" id="vmSubmit">交卷看成绩 / ដាក់ស្នើ</button>' +
        '</div>' +
      '</div>'
    );
  }

  function render() {
    const root = document.getElementById('mockRoot');
    if (!root) return;
    root.innerHTML = state.submitted ? renderResults() : renderQuestion();

    root.querySelectorAll('[data-cnt]').forEach(b => b.onclick = () => { state.count = +b.dataset.cnt; buildQuestions(); render(); });
    root.querySelectorAll('[data-scp]').forEach(b => b.onclick = () => { state.scope = b.dataset.scp; buildQuestions(); render(); });
    root.querySelectorAll('[data-sec]').forEach(b => b.onclick = () => { state.section = b.dataset.sec; buildQuestions(); render(); });
    root.querySelectorAll('.qnum').forEach(b => b.onclick = () => { state.cur = +b.dataset.qi; state.hintShown = false; render(); });

    const say = document.getElementById('vmSay');
    if (say) say.onclick = () => HSK_UI.speakZh(say.dataset.say, 0.85);
    const saySlow = document.getElementById('vmSaySlow');
    if (saySlow) saySlow.onclick = () => HSK_UI.speakZh(saySlow.dataset.say, 0.58);
    root.querySelectorAll('.fb .spk').forEach(b => b.onclick = () => HSK_UI.speakZh(b.dataset.say, 0.85));

    const hintBtn = document.getElementById('vmHint');
    if (hintBtn) hintBtn.onclick = () => { state.hintShown = true; render(); };

    root.querySelectorAll('[data-tf]').forEach(b => b.onclick = () => {
      state.answers[state.cur] = b.dataset.tf === '1';
      HSK_UI.playTone(true);
      if (state.cur < state.questions.length - 1) state.cur++;
      render();
    });
    root.querySelectorAll('[data-opt]').forEach(b => b.onclick = () => {
      state.answers[state.cur] = +b.dataset.opt;
      HSK_UI.playTone(true);
      if (state.cur < state.questions.length - 1) state.cur++;
      render();
    });
    root.querySelectorAll('.rm-sel').forEach(sel => sel.onchange = () => {
      if (!Array.isArray(state.answers[state.cur])) state.answers[state.cur] = Array(5).fill('');
      state.answers[state.cur][+sel.dataset.row] = sel.value;
      render();
    });

    const pBtn = document.getElementById('vmPause');
    if (pBtn) pBtn.onclick = () => { state.paused = !state.paused; render(); };
    const prev = document.getElementById('vmPrev');
    if (prev) prev.onclick = () => { if (state.cur > 0) { state.cur--; state.hintShown = false; render(); } };
    const next = document.getElementById('vmNext');
    if (next) next.onclick = () => { if (state.cur < state.questions.length - 1) { state.cur++; state.hintShown = false; render(); } };
    const sub = document.getElementById('vmSubmit');
    if (sub) sub.onclick = () => { state.submitted = true; render(); };
    const restart = document.getElementById('vmRestart');
    if (restart) restart.onclick = () => { buildQuestions(); render(); };
    const sync = document.getElementById('vmSync');
    if (sync) sync.onclick = () => {
      const mastered = [];
      state.questions.forEach((q, i) => {
        if (isCorrect(i)) {
          if (q.type === 'read_match') mastered.push(...q.wordIdxs);
          else mastered.push(q.wordIdx);
        }
      });
      if (state.onSyncDone) state.onSyncDone(mastered);
      sync.textContent = '✓ 已同步到词汇打勾表！';
      sync.disabled = true;
    };
  }

  window.HSK_MOCK = {
    open(L, words, doneSet, onSyncDone) {
      state.L = L;
      state.words = words;
      state.doneSet = doneSet;
      state.onSyncDone = onSyncDone;
      buildQuestions();
      render();
    },
    close() {
      stopTimer();
    },
  };
})();
