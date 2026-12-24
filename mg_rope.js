/**
 * mg_rope.js (100倍対応・横画面フィット完全版)
 * ミニゲーム：大縄跳び（マルチタッチ全員同時ジャンプ・緩急＆お邪魔声援あり）
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.rope = function(container, context, onComplete) {
  const team = context.team || { name: 'テストチーム', members: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] };
  const members = team.members;
  const hardMode = !!context.hardMode;
  const endless = hardMode || !!context.endlessRope;
  const maxGoal = endless ? 999 : 20;

  const W = 860;
  const H = 350;
  const GROUND_Y = 280;

  const DISTRACTORS = [
    'アーニャ「ピーナッツが好き！」',
    'でで「いま！…あ、嘘！」',
    'ともちゃん「キャー！Gが出た！！」',
    'ようこちゃん「UFO見つけたかも！」',
    '父上「尺八吹くぞ〜プォ〜♪」',
    'ミセス「ケセラセラ〜♪」',
    'ピノ「ワンワンッ！（フェイント）」',
    '別班「今すぐ飛べ！（ダミー）」'
  ];

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;border:3px solid #fbbf24;border-radius:16px;padding:6px 10px;width:100%;max-width:980px;height:100%;display:flex;flex-direction:column;gap:6px;touch-action:none;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;flex-shrink:0;">
        <div style="font-size:clamp(14px,2.1vw,24px);font-weight:900;color:#fde047;">
          ➰ 協力！大縄跳び ${endless ? '（エンドレス！）' : '（最大20回）'}
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <span id="rope-speed-badge" style="background:#334155;color:#fff;padding:3px 10px;border-radius:10px;font-weight:900;font-size:clamp(11px,1.5vw,14px);">スピード: ふつう</span>
          <span id="rope-count-badge" style="background:#dc2626;color:#fff;padding:3px 14px;border-radius:12px;font-weight:900;font-size:clamp(14px,2.1vw,22px);">
            連続 0 回
          </span>
        </div>
      </div>

      <div style="position:relative;flex:1;min-height:0;background:linear-gradient(to bottom,#7dd3fc,#e0f2fe 70%,#86efac 70%);border-radius:12px;overflow:hidden;touch-action:none;">
        <canvas id="rope-canvas" width="${W}" height="${H}" style="width:100%;height:100%;display:block;"></canvas>

        <div id="rope-distract" class="hidden" style="position:absolute;top:10px;left:50%;transform:translateX(-50%);max-width:92%;background:#fef08a;color:#dc2626;border:3px solid #dc2626;padding:5px 16px;border-radius:20px;font-weight:900;font-size:clamp(13px,2vw,22px);box-shadow:0 4px 10px rgba(0,0,0,0.3);white-space:nowrap;pointer-events:none;">
        </div>
      </div>

      <div id="rope-buttons" style="display:grid;grid-template-columns:repeat(${members.length}, 1fr);gap:8px;height:clamp(54px,16vh,94px);flex-shrink:0;touch-action:none;">
        ${members.map((m, i) => `
          <button class="rope-jump-btn" data-idx="${i}" style="
            background:linear-gradient(135deg,#f97316,#ea580c);
            color:#fff;border:2px solid #fde047;border-radius:12px;
            font-size:clamp(13px,1.9vw,20px);font-weight:900;
            box-shadow:0 3px 0 #9a3412;touch-action:none;line-height:1.2;
          ">⬆️ ${m.name}<br><small style="font-size:11px;">ジャンプ！</small></button>
        `).join('')}
      </div>

      <div id="rope-intro" style="position:absolute;inset:0;background:rgba(15,23,42,0.92);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:14px;overflow-y:auto;z-index:20;">
        <h2 style="font-size:clamp(18px,3vw,32px);color:#fde047;margin-bottom:6px;">➰ 全員でタイミングを合わせてジャンプ！</h2>
        <p style="font-size:clamp(12px,1.8vw,18px);line-height:1.45;margin-bottom:14px;">
          縄が来たら下の<b>自分のボタン</b>を同時にタップ！<br>
          7回:2万円 / 12回:5万円 / 15回:10万円 / 20回:15万円${endless ? ' / 25回〜:20万円' : ''}<br>
          <span style="color:#f87171;">※7回から緩急、11回からお邪魔声援が出るよ！</span>
        </p>
        <button id="rope-start-btn" class="btn-primary btn-big">🚀 スタート！</button>
      </div>
    </div>
  `;

  const canvas = document.getElementById('rope-canvas');
  const ctx = canvas.getContext('2d');
  const countBadge = document.getElementById('rope-count-badge');
  const speedBadge = document.getElementById('rope-speed-badge');
  const distractEl = document.getElementById('rope-distract');

  const chars = members.map((m, i) => ({
    name: m.name,
    x: (W / (members.length + 1)) * (i + 1),
    jumpUntil: 0,
    jumpStart: 0,
    color: ['#ef4444', '#3b82f6', '#10b981', '#a855f7'][i % 4]
  }));

  const JUMP_DURATION = 500;
  let running = false;
  let ended = false;
  let jumps = 0;
  let angle = -Math.PI * 0.6;
  let baseSpeed = 0.048;
  let speedFactor = 1.0;
  let lastDistractJump = -1;
  let rafId = null;

  AssetManager.speak('大縄跳び！みんなで同じタイミングでジャンプしてね！');

  document.querySelectorAll('.rope-jump-btn').forEach(btn => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!running || ended) return;
      const idx = parseInt(btn.dataset.idx, 10);
      const now = Date.now();
      if (now >= chars[idx].jumpUntil) {
        chars[idx].jumpStart = now;
        chars[idx].jumpUntil = now + JUMP_DURATION;
        AssetManager.playSE('jump');
        btn.style.transform = 'scale(0.93)';
        setTimeout(() => { btn.style.transform = ''; }, 120);
      }
    });
  });

  document.getElementById('rope-start-btn').onclick = () => {
    AssetManager.playSE('button');
    document.getElementById('rope-intro').classList.add('hidden');
    running = true;
    loop();
  };

  function updateSpeedGimmick() {
    if (jumps < 6) {
      speedFactor = 1.0 + jumps * 0.04;
      speedBadge.textContent = 'スピード: ふつう';
      speedBadge.style.background = '#334155';
    } else {
      const r = Math.random();
      if (r < 0.35) {
        speedFactor = 1.48;
        speedBadge.textContent = '⚡ スピードUP！';
        speedBadge.style.background = '#dc2626';
      } else if (r < 0.68) {
        speedFactor = 0.72;
        speedBadge.textContent = '🐢 ゆっくり〜！';
        speedBadge.style.background = '#0284c7';
      } else {
        speedFactor = 1.15;
        speedBadge.textContent = '🔥 リズム良く！';
        speedBadge.style.background = '#d97706';
      }
    }

    if (jumps >= 10 && jumps !== lastDistractJump && Math.random() < 0.75) {
      lastDistractJump = jumps;
      const txt = DISTRACTORS[Math.floor(Math.random() * DISTRACTORS.length)];
      distractEl.textContent = `📣 ${txt}`;
      distractEl.classList.remove('hidden');
      setTimeout(() => {
        if (!ended) distractEl.classList.add('hidden');
      }, 1500);
    }
  }

  function endRope(msg) {
    if (ended) return;
    ended = true;
    running = false;
    cancelAnimationFrame(rafId);

    let reward = 0;
    if (endless && jumps >= 25) reward = 200000;
    else if (jumps >= 20) reward = 150000;
    else if (jumps >= 15) reward = 100000;
    else if (jumps >= 12) reward = 50000;
    else if (jumps >= 7)  reward = 20000;

    const success = jumps >= 7;
    AssetManager.playSE(success ? 'fanfare' : 'minus');

    distractEl.textContent = msg;
    distractEl.style.color = success ? '#059669' : '#dc2626';
    distractEl.style.borderColor = success ? '#059669' : '#dc2626';
    distractEl.classList.remove('hidden');

    setTimeout(() => {
      onComplete({
        success,
        reward,
        score: jumps,
        message: `連続 ${jumps}回 ジャンプ成功！（${reward.toLocaleString()}円獲得）`
      });
    }, 1600);
  }

  function loop() {
    const now = Date.now();
    const prevAngle = angle;
    angle += baseSpeed * speedFactor;

    const bottomAngle = Math.PI / 2;
    const prevMod = ((prevAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const curMod = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

    if (prevMod < bottomAngle && curMod >= bottomAngle) {
      const failedChar = chars.find(c => now > c.jumpUntil || now < c.jumpStart);
      if (failedChar) {
        AssetManager.playSE('hit');
        endRope(`💥 ${failedChar.name} が引っかかった！記録 ${jumps}回！`);
        drawScene(now, true);
        return;
      }

      jumps++;
      AssetManager.playSE('step');
      countBadge.textContent = `連続 ${jumps} 回`;
      if (jumps >= maxGoal) {
        endRope(`🎉 20回パーフェクト達成！！`);
        drawScene(now, false);
        return;
      }
      updateSpeedGimmick();
    }

    drawScene(now, false);
    if (!ended) rafId = requestAnimationFrame(loop);
  }

  function drawScene(now, crashed) {
    ctx.clearRect(0, 0, W, H);

    const ropeSin = Math.sin(angle);
    const ropeY = 160 + ropeSin * 125;
    const ropeInFront = Math.cos(angle) >= 0;

    function drawRope() {
      ctx.save();
      ctx.strokeStyle = crashed ? '#ef4444' : '#78350f';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(40, 160);
      ctx.quadraticCurveTo(W / 2, ropeY * 1.45 - 75, W - 40, 160);
      ctx.stroke();

      ctx.fillStyle = ropeSin > 0.7 ? '#ef4444' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(W / 2, (160 + (ropeY * 1.45 - 75)) / 2 + 12, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 38px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🧓', 32, GROUND_Y - 10);
    ctx.fillText('👵', W - 32, GROUND_Y - 10);

    if (!ropeInFront) drawRope();

    chars.forEach(c => {
      let yOffset = 0;
      if (now < c.jumpUntil) {
        const t = (now - c.jumpStart) / JUMP_DURATION;
        yOffset = -Math.sin(t * Math.PI) * 90;
      }
      const cy = GROUND_Y + yOffset;

      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(c.x, GROUND_Y + 6, 26, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = c.color;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c.x, cy - 30, 25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(yOffset < -10 ? '😆' : '🙂', c.x, cy - 22);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(c.name, c.x, GROUND_Y + 30);
    });

    if (ropeInFront) drawRope();
  }
};