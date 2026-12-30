/**
 * mg_timer_battle.js (音声ストップ音量検知 ＋ スペースキー完全対応版)
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.timer_battle = function(container, context, onComplete) {
  const isTeamBattle = Array.isArray(context.battleTeams) && context.battleTeams.length > 0;
  const teams = isTeamBattle ? context.battleTeams : [];
  const players = !isTeamBattle ? (context.players || [
    { id: 0, name: 'P1', isCpu: false },
    { id: 1, name: 'P2', isCpu: false },
    { id: 2, name: 'CPU', isCpu: true }
  ]) : [];

  const lastSec = parseInt(localStorage.getItem('last_timer_target_sec') || '0', 10);
  let targetSec = 5 + Math.floor(Math.random() * 11);
  if (targetSec === lastSec) targetSec = (targetSec >= 15) ? 5 : targetSec + 1;
  try { localStorage.setItem('last_timer_target_sec', String(targetSec)); } catch (e) {}

  const queue = [];
  if (isTeamBattle) {
    const maxLen = Math.max(...teams.map(t => (t.members || []).length));
    for (let mIdx = 0; mIdx < maxLen; mIdx++) {
      teams.forEach((t, tIdx) => {
        if (mIdx < (t.members || []).length) {
          queue.push({ unitIdx: tIdx, unitName: t.name, color: t.color || '#f59e0b', actorName: t.members[mIdx].name, isCpu: false, diff: null, time: null });
        }
      });
    }
  } else {
    players.forEach((p, pIdx) => {
      queue.push({ unitIdx: pIdx, unitName: p.name, color: p.color || '#38bdf8', actorName: p.name, isCpu: !!p.isCpu, diff: null, time: null });
    });
  }

  let stepIdx = 0, phase = 'ready', startMs = 0;
  let voiceStopEnabled = true, micAnalyser = null, micData = null, voiceRaf = null;

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;color:#fff;border:4px solid #f59e0b;border-radius:18px;padding:10px 14px;width:100%;max-width:940px;max-height:96%;display:flex;flex-direction:column;justify-content:space-between;gap:8px;overflow-y:auto;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
        <span style="font-size:clamp(15px,2.2vw,24px);font-weight:900;color:#fde047;">⏱️ 体内時計ストップタイマー！</span>
        <div style="display:flex;gap:6px;align-items:center;">
          <button id="tb-voice-toggle" class="btn-small" style="background:#10b981;color:#fff;border-color:#fde047;">🎤 声ストップ: ON</button>
          <span style="background:#dc2626;color:#fff;padding:4px 14px;border-radius:12px;font-weight:900;font-size:clamp(14px,2vw,20px);">
            目標：${targetSec}.00 秒！
          </span>
        </div>
      </div>

      <div id="tb-scoreboard" style="display:grid;grid-template-columns:repeat(${isTeamBattle ? 3 : Math.min(5, players.length)},1fr);gap:6px;"></div>

      <div style="background:#fffbeb;color:#0f172a;border:3px solid #f59e0b;border-radius:16px;padding:10px 14px;text-align:center;">
        <div id="tb-turn-label" style="font-size:clamp(15px,2.3vw,24px);font-weight:900;color:#1e3a8a;margin-bottom:4px;">準備中…</div>
        <div id="tb-clock" style="background:#0f172a;color:#fde047;font-family:monospace;font-size:clamp(34px,6.5vw,62px);font-weight:900;padding:8px 20px;border-radius:14px;border:4px solid #334155;letter-spacing:2px;margin:4px auto;max-width:420px;">
          00.00 秒
        </div>
        <div style="display:flex;align-items:center;gap:8px;max-width:340px;margin:4px auto;">
          <span style="font-size:11px;font-weight:900;color:#475569;">🎤声量:</span>
          <div style="flex:1;height:10px;background:#e2e8f0;border-radius:6px;overflow:hidden;">
            <div id="tb-mic-bar" style="width:0%;height:100%;background:linear-gradient(90deg,#10b981,#f59e0b,#dc2626);"></div>
          </div>
        </div>
        <div id="tb-sub-msg" style="font-size:clamp(13px,1.8vw,18px);font-weight:bold;color:#475569;min-height:24px;"></div>
      </div>

      <div id="tb-controls" style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;"></div>
    </div>
  `;

  const boardEl = document.getElementById('tb-scoreboard');
  const turnLabel = document.getElementById('tb-turn-label');
  const clockEl = document.getElementById('tb-clock');
  const subMsg = document.getElementById('tb-sub-msg');
  const controlsEl = document.getElementById('tb-controls');
  const voiceToggle = document.getElementById('tb-voice-toggle');
  const micBar = document.getElementById('tb-mic-bar');

  async function initVoiceMonitor() {
    if (micAnalyser || typeof AIHelper === 'undefined' || !AIHelper.prepareMic) return;
    try {
      const stream = await AIHelper.prepareMic();
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      if (ctx.state === 'suspended') await ctx.resume();
      micAnalyser = ctx.createAnalyser();
      micAnalyser.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(micAnalyser);
      micData = new Uint8Array(micAnalyser.frequencyBinCount);
      const tickVoice = () => {
        if (phase === 'ended') return;
        if (micAnalyser && micData) {
          micAnalyser.getByteFrequencyData(micData);
          let sum = 0;
          for (let i = 0; i < micData.length; i++) sum += micData[i];
          const pct = Math.min(100, Math.round(((sum / micData.length) / 55) * 100));
          if (micBar) micBar.style.width = `${pct}%`;
          if (phase === 'running' && voiceStopEnabled && pct >= 48 && (performance.now() - startMs) > 600) {
            recordResult(+((performance.now() - startMs) / 1000).toFixed(2));
          }
        }
        voiceRaf = requestAnimationFrame(tickVoice);
      };
      voiceRaf = requestAnimationFrame(tickVoice);
    } catch (e) {}
  }

  voiceToggle.onclick = () => {
    AssetManager.playSE('button');
    voiceStopEnabled = !voiceStopEnabled;
    voiceToggle.textContent = voiceStopEnabled ? '🎤 声ストップ: ON' : '🔇 声ストップ: OFF';
    voiceToggle.style.background = voiceStopEnabled ? '#10b981' : '#64748b';
  };

  function calcUnitStats(unitIdx) {
    const items = queue.filter(q => q.unitIdx === unitIdx && q.diff !== null);
    if (items.length === 0) return { avg: null, count: 0 };
    return { avg: items.reduce((a, b) => a + b.diff, 0) / items.length, count: items.length };
  }

  function renderBoard() {
    const units = isTeamBattle ? teams : players;
    const curUnitIdx = stepIdx < queue.length ? queue[stepIdx].unitIdx : -1;
    boardEl.innerHTML = units.map((u, idx) => {
      const st = calcUnitStats(idx);
      const isAct = idx === curUnitIdx;
      const valTxt = st.avg !== null ? `平均誤差 ${st.avg.toFixed(2)}秒` : '未計測';
      return `<div style="background:${isAct ? '#1e3a8a' : '#1e293b'};border:2px solid ${isAct ? '#fde047' : (u.color || '#475569')};border-radius:10px;padding:5px 6px;text-align:center;">
        <div style="font-size:12px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${u.name}</div>
        <div style="font-size:12px;font-weight:bold;color:${st.avg !== null ? '#34d399' : '#94a3b8'};margin-top:2px;">${valTxt}</div>
      </div>`;
    }).join('');
  }
  function handleSpaceOrClick() {
    if (phase === 'ready') {
      const btn = document.getElementById('tb-action-btn');
      if (btn) btn.click();
    } else if (phase === 'running') {
      recordResult(+((performance.now() - startMs) / 1000).toFixed(2));
    } else if (phase === 'result') {
      const btn = document.getElementById('tb-next-btn');
      if (btn) btn.click();
    }
  }

  const onKeyDown = (e) => {
    if (e.code === 'Space') { e.preventDefault(); handleSpaceOrClick(); }
  };
  window.addEventListener('keydown', onKeyDown);

  function prepareStep() {
    if (stepIdx >= queue.length) { finishBattle(); return; }
    phase = 'ready';
    renderBoard();
    const item = queue[stepIdx];
    clockEl.textContent = '00.00 秒';
    clockEl.style.color = '#fde047';
    turnLabel.innerHTML = isTeamBattle
      ? `📱 <span style="color:${item.color};">${item.unitName}</span>：【${item.actorName}】の番！`
      : `👤 【${item.actorName}】の番！`;
    subMsg.textContent = `【スペースキー】でスタート → ${targetSec}秒で「ストップ！」と叫ぶかスペース！`;

    controlsEl.innerHTML = `<button id="tb-action-btn" class="btn-primary btn-big">▶️ 【スペース】${item.actorName} スタート！</button>`;
    document.getElementById('tb-action-btn').onclick = async () => {
      if (phase !== 'ready') return;
      AssetManager.playSE('button');
      if (voiceStopEnabled) await initVoiceMonitor();
      phase = 'running';
      startMs = performance.now();
      clockEl.textContent = '??.?? 秒';
      clockEl.style.color = '#f87171';
      subMsg.textContent = `🔥 計測中！！「ストップ！」と叫ぶか【スペース】で止めろ！！`;
      controlsEl.innerHTML = `<button id="tb-stop-btn" class="btn-primary btn-big" style="background:linear-gradient(135deg,#ef4444,#b91c1c);padding:14px 36px;">⏹️ 【スペース】ストップ！！</button>`;
      document.getElementById('tb-stop-btn').onpointerdown = (e) => {
        e.preventDefault();
        if (phase === 'running') recordResult(+((performance.now() - startMs) / 1000).toFixed(2));
      };
    };
  }

  function recordResult(measuredSec) {
    if (phase !== 'running') return;
    phase = 'result';
    const item = queue[stepIdx];
    const diff = +(Math.abs(measuredSec - targetSec)).toFixed(2);
    item.time = measuredSec; item.diff = diff;

    AssetManager.playSE(diff <= 0.30 ? 'fanfare' : 'plus');
    clockEl.textContent = `${measuredSec.toFixed(2)} 秒`;
    clockEl.style.color = diff <= 0.30 ? '#34d399' : '#fde047';
    subMsg.innerHTML = `目標 ${targetSec}.00秒 に対し <b>${measuredSec.toFixed(2)}秒</b>（誤差 <b style="color:#dc2626;">${diff.toFixed(2)}秒</b>）！`;
    renderBoard();

    stepIdx++;
    controlsEl.innerHTML = `<button id="tb-next-btn" class="btn-primary btn-big">${stepIdx >= queue.length ? '🏆 【スペース】最終結果へ！' : '➡️ 【スペース】次の人へ！'}</button>`;
    document.getElementById('tb-next-btn').onclick = () => { AssetManager.playSE('button'); prepareStep(); };
  }

  function finishBattle() {
    phase = 'ended';
    window.removeEventListener('keydown', onKeyDown);
    if (voiceRaf) cancelAnimationFrame(voiceRaf);
    renderBoard();
    const units = isTeamBattle ? teams : players;
    const rankedList = units.map((u, idx) => ({ unit: u, avg: calcUnitStats(idx).avg ?? 99 })).sort((a, b) => a.avg - b.avg);
    const ranking = rankedList.map(r => r.unit);
    const summary = rankedList.map((r, i) => `${i + 1}位:${r.unit.name}(${r.avg.toFixed(2)}秒差)`).join(' ／ ');

    AssetManager.playSE('fanfare');
    turnLabel.textContent = `🏆 1位は ${ranking[0].name}！！`;
    clockEl.textContent = `${rankedList[0].avg.toFixed(2)} 秒差`;
    clockEl.style.color = '#34d399';
    subMsg.textContent = summary;

    controlsEl.innerHTML = `<button id="tb-finish-btn" class="btn-primary btn-big">OK！報酬確定</button>`;
    document.getElementById('tb-finish-btn').onclick = () => onComplete({ ranking, comment: `目標${targetSec}秒！${summary}` });
  }

  prepareStep();
};
