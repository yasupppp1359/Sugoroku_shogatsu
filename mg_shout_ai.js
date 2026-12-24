/**
 * mg_shout_ai.js (32種お題デッキ＋音量メーター＋誤認識救済＋ハヤト大表示版)
 * 単体チーム用ミニゲーム：AI連想シャウト
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.shout_ai = function(container, context, onComplete) {
  const team = context.team || { name: 'テストチーム', members: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] };
  const members = team.members;
  const hardMode = !!context.hardMode;
  const rewardAmt = hardMode ? 80000 : 60000;

  const TOPICS = [
    '赤い食べ物・飲み物', '丸いもの', '冷たいもの', 'お正月に関係するもの',
    '千葉県・海・勝浦に関係するもの', '4文字の動物', '黄色いもの', '学校にあるもの',
    '空を飛ぶもの・生き物', '麺類（ラーメン・うどん等）', '白いもの', 'スポーツの種類',
    'タイヤがついている乗り物', '甘いお菓子・デザート', '緑色の食べ物・野菜', '海にいる生き物',
    '台所・キッチンにあるもの', '夏に関係するもの', '冬に温かいもの・服', 'パンやご飯のお供',
    '黒いもの', '3文字の果物・食べ物', '日本の有名な観光地・県', '楽器の名前',
    '公園にあるもの', '文房具の名前', '飲み物の種類', '回転寿司にあるネタ',
    '焼肉・お肉料理の種類', '虫や小さな生き物', 'コンビニで買えるもの', '動物以外の「あ」から始まる言葉'
  ];

  window._mgDecks = window._mgDecks || {};
  if (!window._mgDecks.shout || window._mgDecks.shout.length === 0) {
    window._mgDecks.shout = [...TOPICS].sort(() => Math.random() - 0.5);
  }
  const topic = window._mgDecks.shout.pop();
  const hayatoBig = AssetManager.getCharHTML('hayato', '🤖', 76);

  let turn = 0;
  const recordings = [];
  let activeRec = null;
  let timerId = null;
  let isFinishingTurn = false;

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;color:#fff;border:4px solid #ef4444;border-radius:18px;padding:10px 14px;width:100%;max-width:920px;max-height:96%;display:flex;flex-direction:column;justify-content:space-between;gap:8px;overflow-y:auto;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
        <span style="font-size:clamp(15px,2.2vw,24px);font-weight:900;color:#fde047;">⚡ AI連想シャウト！（${team.name}）</span>
        <span id="sh-timer" style="background:#dc2626;color:#fff;padding:4px 14px;border-radius:12px;font-weight:900;font-size:18px;">待機中</span>
      </div>

      <div style="background:#fffbeb;color:#0f172a;border:3px solid #f59e0b;border-radius:14px;padding:10px 12px;text-align:center;">
        <div style="font-size:13px;font-weight:bold;color:#64748b;">共通お題（1人4.5秒ずつ順番に！他の人と被らないように叫ぼう！）</div>
        <div style="font-size:clamp(22px,3.6vw,34px);font-weight:900;color:#dc2626;margin:4px 0;">🎯 「${topic}」</div>

        <div id="sh-bar-wrap" class="hidden" style="width:100%;height:12px;background:#e2e8f0;border-radius:8px;overflow:hidden;margin:4px 0;">
          <div id="sh-bar" style="width:100%;height:100%;background:linear-gradient(90deg,#10b981,#f59e0b,#dc2626);transition:width 0.05s linear;"></div>
        </div>

        <div id="sh-meter-wrap" class="hidden" style="display:flex;align-items:center;gap:6px;max-width:340px;margin:4px auto;">
          <span style="font-size:11px;font-weight:900;color:#475569;">🎤声:</span>
          <div style="flex:1;height:10px;background:#e2e8f0;border-radius:6px;overflow:hidden;">
            <div id="sh-mic-meter" style="width:0%;height:100%;background:#10b981;transition:width 0.04s;"></div>
          </div>
        </div>

        <div id="sh-members-bar" style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin:6px 0;">
          ${members.map((m, i) => `
            <div id="sh-m-${i}" style="padding:5px 12px;border-radius:10px;border:2px solid #cbd5e1;background:#fff;font-weight:900;font-size:14px;">
              ${i + 1}人目: ${m.name}
            </div>
          `).join('')}
        </div>

        <div style="padding:8px 14px;background:#1e293b;color:#fff;border-radius:14px;display:flex;align-items:center;justify-content:center;gap:14px;min-height:84px;">
          <span style="flex-shrink:0;">${hayatoBig}</span>
          <div id="sh-ai-msg" style="text-align:left;font-size:clamp(12px,1.6vw,16px);font-weight:bold;color:#fde047;">
            AIハヤト「順番をよく覚えろよ！開始を押したら順番にハッキリ叫ぶんだ！」
          </div>
        </div>
      </div>

      <div id="sh-controls" style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
        <button id="sh-start-btn" class="btn-primary btn-big">🚀 シャウト開始！（ノンストップ）</button>
      </div>
    </div>
  `;

  const timerEl = document.getElementById('sh-timer');
  const aiMsg = document.getElementById('sh-ai-msg');
  const barWrap = document.getElementById('sh-bar-wrap');
  const barEl = document.getElementById('sh-bar');
  const meterWrap = document.getElementById('sh-meter-wrap');
  const meterEl = document.getElementById('sh-mic-meter');
  const controlsEl = document.getElementById('sh-controls');

  function highlightTurn() {
    members.forEach((_, i) => {
      const el = document.getElementById(`sh-m-${i}`);
      if (!el) return;
      if (i === turn) { el.style.borderColor = '#dc2626'; el.style.background = '#fee2e2'; }
      else if (i < turn) { el.style.borderColor = '#10b981'; el.style.background = '#d1fae5'; }
      else { el.style.borderColor = '#cbd5e1'; el.style.background = '#fff'; }
    });
  }
  highlightTurn();

  document.getElementById('sh-start-btn').onclick = async () => {
    AssetManager.playSE('button');
    if (typeof AIHelper === 'undefined' || !AIHelper.hasApiKey()) {
      showManualFallback('AIキー未設定のため手動判定モードになります！');
      return;
    }
    try {
      controlsEl.innerHTML = '';
      aiMsg.textContent = '🎤 マイク準備中…（初回のみ許可を押してください）';
      await AIHelper.prepareMic();
      runStartCountdown();
    } catch (e) {
      showManualFallback(`マイクが使えません（${e.message}）：手動で判定してください！`);
    }
  };

  function runStartCountdown() {
    let sec = 3;
    timerEl.textContent = `あと ${sec}`;
    aiMsg.textContent = `まずは 1人目：${members[0].name} からスタートするぞ！準備しろ！`;
    AssetManager.playSE('dice');

    const cd = setInterval(() => {
      sec--;
      if (sec <= 0) {
        clearInterval(cd);
        barWrap.classList.remove('hidden');
        meterWrap.classList.remove('hidden');
        startAutoTurn();
      } else {
        timerEl.textContent = `あと ${sec}`;
        AssetManager.playSE('dice');
      }
    }, 850);
  }

  async function startAutoTurn() {
    isFinishingTurn = false;
    highlightTurn();
    aiMsg.textContent = `🔴 ${turn + 1}人目【${members[turn].name}】録音中！「${topic}」を叫べ！！`;
    AssetManager.playSE('step');

    try {
      activeRec = await AIHelper.startMicRecording({
        onLevel: (pct) => { if (meterEl) meterEl.style.width = `${pct}%`; }
      });
    } catch (e) {
      showManualFallback(`マイクエラー（${e.message}）`);
      return;
    }

    controlsEl.innerHTML = `<button id="sh-next-now" class="btn-primary" style="background:linear-gradient(135deg,#10b981,#059669);padding:8px 24px;">🗣️ 言った！（次の人へ）</button>`;
    document.getElementById('sh-next-now').onclick = () => {
      if (!isFinishingTurn) {
        AssetManager.playSE('button');
        finishOneTurn();
      }
    };

    const LIMIT = 4500;
    const startMs = Date.now();
    timerId = setInterval(() => {
      const rem = Math.max(0, LIMIT - (Date.now() - startMs));
      timerEl.textContent = `${members[turn].name}: ${(rem / 1000).toFixed(1)}秒`;
      barEl.style.width = `${(rem / LIMIT) * 100}%`;
      if (rem <= 0 && !isFinishingTurn) {
        finishOneTurn();
      }
    }, 50);
  }

  async function finishOneTurn() {
    if (isFinishingTurn) return;
    isFinishingTurn = true;
    clearInterval(timerId);
    controlsEl.innerHTML = '';
    barEl.style.width = '0%';
    if (meterEl) meterEl.style.width = '0%';

    try {
      const audioObj = await activeRec.stop();
      recordings.push(audioObj);
    } catch (e) {
      recordings.push({ base64: '', mimeType: 'audio/webm' });
    }

    turn++;
    if (turn >= members.length) {
      judgeAllAnswers();
    } else {
      highlightTurn();
      timerEl.textContent = '交代！';
      aiMsg.textContent = `📱 次は ${turn + 1}人目【${members[turn].name}】に渡して！！`;
      AssetManager.playSE('dice');
      setTimeout(startAutoTurn, 850);
    }
  }

  async function judgeAllAnswers() {
    highlightTurn();
    timerEl.textContent = 'AI審査中…';
    aiMsg.textContent = '🤖 AIハヤトが全員の声を聴き取って重複＆お題チェック中…';
    AssetManager.playSE('fanfare');

    try {
      const res = await AIHelper.judgeShoutRelay(recordings, members.map(m => m.name), topic);
      const success = !!res.pass;
      const reward = success ? rewardAmt : 0;

      members.forEach((m, i) => {
        const el = document.getElementById(`sh-m-${i}`);
        if (el) el.textContent = `${m.name}：「${res.words[i] || '？'}」`;
      });

      AssetManager.playSE(success ? 'plus' : 'minus');
      timerEl.textContent = success ? '🎉 全員成功！' : '💥 不合格？';
      aiMsg.innerHTML = `
        <div>💬 AIハヤト「${res.comment}」</div>
        <div style="color:${success ? '#34d399' : '#fca5a5'};margin-top:4px;">判定：${success ? `全員合格！（+${reward.toLocaleString()}円）` : 'NG判定が出ました（誤認識なら救済ボタンで合格にできます）'}</div>
      `;

      if (success) {
        controlsEl.innerHTML = `<button id="sh-done-btn" class="btn-primary btn-big">OK！</button>`;
        document.getElementById('sh-done-btn').onclick = () => {
          onComplete({
            success: true, reward, score: 100,
            message: `お題「${topic}」→ ${members.map((m, i) => `${m.name}:${res.words[i] || '?'}`).join(' / ')}（${res.comment}）`
          });
        };
      } else {
        controlsEl.innerHTML = `
          <button id="sh-rescue-win" class="btn-primary" style="background:linear-gradient(135deg,#3b82f6,#1d4ed8);">😅 今の誤認識！（全員合格 +${rewardAmt.toLocaleString()}円）</button>
          <button id="sh-confirm-lose" class="btn-secondary" style="border-color:#ef4444;color:#dc2626;">💀 確かに失敗 (0円)</button>
        `;
        document.getElementById('sh-rescue-win').onclick = () => onComplete({ success: true, reward: rewardAmt, score: 100, message: `お題「${topic}」誤認識救済でシャウト成功！` });
        document.getElementById('sh-confirm-lose').onclick = () => onComplete({ success: false, reward: 0, score: 0, message: `お題「${topic}」→ ${members.map((m, i) => `${m.name}:${res.words[i] || '?'}`).join(' / ')}（${res.comment}）` });
      }
    } catch (e) {
      showManualFallback(`AI通信エラー（${e.message}）：手動で判定してください！`);
    }
  }

  function showManualFallback(reason) {
    aiMsg.textContent = reason;
    timerEl.textContent = '手動判定';
    controlsEl.innerHTML = `
      <button id="sh-m-win" class="btn-primary" style="background:linear-gradient(135deg,#10b981,#059669);">⭕ 全員被らず言えた！ (+${rewardAmt.toLocaleString()}円)</button>
      <button id="sh-m-lose" class="btn-secondary" style="border-color:#ef4444;color:#dc2626;">❌ 被った・言えず… (0円)</button>
    `;
    document.getElementById('sh-m-win').onclick = () => onComplete({ success: true, reward: rewardAmt, score: 100, message: `お題「${topic}」全員被らずシャウト成功！` });
    document.getElementById('sh-m-lose').onclick = () => onComplete({ success: false, reward: 0, score: 0, message: `お題「${topic}」失敗…` });
  }
};