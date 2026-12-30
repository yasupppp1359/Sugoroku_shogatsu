/**
 * mg_stack.js (チーム跨ぎ渡し待機対応・完全版)
 * ミニゲーム：協力バランス・動物タワーバトル風（Matter.js使用）
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.stack = function(container, context, onComplete) {
  const battleTeams = context.battleTeams || null;
  const isBattle = Array.isArray(battleTeams) && battleTeams.length > 0;
  const singleTeam = context.team || { name: 'テストチーム', members: [{ name: '1人目' }, { name: '2人目' }, { name: '3人目' }] };
  const hardMode = !!context.hardMode;
  const MAX_GOAL = isBattle ? 999 : 20;

  if (typeof Matter === 'undefined') {
    container.innerHTML = `<div style="background:#fff;color:#000;padding:24px;border-radius:16px;text-align:center;">
      <p>物理エンジン(Matter.js)が読み込まれていません（オフライン等）</p>
      <button id="st-err-ok" class="btn-primary" style="margin-top:12px;">進む</button>
    </div>`;
    document.getElementById('st-err-ok').onclick = () => {
      if (isBattle) onComplete({ loserTeam: battleTeams[0] });
      else onComplete({ success: true, reward: 30000, score: 100 });
    };
    return;
  }

  const W = 820;
  const H = 480;
  const BASE_TOP_Y = 375;

  function calcReward(cnt) {
    if (cnt < 6) return 0;
    return (cnt - 5) * 10000;
  }

  function getNextHint(cnt) {
    if (cnt < 6) return `あと${6 - cnt}個で10,000円`;
    if (cnt >= MAX_GOAL) return `MAX達成!`;
    return `次で${calcReward(cnt + 1).toLocaleString()}円!`;
  }

  function computeConvexHull(points) {
    if (points.length < 3) return points;
    const pts = [...points].sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));
    const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    const lower = [];
    for (const p of pts) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
      lower.push(p);
    }
    const upper = [];
    for (let i = pts.length - 1; i >= 0; i--) {
      const p = pts[i];
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
      upper.push(p);
    }
    lower.pop();
    upper.pop();
    const hull = lower.concat(upper);
    if (hull.length > 14) {
      const step = hull.length / 14;
      const reduced = [];
      for (let i = 0; i < 14; i++) reduced.push(hull[Math.floor(i * step)]);
      return reduced;
    }
    return hull;
  }

  function loadCutoutImage(baseName, cb) {
    const tryExt = (extIdx) => {
      const exts = ['png', 'jpg', 'jpeg'];
      if (extIdx >= exts.length) { cb(null); return; }
      const img = new Image();
      img.onload = () => {
        try {
          const cw = Math.min(340, img.width);
          const ch = Math.round(img.height * (cw / img.width));
          const c = document.createElement('canvas');
          c.width = cw;
          c.height = ch;
          const cx = c.getContext('2d');
          cx.drawImage(img, 0, 0, cw, ch);

          const imgData = cx.getImageData(0, 0, cw, ch);
          const d = imgData.data;

          const cornerIdxs = [0, (cw - 1) * 4, ((ch - 1) * cw) * 4, (ch * cw - 1) * 4];
          let opaqueWhiteCount = 0;
          let opaqueBlackCount = 0;
          cornerIdxs.forEach(idx => {
            const r = d[idx], g = d[idx + 1], b = d[idx + 2], a = d[idx + 3];
            if (a > 200) {
              if (r > 195 && g > 195 && b > 195 && Math.max(r, g, b) - Math.min(r, g, b) < 30) {
                opaqueWhiteCount++;
              } else if (r < 42 && g < 42 && b < 42) {
                opaqueBlackCount++;
              }
            }
          });

          const matchBg = (idx) => {
            const r = d[idx], g = d[idx + 1], b = d[idx + 2], a = d[idx + 3];
            if (a <= 15) return true;
            if (opaqueWhiteCount >= 2) {
              return r > 198 && g > 198 && b > 198 && (Math.max(r, g, b) - Math.min(r, g, b) < 32);
            }
            if (opaqueBlackCount >= 2) {
              return r < 42 && g < 42 && b < 42;
            }
            return false;
          };

          if (opaqueWhiteCount >= 2 || opaqueBlackCount >= 2) {
            const visited = new Uint8Array(cw * ch);
            const queue = [];
            const pushIfBg = (px, py) => {
              const pIdx = py * cw + px;
              if (visited[pIdx]) return;
              if (matchBg(pIdx * 4)) {
                visited[pIdx] = 1;
                queue.push(pIdx);
              }
            };
            for (let x = 0; x < cw; x++) { pushIfBg(x, 0); pushIfBg(x, ch - 1); }
            for (let y = 0; y < ch; y++) { pushIfBg(0, y); pushIfBg(cw - 1, y); }

            let head = 0;
            while (head < queue.length) {
              const cur = queue[head++];
              d[cur * 4 + 3] = 0;
              const x = cur % cw;
              const y = (cur - x) / cw;
              if (x > 0) pushIfBg(x - 1, y);
              if (x < cw - 1) pushIfBg(x + 1, y);
              if (y > 0) pushIfBg(x, y - 1);
              if (y < ch - 1) pushIfBg(x, y + 1);
            }
            cx.putImageData(imgData, 0, 0);
          }

          let minX = cw, minY = ch, maxX = 0, maxY = 0;
          const samplePts = [];
          const step = Math.max(2, Math.floor(Math.min(cw, ch) / 40));

          for (let y = 0; y < ch; y++) {
            for (let x = 0; x < cw; x++) {
              if (d[(y * cw + x) * 4 + 3] > 50) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
                if (x % step === 0 && y % step === 0) {
                  samplePts.push({ x, y });
                }
              }
            }
          }

          if (maxX > minX && maxY > minY) {
            const tw = maxX - minX + 1;
            const th = maxY - minY + 1;
            const trimmed = document.createElement('canvas');
            trimmed.width = tw;
            trimmed.height = th;
            trimmed.getContext('2d').drawImage(c, minX, minY, tw, th, 0, 0, tw, th);

            const normPts = samplePts.map(p => ({
              x: (p.x - minX) / tw - 0.5,
              y: (p.y - minY) / th - 0.5
            }));
            trimmed._hullNorm = computeConvexHull(normPts);
            cb(trimmed);
            return;
          }
          cb(c);
        } catch (e) {
          cb(img);
        }
      };
      img.onerror = () => tryExt(extIdx + 1);
      img.src = `assets/img/${baseName}.${exts[extIdx]}`;
    };
    tryExt(0);
  }

  const ITEMS = [
    { file: 'stack_1', name: 'ひつじん看板', shape: 'rect', w: 78, h: 46, color: '#57534e', emoji: '🪧' },
    { file: 'stack_2', name: '国数塾・G',    shape: 'rect', w: 82, h: 45, color: '#38bdf8', emoji: '🎨' },
    { file: 'stack_3', name: 'ジンギスカン', shape: 'poly', w: 74, h: 62, color: '#1f2937', emoji: '🥘' },
    { file: 'stack_4', name: 'ウイスキー',   shape: 'rect', w: 36, h: 82, color: '#b45309', emoji: '🍾' },
    { file: 'stack_5', name: '鏡餅',         shape: 'trap', w: 64, h: 68, color: '#fffbeb', emoji: '🎍' },
    { file: 'stack_6', name: 'セグウェイ',   shape: 'rect', w: 76, h: 58, color: '#334155', emoji: '🛞' },
    { file: 'stack_7', name: '田中一郎',     shape: 'rect', w: 30, h: 84, color: '#a16207', emoji: '🪵' }
  ];

  let itemDeck = [];
  function drawNextItem() {
    if (itemDeck.length === 0) {
      itemDeck = [...ITEMS];
      for (let i = itemDeck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [itemDeck[i], itemDeck[j]] = [itemDeck[j], itemDeck[i]];
      }
    }
    return itemDeck.pop();
  }

  let baseDogImg = null;
  let baseDrawRect = { x: W / 2 - 210, y: BASE_TOP_Y - 78, w: 420, h: 245 };
  loadCutoutImage('stack_base', (res) => {
    baseDogImg = res;
    if (res) {
      const bw = 420;
      const bh = Math.round(bw * (res.height / res.width));
      baseDrawRect = { x: W / 2 - bw / 2, y: H - bh - 2, w: bw, h: bh };
    }
  });
  ITEMS.forEach(it => {
    it.imgCanvas = null;
    loadCutoutImage(it.file, (res) => { it.imgCanvas = res; });
  });

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;border:3px solid #f59e0b;border-radius:16px;padding:6px 10px;width:100%;max-width:960px;height:100%;display:flex;flex-direction:column;gap:6px;touch-action:none;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;flex-shrink:0;">
        <div id="stack-turn-banner" style="font-size:clamp(13px,1.9vw,20px);font-weight:900;color:#fde047;">
          🐕 ピノの背中に積もう！
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <span id="stack-wind-badge" class="hidden" style="background:#0284c7;color:#fff;padding:2px 8px;border-radius:10px;font-weight:900;font-size:12px;">🍃 風: なし</span>
          <span id="stack-count-badge" style="background:#334155;color:#fff;padding:3px 10px;border-radius:10px;font-weight:900;font-size:clamp(12px,1.7vw,17px);">
            積んだ数: 0個
          </span>
          <span id="stack-prize-badge" style="background:#475569;color:#e2e8f0;padding:3px 12px;border-radius:10px;font-weight:900;font-size:clamp(12px,1.8vw,18px);border:2px solid #94a3b8;">
            ${isBattle ? '⚔️ 落としたら即敗退！' : '💰 0円 (あと6個で10,000円)'}
          </span>
          <button id="stack-finish-now-btn" class="hidden" style="
            background:linear-gradient(135deg,#10b981,#059669);color:#fff;border:2px solid #fde047;
            padding:3px 12px;border-radius:10px;font-weight:900;font-size:clamp(12px,1.7vw,17px);
            box-shadow:0 2px 8px rgba(16,185,129,0.5);
          ">🏁 ここで確定！(3秒耐える)</button>
          <span id="stack-timer" style="color:#38bdf8;font-weight:900;font-size:clamp(14px,1.9vw,19px);">
            10.0秒
          </span>
        </div>
      </div>

      <div id="stack-stage" style="position:relative;flex:1;min-height:0;background:linear-gradient(to bottom,#bae6fd,#e0f2fe 78%,#fef3c7);border-radius:12px;overflow:hidden;touch-action:none;">
        <canvas id="stack-canvas" width="${W}" height="${H}" style="width:100%;height:100%;display:block;touch-action:none;"></canvas>

        <button id="stack-rotate-btn" style="
          position:absolute;bottom:10px;left:12px;
          background:rgba(255,255,255,0.94);color:#0f172a;border:3px solid #2563eb;
          border-radius:50px;padding:8px 18px;font-weight:900;font-size:clamp(13px,1.8vw,17px);
          box-shadow:0 4px 10px rgba(0,0,0,0.25);z-index:10;touch-action:none;
        ">🔄 回転 (45°)</button>

        <div id="stack-center-msg" class="hidden" style="position:absolute;top:10px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,0.82);color:#fde047;padding:6px 18px;border-radius:20px;font-size:clamp(15px,2.3vw,24px);font-weight:900;pointer-events:none;white-space:nowrap;"></div>

        <!-- チーム跨ぎ渡し待機バー（下のタワーを見ながら落ち着いて渡せる！） -->
        <div id="stack-handoff-bar" class="hidden" style="position:absolute;top:12px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.92);border:3px solid #fde047;border-radius:18px;padding:10px 20px;text-align:center;z-index:15;box-shadow:0 8px 24px rgba(0,0,0,0.45);max-width:92%;">
          <div id="stack-handoff-msg" style="font-size:clamp(14px,2.1vw,22px);font-weight:900;color:#fde047;margin-bottom:8px;">スマホを渡してね！</div>
          <button id="stack-handoff-btn" class="btn-primary">▶️ 準備OK！スタート！</button>
        </div>
      </div>

      <div id="stack-intro" style="position:absolute;inset:0;background:rgba(15,23,42,0.92);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:16px;overflow-y:auto;z-index:20;">
        <h2 style="font-size:clamp(18px,3vw,30px);color:#fde047;margin-bottom:6px;">
          🐕 ${isBattle ? 'チーム対抗！ピノ・サドンデス・タワー！' : 'ピノ・バランス・タワーバトル！'}
        </h2>
        <p style="font-size:clamp(12px,1.7vw,17px);line-height:1.45;margin-bottom:14px;">
          ${isBattle
            ? '3チーム交代で1個ずつピノに乗せていくサドンデス勝負！（渡してから開始ボタンでスタート）<br><b>落としたチームが0円、残りの2チームが＋50,000円ずつ獲得！</b>'
            : `順番に積んで <b>6個で 10,000円！</b> 以降1つ追加ごとに <b>＋10,000円</b> アップ！<br>6個以上積んだら右上の<b>「🏁 ここで確定！」</b>で確定するか、さらに上を狙おう！<br>${hardMode ? '<span style="color:#38bdf8;">🍃 Bゾーン特別ルール：ときどき横風が吹きます！</span><br>' : ''}(※欲張って崩れたら0円になるので要注意！)`}
        </p>
        <button id="stack-start-btn" class="btn-primary btn-big">🚀 スタート！</button>
      </div>
    </div>
  `;

  const canvas = document.getElementById('stack-canvas');
  const ctx = canvas.getContext('2d');
  const turnBanner = document.getElementById('stack-turn-banner');
  const countBadge = document.getElementById('stack-count-badge');
  const prizeBadge = document.getElementById('stack-prize-badge');
  const finishNowBtn = document.getElementById('stack-finish-now-btn');
  const timerEl = document.getElementById('stack-timer');
  const centerMsg = document.getElementById('stack-center-msg');
  const windBadge = document.getElementById('stack-wind-badge');
  const handoffBar = document.getElementById('stack-handoff-bar');
  const handoffMsg = document.getElementById('stack-handoff-msg');
  const handoffBtn = document.getElementById('stack-handoff-btn');
  if (hardMode && !isBattle) windBadge.classList.remove('hidden');

  const { Engine, World, Bodies, Body } = Matter;
  const engine = Engine.create();
  engine.gravity.y = 0.72;

  let baseAdded = false;
  function ensureBaseBodies() {
    if (baseAdded) return;
    baseAdded = true;
    const bx = baseDrawRect.x;
    const by = baseDrawRect.y;
    const bw = baseDrawRect.w;
    const bh = baseDrawRect.h;

    const back = Bodies.rectangle(bx + bw * 0.51, by + bh * 0.58, bw * 0.46, bh * 0.36, {
      isStatic: true, friction: 0.98, frictionStatic: 1.0, restitution: 0.0
    });
    const neck = Bodies.circle(bx + bw * 0.27, by + bh * 0.36, bw * 0.075, {
      isStatic: true, friction: 0.98, frictionStatic: 1.0, restitution: 0.0
    });
    const head = Bodies.circle(bx + bw * 0.17, by + bh * 0.24, bw * 0.105, {
      isStatic: true, friction: 0.98, frictionStatic: 1.0, restitution: 0.0
    });
    const tail = Bodies.circle(bx + bw * 0.80, by + bh * 0.24, bw * 0.12, {
      isStatic: true, friction: 0.98, frictionStatic: 1.0, restitution: 0.0
    });

    World.add(engine.world, [back, neck, head, tail]);
  }

  let placedBlocks = [];
  let droppedCount = 0;
  let stableCount = 0;
  let lastActorTeam = singleTeam;
  let currentItem = null;
  let ghostX = W / 2;
  let ghostY = 120;
  let ghostAngle = 0;
  let ghostDir = 1;
  let cameraY = 0;
  let phase = 'intro'; // intro, handoff, aiming, interval, keeping, ended
  let turnStartMs = 0;
  let keepEndMs = 0;
  let windForce = 0;
  let lastWindChange = 0;
  let rafId = null;

  function getCurrentTurnInfo(dropIndex) {
    if (!isBattle) {
      const m = singleTeam.members[dropIndex % singleTeam.members.length];
      return { team: singleTeam, member: m, label: `${(dropIndex % singleTeam.members.length) + 1}人目：${m.name}` };
    }
    const tIdx = dropIndex % battleTeams.length;
    const roundInTeam = Math.floor(dropIndex / battleTeams.length);
    const t = battleTeams[tIdx];
    const m = t.members[roundInTeam % t.members.length];
    return { team: t, member: m, label: `[${t.name}] ${m.name}` };
  }

  function updateHeaderBadges() {
    countBadge.textContent = `積んだ数: ${stableCount}個`;
    if (isBattle) {
      prizeBadge.textContent = '⚔️ 落としたら即0円！他2チーム+5万円';
      finishNowBtn.classList.add('hidden');
      return;
    }

    const prize = calcReward(stableCount);
    const hint = getNextHint(stableCount);
    prizeBadge.textContent = `💰 ${prize.toLocaleString()}円 (${hint})`;

    if (prize > 0) {
      prizeBadge.style.background = 'linear-gradient(135deg,#eab308,#d97706)';
      prizeBadge.style.color = '#fff';
      prizeBadge.style.borderColor = '#fef08a';
      if (phase === 'aiming') finishNowBtn.classList.remove('hidden');
      else finishNowBtn.classList.add('hidden');
    } else {
      prizeBadge.style.background = '#475569';
      prizeBadge.style.color = '#e2e8f0';
      prizeBadge.style.borderColor = '#94a3b8';
      finishNowBtn.classList.add('hidden');
    }
  }

  AssetManager.speak(isBattle
    ? 'チーム対抗ピノタワーバトル！落としたチームが負けです！'
    : 'ピノ・バランス・タワーバトル！6個以上で賞金ゲット！どんどん積んでね！');

  document.getElementById('stack-start-btn').onclick = () => {
    AssetManager.playSE('button');
    document.getElementById('stack-intro').classList.add('hidden');
    ensureBaseBodies();
    prepareNextTurnOrHandoff(false);
    lastWindChange = Date.now();
    loop();
  };

  finishNowBtn.onclick = () => {
    if (isBattle || phase !== 'aiming' || stableCount < 6) return;
    AssetManager.playSE('button');
    startKeepCountdown();
  };

  function startKeepCountdown() {
    phase = 'keeping';
    keepEndMs = Date.now() + 3000;
    updateHeaderBadges();
    const prize = calcReward(stableCount);
    turnBanner.textContent = `⏳ ${prize.toLocaleString()}円確定へ！3秒キープ！！`;
    centerMsg.classList.remove('hidden');
    AssetManager.speak('ラスト！3秒間耐えて！');
  }

  document.getElementById('stack-rotate-btn').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (phase !== 'aiming') return;
    AssetManager.playSE('button');
    ghostAngle += Math.PI / 4;
  });

  function getHighestPlacedY() {
    let minY = baseDrawRect.y + baseDrawRect.h * 0.36;
    placedBlocks.forEach(b => {
      if (b.bounds && b.bounds.min.y < minY) minY = b.bounds.min.y;
    });
    return minY;
  }

  function getItemDimensions(item) {
    let bw = item.w;
    let bh = item.h;
    if (item.imgCanvas) {
      const ratio = item.imgCanvas.width / item.imgCanvas.height;
      const baseArea = bw * bh;
      bh = Math.round(Math.sqrt(baseArea / ratio));
      bw = Math.round(bh * ratio);
    }
    return { bw, bh };
  }

  function prepareNextTurnOrHandoff(needHandoffBtn) {
    if (phase === 'ended') return;
    stableCount = droppedCount;
    updateHeaderBadges();

    if (!isBattle && stableCount === 6) {
      AssetManager.playSE('plus');
    }

    const info = getCurrentTurnInfo(droppedCount);
    lastActorTeam = info.team;
    currentItem = drawNextItem();
    ghostX = W / 2;
    ghostDir = Math.random() < 0.5 ? 1 : -1;
    const angles = [0, 0, Math.PI / 4, -Math.PI / 4, Math.PI / 2];
    ghostAngle = angles[Math.floor(Math.random() * angles.length)];

    const highestY = getHighestPlacedY();
    ghostY = Math.min(220, highestY - 110);
    centerMsg.classList.add('hidden');

    if (needHandoffBtn) {
      // ★チーム跨ぎ時は渡して「準備OK」を押すまでタイマーを進めない！
      phase = 'handoff';
      turnBanner.textContent = `🔄 次は ${info.label}！`;
      handoffMsg.textContent = `📱 【${info.label}】にスマホを渡してね！（次：${currentItem.name}）`;
      handoffBar.classList.remove('hidden');
      handoffBtn.onclick = () => {
        if (phase !== 'handoff') return;
        AssetManager.playSE('button');
        handoffBar.classList.add('hidden');
        beginAiming(info);
      };
    } else {
      beginAiming(info);
    }
  }

  function beginAiming(info) {
    phase = 'aiming';
    turnStartMs = Date.now();
    updateHeaderBadges();
    turnBanner.textContent = `👤 ${info.label} の番！（${currentItem.name}）`;
    AssetManager.speak(`${isBattle ? info.team.name + '、' : ''}${info.member.name}さんの番！`);
  }

  function dropCurrentBlock() {
    if (phase !== 'aiming') return;
    AssetManager.playSE('jump');
    finishNowBtn.classList.add('hidden');

    const { bw, bh } = getItemDimensions(currentItem);
    const opt = {
      friction: 0.98,
      frictionStatic: 1.0,
      frictionAir: 0.038,
      restitution: 0.0,
      density: 0.0022
    };

    let body = null;
    let drawOffX = -bw / 2;
    let drawOffY = -bh / 2;

    if (currentItem.imgCanvas && currentItem.imgCanvas._hullNorm && currentItem.imgCanvas._hullNorm.length >= 3) {
      try {
        const pts = currentItem.imgCanvas._hullNorm.map(p => ({ x: p.x * bw, y: p.y * bh }));
        let pMinX = Infinity, pMinY = Infinity;
        pts.forEach(p => { if (p.x < pMinX) pMinX = p.x; if (p.y < pMinY) pMinY = p.y; });

        const tempBody = Bodies.fromVertices(0, 0, [pts], opt);
        if (tempBody && tempBody.bounds) {
          drawOffX = tempBody.bounds.min.x - (pMinX + bw / 2);
          drawOffY = tempBody.bounds.min.y - (pMinY + bh / 2);
          Body.setPosition(tempBody, { x: ghostX, y: ghostY });
          body = tempBody;
        }
      } catch (e) {
        body = null;
      }
    }

    if (!body) {
      if (currentItem.shape === 'poly') {
        body = Bodies.polygon(ghostX, ghostY, 6, Math.max(bw, bh) * 0.48, opt);
        Body.scale(body, 1.0, bh / bw);
      } else if (currentItem.shape === 'trap') {
        body = Bodies.trapezoid(ghostX, ghostY, bw, bh, 0.42, opt);
      } else {
        body = Bodies.rectangle(ghostX, ghostY, bw, bh, opt);
      }
    }

    Body.setAngle(body, ghostAngle);
    body._itemInfo = currentItem;
    body._bw = bw;
    body._bh = bh;
    body._drawOffX = drawOffX;
    body._drawOffY = drawOffY;

    World.add(engine.world, body);
    placedBlocks.push(body);
    droppedCount++;

    if (!isBattle && droppedCount >= MAX_GOAL) {
      phase = 'interval';
      centerMsg.textContent = `👑 MAX ${MAX_GOAL}個目！！着地を確認中…`;
      centerMsg.classList.remove('hidden');
      setTimeout(() => {
        if (phase === 'interval') {
          stableCount = droppedCount;
          updateHeaderBadges();
          startKeepCountdown();
        }
      }, 1500);
    } else {
      phase = 'interval';
      const nextInfo = getCurrentTurnInfo(droppedCount);
      centerMsg.textContent = isBattle ? `セーフ！着地確認中…` : `ナイス！次は ${nextInfo.label}！`;
      centerMsg.classList.remove('hidden');
      setTimeout(() => {
        if (phase === 'interval') prepareNextTurnOrHandoff(isBattle);
      }, 1550);
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (phase === 'aiming') dropCurrentBlock();
  });

  function finishGame(success, msg) {
    if (phase === 'ended') return;
    phase = 'ended';
    cancelAnimationFrame(rafId);
    finishNowBtn.classList.add('hidden');
    handoffBar.classList.add('hidden');

    if (isBattle) {
      AssetManager.playSE('minus');
      centerMsg.textContent = `💥 ${lastActorTeam.name} が崩した！！`;
      centerMsg.style.color = '#f87171';
      centerMsg.classList.remove('hidden');
      setTimeout(() => {
        onComplete({ loserTeam: lastActorTeam });
      }, 1600);
      return;
    }

    AssetManager.playSE(success ? 'fanfare' : 'minus');
    const rewardAmt = success ? calcReward(stableCount) : 0;

    centerMsg.textContent = success ? `🎉 クリア！+${rewardAmt.toLocaleString()}円！！` : '💥 落下！0円…';
    centerMsg.style.color = success ? '#34d399' : '#f87171';
    centerMsg.classList.remove('hidden');

    setTimeout(() => {
      onComplete({
        success,
        reward: rewardAmt,
        score: success ? stableCount * 10 : 0,
        message: msg
      });
    }, 1500);
  }

  function loop() {
    const now = Date.now();
    Engine.update(engine, 1000 / 60);

    if (hardMode && !isBattle && (phase === 'aiming' || phase === 'interval' || phase === 'keeping')) {
      if (now - lastWindChange > 3400) {
        lastWindChange = now;
        const r = Math.random();
        windForce = r < 0.35 ? -0.00018 : r < 0.7 ? 0.00018 : 0;
        windBadge.textContent = windForce < 0 ? '🍃 強風: ⬅️左' : windForce > 0 ? '🍃 強風: ➡️右' : '🍃 風: なし';
      }
      if (windForce !== 0) {
        placedBlocks.forEach(b => Body.applyForce(b, b.position, { x: windForce, y: 0 }));
      }
    }

    for (const b of placedBlocks) {
      if (b.position.y > H + 30) {
        finishGame(false, 'アイテムがピノから落ちてしまった！');
        return;
      }
    }

    const highestY = getHighestPlacedY();
    const targetCamY = Math.max(0, 200 - highestY);
    cameraY += (targetCamY - cameraY) * 0.08;

    if (phase === 'aiming') {
      const speed = 2.1 + droppedCount * 0.11;
      ghostX += ghostDir * speed;
      if (ghostX > W / 2 + 190) { ghostX = W / 2 + 190; ghostDir = -1; }
      if (ghostX < W / 2 - 190) { ghostX = W / 2 - 190; ghostDir = 1; }

      const remainSec = Math.max(0, 10 - (now - turnStartMs) / 1000);
      timerEl.textContent = `${remainSec.toFixed(1)}秒`;
      if (remainSec <= 0) dropCurrentBlock();
    } else if (phase === 'keeping') {
      const remainKeep = Math.max(0, (keepEndMs - now) / 1000);
      timerEl.textContent = `あと ${remainKeep.toFixed(1)}秒`;
      centerMsg.textContent = `⏳ 落ちるな！あと ${Math.ceil(remainKeep)} 秒！`;
      if (remainKeep <= 0) {
        const prize = calcReward(stableCount);
        finishGame(true, `${stableCount}個のアイテムをピノの上に見事キープして ${prize.toLocaleString()}円 獲得しました！`);
        return;
      }
    } else if (phase === 'handoff') {
      timerEl.textContent = '待機中';
    } else {
      timerEl.textContent = '交代中…';
    }

    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.translate(0, cameraY);

    if (baseDogImg) {
      ctx.drawImage(baseDogImg, baseDrawRect.x, baseDrawRect.y, baseDrawRect.w, baseDrawRect.h);
    } else {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(W / 2 - 190, BASE_TOP_Y, 380, 62, 20);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(W / 2 - 155, BASE_TOP_Y - 14, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#78350f';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🐕 白いワンちゃん(ピノ)', W / 2 + 15, BASE_TOP_Y + 38);
      ctx.restore();
    }

    if (phase === 'aiming' && currentItem) {
      const { bw, bh } = getItemDimensions(currentItem);
      ctx.save();
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.32)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(ghostX, ghostY);
      ctx.lineTo(ghostX, H - 30);
      ctx.stroke();
      ctx.restore();

      drawItemAt(ghostX, ghostY, ghostAngle, currentItem, bw, bh, -bw / 2, -bh / 2, 0.9);
    }

    placedBlocks.forEach(b => {
      drawItemAt(b.position.x, b.position.y, b.angle, b._itemInfo, b._bw, b._bh, b._drawOffX, b._drawOffY, 1.0);
    });

    ctx.restore();
    rafId = requestAnimationFrame(loop);
  }

  function drawItemAt(x, y, angle, item, bw, bh, offX, offY, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(angle);

    if (item.imgCanvas) {
      ctx.drawImage(item.imgCanvas, offX, offY, bw, bh);
    } else {
      ctx.fillStyle = item.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 12);
      ctx.fill();
      ctx.stroke();

            ctx.fillStyle = item.color === '#fffbeb' ? '#0f172a' : '#ffffff';
      ctx.font = `bold ${Math.min(bw, bh) * 0.45}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.emoji, 0, -6);
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(item.name, 0, bh * 0.28);
    }
    ctx.restore();
  }

  const onStackKeyDown = (e) => {
    if (phase === 'ended') { window.removeEventListener('keydown', onStackKeyDown); return; }
    if (e.code === 'Space') {
      e.preventDefault();
      if (phase === 'handoff') handoffBtn.click();
      else if (phase === 'aiming') dropCurrentBlock();
    } else if (e.code === 'KeyR' || e.code === 'ArrowUp') {
      e.preventDefault();
      if (phase === 'aiming') { AssetManager.playSE('button'); ghostAngle += Math.PI / 4; }
    }
  };
  window.addEventListener('keydown', onStackKeyDown);
};
