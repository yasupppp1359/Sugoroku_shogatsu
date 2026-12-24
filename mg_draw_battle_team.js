/**
 * mg_draw_battle_team.js (35種お題デッキ＋ハヤト大表示版)
 * 突発チーム対抗：お絵描きローテーション対決
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.draw_battle_team = function(container, context, onComplete) {
  const battleTeams = context.battleTeams || [
    { id: 0, name: 'Aチーム', color: '#dc2626', members: [{name:'A1'},{name:'A2'},{name:'A3'},{name:'A4'}] },
    { id: 1, name: 'Bチーム', color: '#2563eb', members: [{name:'B1'},{name:'B2'},{name:'B3'}] },
    { id: 2, name: 'Cチーム', color: '#059669', members: [{name:'C1'},{name:'C2'},{name:'C3'}] }
  ];

    const TOPICS = [
    'ネコ', '富士山', '犬（ピノ）', '自転車', 'ラーメン', 'お寿司', 'パンダ',
    'ロケット', '太陽と海', '恐竜', '雪だるま', 'ケーキ', 'パトカー', 'ライオン',
    '新幹線', 'うさぎ', '飛行機', 'たこ焼き', '鏡餅', '鬼', 'イルカ',
    'ペンギン', 'カブトムシ', 'ソフトクリーム', 'ハンバーガー', '消防車',
    'メガネ', 'ギター', 'サッカー選手', 'お化け', 'ロボット', 'キリン',
    'カメ', 'りんご', '花火', 'おにぎり', 'スイカ', 'ゾウ', 'いちご', 'バナナ',
    '時計', '帽子', 'サボテン', '城', '獅子舞', '門松', 'サンタクロース',
    'ヘリコプター', 'タコ', 'UFO'
  ];

  window._mgDecks = window._mgDecks || {};
  const lastTeamDraw = localStorage.getItem('last_topic_draw_team_battle') || '';
  if (!window._mgDecks.draw_battle_team || window._mgDecks.draw_battle_team.length === 0) {
    window._mgDecks.draw_battle_team = [...TOPICS].sort(() => Math.random() - 0.5);
    if (window._mgDecks.draw_battle_team[window._mgDecks.draw_battle_team.length - 1] === lastTeamDraw) {
      window._mgDecks.draw_battle_team.unshift(window._mgDecks.draw_battle_team.pop());
    }
  }
  const topicWord = window._mgDecks.draw_battle_team.pop();
  try { localStorage.setItem('last_topic_draw_team_battle', topicWord); } catch (e) {}

  const hayatoBig = AssetManager.getCharHTML('hayato', '🤖', 72);

    const isRep = !!context.isRep;
  const orderedTeams = [...battleTeams].sort((a, b) => b.members.length - a.members.length);
  const turnQueue = [];
  for (let pIdx = 0; pIdx < 4; pIdx++) {
    orderedTeams.forEach((t, ordIdx) => {
      if (pIdx < t.members.length) {
        turnQueue.push({
          ordIdx, team: t, memberIdx: pIdx, member: t.members[pIdx],
          sec: isRep ? 10 : (t.members.length >= 4 ? 4 : 5)
        });
      }
    });
  }


  let stepIdx = 0;
  let canDraw = false;
  let isDrawing = false;
  let timerId = null;

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;color:#fff;border:3px solid #f59e0b;border-radius:16px;padding:8px 10px;width:100%;max-width:980px;height:100%;display:flex;flex-direction:column;gap:6px;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;flex-shrink:0;">
        <div style="font-weight:900;font-size:clamp(14px,2vw,22px);color:#fde047;">
          🎨 チーム対抗お絵描き！（お題：<span style="background:#dc2626;color:#fff;padding:1px 10px;border-radius:8px;">${topicWord}</span>）
        </div>
        <div id="dbt-status" style="font-weight:900;font-size:clamp(14px,2vw,22px);color:#38bdf8;">
          準備中…
        </div>
      </div>

      <div id="dbt-stage" style="flex:1;min-height:0;display:grid;grid-template-columns:2.4fr 1fr;grid-template-rows:1fr 1fr;gap:8px;overflow:hidden;">
        ${orderedTeams.map((t, idx) => `
          <div id="dbt-card-${idx}" style="background:#fff;border:4px solid ${t.color};border-radius:12px;display:flex;flex-direction:column;overflow:hidden;min-height:0;position:relative;">
            <div style="background:${t.color};color:#fff;padding:2px 8px;font-weight:900;font-size:clamp(11px,1.5vw,14px);display:flex;justify-content:space-between;flex-shrink:0;">
              <span>${t.name}</span>
              <span id="dbt-tag-${idx}">待機</span>
            </div>
            <div style="flex:1;min-height:0;background:#fff;position:relative;touch-action:none;">
              <canvas id="dbt-canvas-${idx}" width="680" height="420" style="width:100%;height:100%;display:block;touch-action:none;"></canvas>
            </div>
          </div>
        `).join('')}
      </div>

      <div id="dbt-bottom-bar" style="background:#1e293b;border:2px solid #f59e0b;border-radius:12px;padding:6px 12px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;flex-shrink:0;">
        <span id="dbt-hayato-slot" class="hidden" style="flex-shrink:0;">${hayatoBig}</span>
        <div id="dbt-bottom-msg" style="font-size:clamp(13px,1.7vw,18px);font-weight:bold;color:#fde047;flex:1;min-width:200px;">
          準備ができたら開始を押してください！
        </div>
        <div id="dbt-bottom-btns" style="display:flex;gap:8px;flex-wrap:wrap;">
          <button id="dbt-go-turn-btn" class="btn-primary">✏️ 開始！</button>
        </div>
      </div>

            <div id="dbt-intro" style="position:absolute;inset:0;background:rgba(15,23,42,0.93);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:16px;overflow-y:auto;z-index:20;">
        <div style="margin-bottom:8px;">${hayatoBig}</div>
        <h2 style="font-size:clamp(19px,3vw,32px);color:#fde047;margin-bottom:6px;">${isRep ? '⚔️ 代表者1名・10秒お絵描き対決！' : '🎨 チーム対抗！リレーお絵描きバトル！'}</h2>
        <p style="font-size:clamp(12px,1.8vw,18px);line-height:1.45;margin-bottom:14px;">
          お題：<b>「${topicWord}」</b><br>
          ${isRep
            ? '各チームの<b>代表者1名（1人10秒）</b>が描き切り、AIハヤトが<b>1位(+10万) / 2位(+5万)</b>を判定します！'
            : '<b>1人ずつ交代</b>で描き、AIハヤトが<b>1位(+10万) / 2位(+5万)</b>を判定します！<br>（3人チーム＝1人<b>5秒</b> / 4人チーム＝1人<b>4秒</b>）'}
        </p>
        <button id="dbt-start-btn" class="btn-primary btn-big">🚀 対決スタート！</button>
      </div>

    </div>
  `;

  const stageEl = document.getElementById('dbt-stage');
  const statusEl = document.getElementById('dbt-status');
  const bottomMsg = document.getElementById('dbt-bottom-msg');
  const bottomBtns = document.getElementById('dbt-bottom-btns');

  const canvases = orderedTeams.map((_, idx) => {
    const c = document.getElementById(`dbt-canvas-${idx}`);
    const cx = c.getContext('2d');
    cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, c.width, c.height);
    cx.strokeStyle = '#111827'; cx.lineWidth = 7; cx.lineCap = 'round'; cx.lineJoin = 'round';

    c.addEventListener('pointerdown', (e) => {
      if (!canDraw || stepIdx >= turnQueue.length || turnQueue[stepIdx].ordIdx !== idx) return;
      e.preventDefault(); c.setPointerCapture(e.pointerId); isDrawing = true;
      const r = c.getBoundingClientRect();
      cx.beginPath(); cx.moveTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height);
    });
    c.addEventListener('pointermove', (e) => {
      if (!canDraw || !isDrawing || stepIdx >= turnQueue.length || turnQueue[stepIdx].ordIdx !== idx) return;
      e.preventDefault(); const r = c.getBoundingClientRect();
      cx.lineTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height); cx.stroke();
    });
    c.addEventListener('pointerup', () => { isDrawing = false; });
    c.addEventListener('pointercancel', () => { isDrawing = false; });
    return c;
  });

  function layoutCards(activeOrdIdx) {
    if (activeOrdIdx === null) {
      stageEl.style.gridTemplateColumns = '1fr 1fr 1fr';
      stageEl.style.gridRow = '1fr';
      orderedTeams.forEach((_, idx) => {
        const card = document.getElementById(`dbt-card-${idx}`);
        card.style.gridColumn = `${idx + 1} / ${idx + 2}`;
        card.style.gridRow = '1 / 2';
        document.getElementById(`dbt-tag-${idx}`).textContent = '完成!';
      });
      return;
    }

    stageEl.style.gridTemplateColumns = '2.4fr 1fr';
    stageEl.style.gridTemplateRows = '1fr 1fr';
    let wipeRow = 1;
    orderedTeams.forEach((_, idx) => {
      const card = document.getElementById(`dbt-card-${idx}`);
      const tag = document.getElementById(`dbt-tag-${idx}`);
      if (idx === activeOrdIdx) {
        card.style.gridColumn = '1 / 2'; card.style.gridRow = '1 / 3'; tag.textContent = '描き番!';
      } else {
        card.style.gridColumn = '2 / 3'; card.style.gridRow = `${wipeRow} / ${wipeRow + 1}`; wipeRow++; tag.textContent = 'ワイプ';
      }
    });
  }

  document.getElementById('dbt-start-btn').onclick = () => {
    AssetManager.playSE('button');
    document.getElementById('dbt-intro').classList.add('hidden');
    prepareTurn();
  };

  function prepareTurn() {
    if (stepIdx >= turnQueue.length) { finishAllTurns(); return; }
    const item = turnQueue[stepIdx];
    layoutCards(item.ordIdx);
    statusEl.textContent = `${item.team.name} (${item.memberIdx + 1}/${item.team.members.length})`;
    bottomMsg.innerHTML = `📱 <span style="color:#fff;">${item.team.name} の ${item.memberIdx + 1}人目（${item.member.name}）</span> に渡してね！`;
    bottomBtns.innerHTML = `<button id="dbt-go-turn-btn" class="btn-primary">✏️ 開始！（${item.sec}秒）</button>`;

    document.getElementById('dbt-go-turn-btn').onclick = () => {
      AssetManager.playSE('button');
      bottomBtns.innerHTML = '';
      bottomMsg.textContent = `🔥 ${item.member.name} が描画中！（お題：${topicWord}）`;
      canDraw = true;
      const startMs = Date.now(), limitMs = item.sec * 1000;
      timerId = setInterval(() => {
        const rem = Math.max(0, limitMs - (Date.now() - startMs));
        statusEl.textContent = `${item.member.name}：残り ${(rem / 1000).toFixed(1)}秒`;
        if (rem <= 0) {
          clearInterval(timerId); canDraw = false; isDrawing = false; AssetManager.playSE('alert');
          stepIdx++; prepareTurn();
        }
      }, 50);
    };
  }

  async function finishAllTurns() {
    layoutCards(null);
    statusEl.textContent = '🤖 AIハヤト審査中…';
    document.getElementById('dbt-hayato-slot').classList.remove('hidden');
    AssetManager.playSE('fanfare');

    if (typeof AIHelper !== 'undefined' && AIHelper.hasApiKey()) {
      bottomMsg.textContent = `AIハヤトがお題「${topicWord}」に対して一番上手いチームを審査中です…`;
      bottomBtns.innerHTML = '';

      try {
        const teamNames = orderedTeams.map(t => t.name);
        const aiRes = await AIHelper.judgeTeamDrawings(canvases, teamNames, topicWord);
        const rankedTeams = aiRes.order.map(i => orderedTeams[i]);

        statusEl.textContent = `🏆 1位 ${rankedTeams[0].name}！`;
        AssetManager.playSE('plus');
        bottomMsg.innerHTML = `
          <div>🥇1位:<b>${rankedTeams[0].name}</b> ／ 🥈2位:<b>${rankedTeams[1].name}</b> ／ 🥉3位:${rankedTeams[2].name}</div>
          <div style="font-size:13px;color:#cbd5e1;">💬「${aiRes.comment}」</div>
        `;
        bottomBtns.innerHTML = `<button id="dbt-ai-ok" class="btn-primary">OK！報酬確定</button>`;
        document.getElementById('dbt-ai-ok').onclick = () => onComplete({ ranking: rankedTeams, comment: aiRes.comment });
        return;
      } catch (e) {
        bottomMsg.textContent = `⚠️ AI通信エラー（${e.message}）：手動で1位と2位を選んでください`;
      }
    } else {
      bottomMsg.textContent = `📱 AIキー未設定：お題「${topicWord}」の1位→2位をタップして選択！`;
    }

    let p1 = null;
    function renderManualBtns() {
      bottomBtns.innerHTML = '';
      bottomMsg.textContent = p1 === null ? `🥇 1位（+100,000円）のチームをタップ！` : `🥇1位:${orderedTeams[p1].name} → 🥈 2位（+50,000円）をタップ！`;
      orderedTeams.forEach((t, i) => {
        if (i === p1) return;
        const b = document.createElement('button');
        b.className = 'btn-secondary'; b.textContent = t.name;
        b.onclick = () => {
          AssetManager.playSE('button');
          if (p1 === null) { p1 = i; renderManualBtns(); }
          else {
            const p3 = [0, 1, 2].find(x => x !== p1 && x !== i);
            onComplete({ ranking: [orderedTeams[p1], orderedTeams[i], orderedTeams[p3]] });
          }
        };
        bottomBtns.appendChild(b);
      });
    }
    renderManualBtns();
  }
};
