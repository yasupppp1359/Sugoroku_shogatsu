/**
 * mg_dog.js (100倍対応・キャラ画像対応・ミホコさんフェイク・完全版)
 * ミニゲーム：ピノ・モル・チャモのおやつ連打＆ストップ！
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.dog = function(container, context, onComplete) {
  const team = context.team || { name: 'テストチーム', members: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] };
  const members = team.members;
  const n = members.length;

  const perTapPct = n === 4 ? 0.34 : 0.45;
  const DOGS = [
    { key: 'pino',  icon: '🐕', name: 'ピノ' },
    { key: 'moru',  icon: '🐩', name: 'モル' },
    { key: 'chamo', icon: '🐶', name: 'チャモ' },
    { key: 'pino',  icon: '🦴', name: 'おかわり' }
  ];

  const okakaFace = (typeof AssetManager.getCharHTML === 'function')
    ? AssetManager.getCharHTML('okaka', '👵', 48)
    : '👵';

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;border:3px solid #f59e0b;border-radius:16px;padding:8px 10px;width:100%;max-width:980px;height:100%;display:flex;flex-direction:column;gap:6px;touch-action:none;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;flex-shrink:0;">
        <div style="font-size:clamp(14px,2.1vw,24px);font-weight:900;color:#fde047;">
          🐶 おやつ連打！（目標 100%以上で30,000円〜100,000円！）
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <span id="dog-pct" style="background:#059669;color:#fff;padding:3px 12px;border-radius:12px;font-weight:900;font-size:clamp(14px,2vw,20px);">満腹度 0%</span>
          <span id="dog-timer" style="background:#dc2626;color:#fff;padding:3px 12px;border-radius:12px;font-weight:900;font-size:clamp(14px,2vw,20px);">残り 35.0秒</span>
        </div>
      </div>

      <div id="dog-stage" style="position:relative;flex:1;min-height:0;background:linear-gradient(to bottom,#dcfce7,#fef9c3);border-radius:14px;border:5px solid #10b981;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:8px 12px;overflow:hidden;transition:background 0.15s, border-color 0.15s;">
        <div style="display:flex;align-items:center;gap:12px;width:100%;justify-content:center;">
          <div id="dog-watcher" style="font-size:clamp(34px,7vh,54px);flex-shrink:0;">${okakaFace}</div>
          <div id="dog-signal-text" style="font-size:clamp(16px,2.8vw,32px);font-weight:900;color:#059669;text-shadow:0 2px 0 #fff;text-align:center;line-height:1.25;">
            🦴 よし！今のうちに連打！！
          </div>
        </div>

        <div style="display:flex;justify-content:space-around;width:100%;align-items:center;">
          ${members.map((m, i) => {
            const d = DOGS[i % 4];
            const petHtml = (typeof AssetManager.getCharHTML === 'function')
              ? AssetManager.getCharHTML(d.key, d.icon, 44)
              : d.icon;
            return `
              <div style="text-align:center;">
                <div id="dog-pet-${i}" style="font-size:clamp(30px,6.5vh,52px);transition:transform 0.06s;line-height:1.1;">${petHtml}</div>
                <div style="font-weight:900;color:#78350f;font-size:clamp(11px,1.4vw,14px);">${d.name}(${m.name})</div>
              </div>
            `;
          }).join('')}
        </div>

        <div style="width:94%;height:20px;background:#e2e8f0;border:2px solid #78350f;border-radius:10px;overflow:hidden;position:relative;flex-shrink:0;">
          <div id="dog-bar" style="width:0%;height:100%;background:linear-gradient(90deg,#f59e0b,#10b981);transition:width 0.06s;"></div>
          <div style="position:absolute;left:50%;top:0;bottom:0;width:3px;background:#dc2626;"></div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(${n}, 1fr);gap:8px;height:clamp(54px,16vh,94px);flex-shrink:0;touch-action:none;">
        ${members.map((m, i) => `
          <button class="dog-tap-btn" data-idx="${i}" style="
            background:linear-gradient(135deg,#f97316,#ea580c);
            color:#fff;border:2px solid #fde047;border-radius:12px;
            font-size:clamp(13px,1.9vw,19px);font-weight:900;touch-action:none;line-height:1.2;
          ">🍖 ${m.name}<br><small style="font-size:11px;">連打！</small></button>
        `).join('')}
      </div>

      <div id="dog-intro" style="position:absolute;inset:0;background:rgba(15,23,42,0.92);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:14px;overflow-y:auto;z-index:20;">
        <h2 style="font-size:clamp(18px,3vw,30px);color:#fde047;margin-bottom:6px;">👵 ミホコさんがころんだ！（おやつ連打）</h2>
        <p style="font-size:clamp(12px,1.8vw,18px);line-height:1.45;margin-bottom:14px;">
          緑の時はみんなで<b>全力連打</b>！ただしミホコさんの掛け声に注意！<br>
          <span style="color:#f87171;">🛑「ころんだ！」「にらんだ！」「ふりむいた！」で即ストップ！（動くと-15%）</span><br>
          <span style="color:#34d399;">😂 フェイク（くしゃみ・ねちゃった等）に騙されずに100%以上を目指そう（最大10万円）！</span>
        </p>
        <button id="dog-start-btn" class="btn-primary btn-big">🍖 スタート！（35秒）</button>
      </div>
    </div>
  `;

  const stageEl = document.getElementById('dog-stage');
  const watcherEl = document.getElementById('dog-watcher');
  const signalText = document.getElementById('dog-signal-text');
  const pctEl = document.getElementById('dog-pct');
  const timerEl = document.getElementById('dog-timer');
  const barEl = document.getElementById('dog-bar');

  let scorePct = 0;
  let mode = 'intro';
  let running = false;
  let startMs = 0;
  const LIMIT_MS = 35000;
  let mainTimer = null;
  let stepTimer = null;
  let stopSafeUntil = 0;
  let lastPenaltyMs = 0;

  const CHANT_PATTERNS = [
    { steps: ['ミホコ', 'さんが', '……'], end: '🛑 ころんだ！！', isStop: true, speed: 520 },
    { steps: ['ミー', 'ホー', 'コー', 'さーんーが'], end: '👀 にらんだ！！', isStop: true, speed: 460 },
    { steps: ['ミホコさんが', '…に、に…'], end: '😠 にらんだ！！', isStop: true, speed: 600 },
    { steps: ['ミホコさんが！'], end: '🛑 ふりむいた！！', isStop: true, speed: 340 },
    { steps: ['ミホコ', 'さんが', '……'], end: '🤧 くしゃみした！（連打OK！）', isStop: false, speed: 480 },
    { steps: ['ミー', 'ホー', 'コー', 'さんが…'], end: '😴 ねちゃった！（今のうちに連打！）', isStop: false, speed: 450 },
    { steps: ['ミホコさんが', '……'], end: '😂 なんでもない！（連打！）', isStop: false, speed: 520 },
    { steps: ['ミホコさんの', 'スマホが…'], end: '📱 鳴った！（連打OK！）', isStop: false, speed: 450 }
  ];

  AssetManager.speak('ミホコさんがころんだ！フェイクに気をつけて全力連打しよう！');

  function updateGauge() {
    scorePct = Math.max(0, scorePct);
    const disp = Math.floor(scorePct);
    pctEl.textContent = `満腹度 ${disp}%`;
    barEl.style.width = `${Math.min(100, scorePct / 2)}%`;
  }

  function enterGoState(durMs = null) {
    if (!running || mode === 'ended') return;
    mode = 'go';
    stageEl.style.background = 'linear-gradient(to bottom,#dcfce7,#fef9c3)';
    stageEl.style.borderColor = '#10b981';
    watcherEl.style.transform = 'scale(1)';
    signalText.textContent = '🦴 よし！今のうちに連打しろ！！';
    signalText.style.color = '#059669';

    const wait = durMs || (1400 + Math.random() * 1400);
    stepTimer = setTimeout(startChant, wait);
  }

  function startChant() {
    if (!running || mode === 'ended') return;
    mode = 'chanting';
    const pat = CHANT_PATTERNS[Math.floor(Math.random() * CHANT_PATTERNS.length)];
    let idx = 0;
    let built = '';

    stageEl.style.background = 'linear-gradient(to bottom,#fef9c3,#fde68a)';
    stageEl.style.borderColor = '#eab308';
    signalText.style.color = '#b45309';

    function nextSyllable() {
      if (!running || mode === 'ended') return;
      if (idx < pat.steps.length) {
        built += pat.steps[idx];
        signalText.textContent = built;
        AssetManager.playSE('dice');
        idx++;
        const jitter = pat.speed * (0.75 + Math.random() * 0.65);
        stepTimer = setTimeout(nextSyllable, jitter);
      } else {
        if (pat.isStop) {
          mode = 'stop';
          stopSafeUntil = Date.now() + 260;
          stageEl.style.background = 'linear-gradient(to bottom,#fee2e2,#fecaca)';
          stageEl.style.borderColor = '#dc2626';
          watcherEl.style.transform = 'scale(1.22)';
          signalText.textContent = `${built} ${pat.end}`;
          signalText.style.color = '#dc2626';
          AssetManager.playSE('alert');

          const stopDur = 1400 + Math.random() * 1100;
          stepTimer = setTimeout(() => enterGoState(), stopDur);
        } else {
          mode = 'go';
          stageEl.style.background = 'linear-gradient(to bottom,#dcfce7,#bbf7d0)';
          stageEl.style.borderColor = '#10b981';
          signalText.textContent = `${built} ${pat.end}`;
          signalText.style.color = '#059669';
          AssetManager.playSE('step');
          stepTimer = setTimeout(startChant, 1700 + Math.random() * 800);
        }
      }
    }

    nextSyllable();
  }

  document.querySelectorAll('.dog-tap-btn').forEach(btn => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!running || mode === 'ended') return;
      const idx = parseInt(btn.dataset.idx, 10);
      const pet = document.getElementById(`dog-pet-${idx}`);

      if (mode === 'go' || mode === 'chanting') {
        scorePct += perTapPct;
        AssetManager.playSE('step');
        if (pet) {
          pet.style.transform = 'scale(1.2) translateY(-4px)';
          setTimeout(() => { if (pet) pet.style.transform = ''; }, 80);
        }
        updateGauge();
      } else if (mode === 'stop') {
        const now = Date.now();
        if (now <= stopSafeUntil) return;
        if (now - lastPenaltyMs > 420) {
          lastPenaltyMs = now;
          scorePct = Math.max(0, scorePct - 15);
          AssetManager.playSE('minus');
          signalText.textContent = `💥 ${members[idx].name} が動いた！没収 -15%！`;
          updateGauge();
        }
      }
    });
  });

  document.getElementById('dog-start-btn').onclick = () => {
    AssetManager.playSE('button');
    document.getElementById('dog-intro').classList.add('hidden');
    running = true;
    startMs = Date.now();
    enterGoState(1600);

    mainTimer = setInterval(() => {
      const rem = Math.max(0, LIMIT_MS - (Date.now() - startMs));
      timerEl.textContent = `残り ${(rem / 1000).toFixed(1)}秒`;
      if (rem <= 0) {
        finishDog();
      }
    }, 60);
  };

  function finishDog() {
    if (mode === 'ended') return;
    mode = 'ended';
    running = false;
    clearInterval(mainTimer);
    clearTimeout(stepTimer);

    const finalPct = Math.floor(scorePct);
    const success = finalPct >= 100;
    let reward = 0;
    if (finalPct >= 180) reward = 100000;
    else if (finalPct >= 140) reward = 60000;
    else if (finalPct >= 100) reward = 30000;

    AssetManager.playSE(success ? 'fanfare' : 'minus');
    signalText.textContent = success ? `🎉 クリア！満腹度 ${finalPct}%！` : `💦 タイムアップ… ${finalPct}%`;
    signalText.style.color = success ? '#059669' : '#dc2626';

    setTimeout(() => {
      onComplete({
        success,
        reward,
        score: finalPct,
        message: `ミホコさんの目を盗んで満腹度 ${finalPct}% を達成しました！`
      });
    }, 1600);
  }
};
