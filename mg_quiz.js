/**
 * mg_quiz.js (100倍対応・横画面フィット完全版)
 * ステージ1 チャレンジマス：年齢別スピード計算クイズ
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.quiz = function(container, context, onComplete) {
  const player = context.player || { name: 'プレイヤー', age: 10 };
  const age = player.age || 10;

  window._usedQuizExprs = window._usedQuizExprs || new Set();

  function randInt(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function generateQuestion() {
    let expr = '', ans = 0, choicesCount = 3, timeLimit = 5, isFloat = false;

    for (let attempt = 0; attempt < 50; attempt++) {
      if (age <= 10) {
        choicesCount = 3;
        timeLimit = 5;
        const a = age <= 7 ? randInt(4, 19) : randInt(12, 48);
        const b = age <= 7 ? randInt(3, 15) : randInt(13, 49);
        expr = `${a} + ${b}`;
        ans = a + b;
      } else if (age <= 13) {
        choicesCount = 4;
        timeLimit = 5;
        if (Math.random() < 0.55) {
          isFloat = true;
          const a = randInt(11, 35) / 10;
          const b = randInt(2, 9);
          expr = `${a.toFixed(1)} × ${b}`;
          ans = Math.round(a * b * 10) / 10;
        } else {
          isFloat = false;
          const a = randInt(11, 24);
          const b = randInt(3, 9);
          expr = `${a} × ${b}`;
          ans = a * b;
        }
      } else if (age <= 15) {
        choicesCount = 4;
        timeLimit = 5;
        const easy2 = [10, 11, 12, 15, 20, 25];
        const a = easy2[randInt(0, easy2.length - 1)];
        const b = randInt(11, 19);
        const c = [10, 11, 12, 14, 15, 20][randInt(0, 5)];
        const nums = [a, b, c].sort(() => Math.random() - 0.5);
        expr = `${nums[0]} × ${nums[1]} × ${nums[2]}`;
        ans = nums[0] * nums[1] * nums[2];
      } else {
        choicesCount = 5;
        timeLimit = 4;
        const n1 = randInt(25, 65);
        const n2 = randInt(12, 45);
        const n3 = randInt(11, 35);
        const n4 = randInt(10, 39);
        const op1 = Math.random() < 0.5 ? '+' : '-';
        const op2 = Math.random() < 0.5 ? '+' : '-';
        expr = `${n1} ${op1} ${n2} ${op2} ${n3} + ${n4}`;
        ans = n1 + (op1 === '+' ? n2 : -n2) + (op2 === '+' ? n3 : -n3) + n4;
      }

      if (!window._usedQuizExprs.has(expr)) {
        window._usedQuizExprs.add(expr);
        break;
      }
    }

    const set = new Set([ans]);
    const offsets = isFloat
      ? [0.1, -0.1, 1, -1, 0.2, -0.2, 2, -2, ans * 9]
      : [10, -10, 2, -2, 1, -1, 20, -20, 100, -100, 4, -4];

    let guard = 0;
    while (set.size < choicesCount && guard < 100) {
      guard++;
      const off = offsets[randInt(0, offsets.length - 1)];
      let cand = isFloat ? Math.round((ans + off) * 10) / 10 : ans + off;
      if (cand <= 0 && ans > 0) cand = ans + Math.abs(off) + 2;
      if (cand !== ans) set.add(cand);
    }
    while (set.size < choicesCount) {
      set.add(ans + set.size * (isFloat ? 1.5 : 3));
    }

    const choices = Array.from(set).sort(() => Math.random() - 0.5);
    return { expr, ans, choices, timeLimit, isFloat };
  }

  const q = generateQuestion();
  let timerId = null;
  let finished = false;

  container.innerHTML = `
    <div style="background:#fff;color:#1e293b;border:5px solid #f59e0b;border-radius:22px;padding:18px 22px;max-width:660px;width:94%;max-height:94vh;overflow-y:auto;text-align:center;">
      <div style="display:inline-block;background:#d97706;color:#fff;font-weight:900;padding:3px 14px;border-radius:16px;margin-bottom:8px;font-size:14px;">
        🔥 スピード計算チャレンジ！
      </div>
      <h2 style="font-size:clamp(19px,3vw,30px);margin-bottom:6px;">${player.name}（${age}歳）の挑戦！</h2>
      <p style="font-size:clamp(14px,2vw,18px);font-weight:bold;color:#475569;margin-bottom:14px;">
        制限時間 <b>${q.timeLimit}秒</b> / <b>${q.choices.length}択</b>！
        （正解 <span style="color:#059669;">+10,000円</span> ／ 失敗 <span style="color:#dc2626;">-5,000円</span>）
      </p>
      <button id="quiz-start-btn" class="btn-primary btn-big">⏱️ 始め！（問題スタート）</button>
    </div>
  `;

  AssetManager.speak(`${player.name}の計算チャレンジ！準備ができたら、始め、を押してね！`);

  document.getElementById('quiz-start-btn').onclick = () => {
    AssetManager.playSE('button');
    startQuiz();
  };

  function startQuiz() {
    const startMs = Date.now();
    const limitMs = q.timeLimit * 1000;
    const cols = q.choices.length === 3 ? 3 : q.choices.length === 5 ? 3 : 2;

    container.innerHTML = `
      <div style="background:#fff;color:#1e293b;border:5px solid #2563eb;border-radius:22px;padding:14px 20px;max-width:740px;width:94%;max-height:94vh;overflow-y:auto;text-align:center;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span style="font-weight:900;color:#2563eb;font-size:16px;">${player.name} のチャレンジ</span>
          <span id="quiz-sec" style="font-weight:900;color:#dc2626;font-size:22px;">${q.timeLimit.toFixed(1)}秒</span>
        </div>
        <div style="width:100%;height:12px;background:#e2e8f0;border-radius:8px;overflow:hidden;margin-bottom:10px;">
          <div id="quiz-bar" style="width:100%;height:100%;background:linear-gradient(90deg,#10b981,#f59e0b,#ef4444);transition:width 0.05s linear;"></div>
        </div>
        <div style="font-size:clamp(26px,4.5vw,46px);font-weight:900;color:#0f172a;margin:6px 0 14px;">
          ${q.expr} = ?
        </div>
               <div style="display:grid;grid-template-columns:repeat(${cols}, 1fr);gap:10px;">
          ${q.choices.map((c, idx) => `
            <button class="quiz-ans-btn" data-val="${c}" style="
              background:#f1f5f9;border:3px solid #94a3b8;border-radius:14px;
              padding:12px 8px;font-size:clamp(18px,2.8vw,28px);font-weight:900;color:#0f172a;
            "><span style="font-size:14px;color:#2563eb;">[${idx + 1}]</span> ${q.isFloat ? Number(c).toFixed(1) : c}</button>
          `).join('')}
        </div>

      </div>
    `;

    document.querySelectorAll('.quiz-ans-btn').forEach(btn => {
      btn.onclick = () => {
        if (finished) return;
        const val = parseFloat(btn.dataset.val);
        const ok = Math.abs(val - q.ans) < 0.001;
        endQuiz(ok, ok ? '正解！' : `不正解…（正解は ${q.ans}）`);
      };
    });

    timerId = setInterval(() => {
      const elapsed = Date.now() - startMs;
      const remain = Math.max(0, limitMs - elapsed);
      const pct = (remain / limitMs) * 100;
      const secEl = document.getElementById('quiz-sec');
      const barEl = document.getElementById('quiz-bar');
      if (secEl) secEl.textContent = `${(remain / 1000).toFixed(1)}秒`;
      if (barEl) barEl.style.width = `${pct}%`;

      if (remain <= 0) {
        endQuiz(false, `時間切れ！（正解は ${q.ans}）`);
      }
    }, 50);
  }

  function endQuiz(success, msg) {
    if (finished) return;
    finished = true;
    clearInterval(timerId);
    AssetManager.playSE(success ? 'plus' : 'minus');

    container.innerHTML = `
      <div style="background:#fff;color:#1e293b;border:5px solid ${success ? '#10b981' : '#ef4444'};border-radius:22px;padding:20px;max-width:540px;width:90%;max-height:92vh;overflow-y:auto;text-align:center;">
        <div style="font-size:50px;">${success ? '⭕' : '❌'}</div>
        <h2 style="font-size:clamp(20px,3vw,28px);color:${success ? '#059669' : '#dc2626'};margin:6px 0;">${msg}</h2>
        <p style="font-size:20px;font-weight:900;margin-bottom:14px;">${success ? '+10,000円 獲得！' : '-5,000円…'}</p>
        <button id="quiz-done-btn" class="btn-primary btn-big">OK</button>
      </div>
    `;
        document.getElementById('quiz-done-btn').onclick = () => {
      window.removeEventListener('keydown', onQuizKeyDown);
      onComplete({ success, reward: success ? 10000 : -5000, score: success ? 100 : 0 });
    };
  }

  const onQuizKeyDown = (e) => {
    const startBtn = document.getElementById('quiz-start-btn');
    const doneBtn = document.getElementById('quiz-done-btn');
    if (e.code === 'Space' || e.code === 'Enter') {
      if (startBtn) { e.preventDefault(); startBtn.click(); return; }
      if (doneBtn) { e.preventDefault(); doneBtn.click(); return; }
    }
    const m = e.code.match(/^(?:Digit|Numpad)([1-5])$/);
    if (m && !finished) {
      const idx = parseInt(m[1], 10) - 1;
      const btns = document.querySelectorAll('.quiz-ans-btn');
      if (btns[idx]) { e.preventDefault(); btns[idx].click(); }
    }
  };
  window.addEventListener('keydown', onQuizKeyDown);
};
