/**
 * mg_draw.js (50種お題デッキ＋AIハヤト大表示・3〜4人リレー完全版)
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.draw = function(container, context, onComplete) {
  const team = context.team || { name: 'テストチーム', members: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] };
  const members = team.members;
  const hardMode = !!context.hardMode;
  const reward1st = hardMode ? 100000 : 80000;
  const rewardTop3 = hardMode ? 50000 : 40000;
  const secPerPerson = members.length >= 4 ? 8 : 10;

  const TOPICS_NORMAL = [
    'ネコ', '富士山', 'お寿司', '雪だるま', 'パンダ', 'ロケット', '自転車', 'りんご',
    '飛行機', 'ラーメン', 'メガネ', '恐竜', 'ライオン', '太陽', '傘', 'たこ焼き',
    '新幹線', 'うさぎ', 'ソフトクリーム', 'パトカー', 'カブトムシ', 'イルカ', 'ケーキ',
    'ハンバーガー', '消防車', 'ペンギン', 'ちょうちょ', 'ギター', '野球のバットとボール',
    'かぼちゃ', 'バナナ', '鬼', '桜の木', '富士山と初日の出', '鏡餅'
  ];

  const TOPICS_HARD = [
    'ジンギスカンを食べる犬', '尺八を吹くおじいちゃん', 'UFOにさらわれる牛',
    '和太鼓を叩くパンダ', '自転車に乗る恐竜', '温泉に入るサル', 'ラーメンを食べるロボット',
    '傘をさして飛ぶペンギン', 'サッカーをするライオン', 'お餅つきをするウサギ',
    'スマホで自撮りするゴリラ', 'スケボーに乗るネコ', '釣りをする雪だるま',
    'ギターを弾くカエル', '空を飛ぶお寿司'
  ];

    window._mgDecks = window._mgDecks || {};
  const deckKey = hardMode ? 'draw_hard' : 'draw_norm';
  const pool = hardMode ? TOPICS_HARD : TOPICS_NORMAL;
  const lastSoloDraw = localStorage.getItem('last_topic_' + deckKey) || '';
  if (!window._mgDecks[deckKey] || window._mgDecks[deckKey].length === 0) {
    window._mgDecks[deckKey] = [...pool].sort(() => Math.random() - 0.5);
    if (window._mgDecks[deckKey][window._mgDecks[deckKey].length - 1] === lastSoloDraw) {
      window._mgDecks[deckKey].unshift(window._mgDecks[deckKey].pop());
    }
  }
  const topicWord = window._mgDecks[deckKey].pop();
  try { localStorage.setItem('last_topic_' + deckKey, topicWord); } catch (e) {}

  const hayatoBig = AssetManager.getCharHTML('hayato', '🤖', 76);

  let turn = 0;
  let isDrawing = false;
  let canDrawNow = false;
  let timerId = null;

  container.innerHTML = `
    <div style="position:relative;background:#fff;color:#0f172a;border:4px solid #f59e0b;border-radius:16px;padding:8px 12px;width:100%;max-width:960px;height:100%;display:flex;flex-direction:column;gap:6px;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;flex-shrink:0;">
        <div id="draw-topic-label" style="font-weight:900;font-size:clamp(14px,2vw,20px);color:#dc2626;">
          🎨 お絵描きリレー（お題：<span style="background:#fef08a;padding:1px 8px;border-radius:6px;">${topicWord}</span>）
        </div>
        <div id="draw-status" style="font-weight:900;font-size:clamp(14px,2vw,22px);color:#2563eb;">
          1人目：${members[0].name} の番
        </div>
      </div>

      <div style="position:relative;flex:1;min-height:0;background:#ffffff;border:3px solid #334155;border-radius:12px;overflow:hidden;touch-action:none;">
        <canvas id="draw-canvas" width="900" height="440" style="width:100%;height:100%;display:block;touch-action:none;"></canvas>
      </div>

      <div id="draw-judge-bar" class="hidden" style="background:#1e293b;color:#fff;border:3px solid #f59e0b;border-radius:12px;padding:8px 12px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;flex-shrink:0;">
        <span style="flex-shrink:0;">${hayatoBig}</span>
        <div id="draw-ai-result-box" style="text-align:left;font-size:clamp(12px,1.5vw,16px);font-weight:bold;flex:1;min-width:220px;color:#fde047;">
          🤖 AIハヤトが絵を見て判定中…
        </div>
        <div id="draw-judge-btns" style="display:flex;gap:8px;flex-wrap:wrap;"></div>
      </div>

      <div id="draw-overlay" style="position:absolute;inset:0;background:rgba(15,23,42,0.92);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:14px;overflow-y:auto;z-index:20;">
        <div style="margin-bottom:8px;">${hayatoBig}</div>
        <h2 id="draw-ov-title" style="font-size:clamp(19px,3vw,32px);color:#fde047;margin-bottom:6px;">
          1人目：${members[0].name} の準備！
        </h2>
        <p id="draw-ov-desc" style="font-size:clamp(13px,1.9vw,19px);margin-bottom:14px;line-height:1.45;">
          お題：<b>「${topicWord}」</b>（1人 <b>${secPerPerson}秒</b>・黒1色）<br>
          AIハヤトの予想 <b>1位で +${reward1st.toLocaleString()}円</b> ／ <b>2〜3位でも +${rewardTop3.toLocaleString()}円</b>！
        </p>
        <button id="draw-start-turn-btn" class="btn-primary btn-big">✏️ スタート！（${secPerPerson}秒）</button>
      </div>
    </div>
  `;

  const canvas = document.getElementById('draw-canvas');
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  function getPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!canDrawNow) return;
    e.preventDefault(); canvas.setPointerCapture(e.pointerId); isDrawing = true;
    const p = getPos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!canDrawNow || !isDrawing) return;
    e.preventDefault(); const p = getPos(e); ctx.lineTo(p.x, p.y); ctx.stroke();
  });
  canvas.addEventListener('pointerup', () => { isDrawing = false; });
  canvas.addEventListener('pointercancel', () => { isDrawing = false; });

  const overlay = document.getElementById('draw-overlay');
  const ovTitle = document.getElementById('draw-ov-title');
  const ovDesc = document.getElementById('draw-ov-desc');
  const startBtn = document.getElementById('draw-start-turn-btn');
  const statusEl = document.getElementById('draw-status');

  startBtn.onclick = () => {
    AssetManager.playSE('button');
    overlay.classList.add('hidden');
    canDrawNow = true;
    runCountdown();
  };

  function runCountdown() {
    const startMs = Date.now();
    const limitMs = secPerPerson * 1000;

    timerId = setInterval(() => {
      const remain = Math.max(0, limitMs - (Date.now() - startMs));
      statusEl.textContent = `${turn + 1}人目(${members[turn].name})：残り ${(remain / 1000).toFixed(1)}秒！`;

      if (remain <= 0) {
        clearInterval(timerId);
        canDrawNow = false;
        isDrawing = false;
        AssetManager.playSE('alert');
        turn++;

        if (turn >= members.length) {
          finishDrawing();
        } else {
          ovTitle.textContent = `⏱️ 時間切れ！描くのストップ！`;
          ovDesc.innerHTML = `次は <b>${turn + 1}人目：${members[turn].name}</b> にスマホを渡してね！`;
          startBtn.textContent = `✏️ ${members[turn].name} スタート！（${secPerPerson}秒）`;
          startBtn.disabled = true;
          startBtn.style.opacity = '0.5';
          overlay.classList.remove('hidden');
          setTimeout(() => { startBtn.disabled = false; startBtn.style.opacity = '1'; }, 1050);
        }
      }
    }, 60);
  }

  async function finishDrawing() {
    statusEl.textContent = '🤖 AIハヤトが鑑定中…';
    AssetManager.playSE('fanfare');

    const judgeBar = document.getElementById('draw-judge-bar');
    const resBox = document.getElementById('draw-ai-result-box');
    const btnsBox = document.getElementById('draw-judge-btns');
    judgeBar.classList.remove('hidden');

    if (typeof AIHelper !== 'undefined' && AIHelper.hasApiKey()) {
      resBox.innerHTML = `AIハヤトがお題を見ずに絵を鑑定中です…（少々お待ちください）`;
      btnsBox.innerHTML = '';

      try {
        const aiRes = await AIHelper.judgeSoloDrawing(canvas, topicWord);
        const rank = aiRes.rank;
        const reward = rank === 1 ? reward1st : (rank === 2 || rank === 3) ? rewardTop3 : 0;
        const success = reward > 0;

        statusEl.textContent = rank > 0 ? `🎉 AIハヤトの${rank}位に的中！` : '💦 3位以内に入らず…';
        AssetManager.playSE(success ? 'plus' : 'minus');

        resBox.innerHTML = `
          <div>🤖 <b>AIハヤトの予想：</b>① ${aiRes.candidates[0] || '-'} ／ ② ${aiRes.candidates[1] || '-'} ／ ③ ${aiRes.candidates[2] || '-'}</div>
          <div style="color:#fff;font-size:13px;margin-top:2px;">💬「${aiRes.comment}」→ <b style="color:${success ? '#34d399' : '#f87171'};">${rank > 0 ? `${rank}位に該当！（+${reward.toLocaleString()}円）` : '圏外…（0円）'}</b></div>
        `;

        btnsBox.innerHTML = `<button id="draw-ai-ok" class="btn-primary">OK！進む</button>`;
        document.getElementById('draw-ai-ok').onclick = () => {
          onComplete({
            success, reward, score: rank === 1 ? 100 : rank > 0 ? 60 : 0,
            message: `AIハヤトの予想「①${aiRes.candidates[0]} ②${aiRes.candidates[1]} ③${aiRes.candidates[2]}」でお題「${topicWord}」は${rank > 0 ? rank + '位' : '圏外'}でした！`
          });
        };
        return;
      } catch (e) {
        resBox.innerHTML = `⚠️ AI通信エラー（${e.message}）のため手動判定：`;
      }
    } else {
      resBox.innerHTML = `📱 AIキー未設定のため手動判定（お題「<b>${topicWord}</b>」が何位に入ったか選択）：`;
    }

    btnsBox.innerHTML = `
      <button id="draw-m-1" class="btn-primary" style="background:linear-gradient(135deg,#10b981,#059669);padding:6px 12px;">🥇 1位 (+${reward1st.toLocaleString()}円)</button>
      <button id="draw-m-2" class="btn-primary" style="background:linear-gradient(135deg,#3b82f6,#1d4ed8);padding:6px 12px;">🥈 2〜3位 (+${rewardTop3.toLocaleString()}円)</button>
      <button id="draw-m-0" class="btn-secondary" style="border-color:#ef4444;color:#dc2626;padding:6px 12px;">💦 圏外 (0円)</button>
    `;
    document.getElementById('draw-m-1').onclick = () => onComplete({ success: true, reward: reward1st, score: 100, message: `お題「${topicWord}」で1位獲得！` });
    document.getElementById('draw-m-2').onclick = () => onComplete({ success: true, reward: rewardTop3, score: 60, message: `お題「${topicWord}」で3位以内獲得！` });
    document.getElementById('draw-m-0').onclick = () => onComplete({ success: false, reward: 0, score: 0, message: `お題「${topicWord}」…3位以内ならず！` });
  }
};
