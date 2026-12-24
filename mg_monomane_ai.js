/**
 * mg_monomane_ai.js (36種お題デッキ＋音量メーター＋ハヤト大表示版)
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.monomane_ai = function(container, context, onComplete) {
  const battleTeams = context.battleTeams || [
    { id: 0, name: 'Aチーム', color: '#dc2626', members: [] },
    { id: 1, name: 'Bチーム', color: '#2563eb', members: [] },
    { id: 2, name: 'Cチーム', color: '#059669', members: [] }
  ];

  const TOPICS = [
    // 動物・生き物
    'ゾウの鳴き声', 'ニワトリの「コケコッコー」', 'セミの鳴き声（ミーンミンミン）',
    'ライオンの「ガオーッ！」', 'カラスの「カーカー」', 'ネコが甘える「ニャ〜ン」',
    '小型犬（ピノ）の「キャンキャン！」', 'ウグイスの「ホーホケキョ」', 'カエルの大合唱',
    'オオカミの遠吠え「アオーン」', 'フクロウの「ホーホー」', '蚊が耳元を飛ぶ音「プーン」',
    // 乗り物・生活音
    'パトカーのサイレン', '救急車の「ピーポーピーポー」', '踏切の音（カンカンカン…）',
    '沸騰するヤカン（ピーッ！）', '掃除機の吸い込む音', '電車のガタンゴトン＆車内アナウンス',
    '目覚まし時計の「ジリリリリ！」', '電子レンジの「チン！」まで', 'フライパンでジュ〜ッと焼く音',
    'ドアがギギギ…と開く音',
    // キャラ・セリフ・演技
    'ドラえもん風の「ぼくドラえもん」', '猪木風の「元気ですかー！」', '怪獣ゴジラの咆哮',
    '赤ちゃんが大泣きするマネ', 'お化け屋敷の「うらめしや〜」', '侍が斬られる声「うわぁっ！」',
    'おばあちゃん風の「あらまぁ〜」', 'ニュースキャスター風の緊急速報', 'サッカー実況の「ゴーーール！！」',
    '除夜の鐘（ゴーーーン…）', 'ラジオ体操のかけ声風', 'ロボット風の「ワレワレハ…」',
    '歌舞伎風の「いよぉ〜っ！ポン！」', 'サンタさんの「メリークリスマス！ホッホッホ」'
  ];

  window._mgDecks = window._mgDecks || {};
  if (!window._mgDecks.monomane || window._mgDecks.monomane.length < 3) {
    window._mgDecks.monomane = [...TOPICS].sort(() => Math.random() - 0.5);
  }
    const isRep = !!context.isRep;
  const teamTopics = [
    window._mgDecks.monomane.pop(),
    window._mgDecks.monomane.pop(),
    window._mgDecks.monomane.pop()
  ];

  const recordings = [];

  let teamIdx = 0;
  let activeRec = null;
  let timerId = null;
  let stopping = false;
  let micReady = false;
  const hayatoBig = AssetManager.getCharHTML('hayato', '🤖', 76);

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;color:#fff;border:4px solid #ec4899;border-radius:18px;padding:10px 14px;width:100%;max-width:940px;max-height:96%;display:flex;flex-direction:column;justify-content:space-between;gap:8px;overflow-y:auto;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
        <span style="font-size:clamp(15px,2.2vw,24px);font-weight:900;color:#fde047;">🎭 無茶振りモノマネ対決！</span>
        <span id="mn-timer" style="background:#db2777;color:#fff;padding:4px 14px;border-radius:12px;font-weight:900;font-size:18px;">待機中</span>
      </div>

      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
        ${battleTeams.map((t, i) => `
          <div id="mn-card-${i}" style="background:#1e293b;border:2px solid ${t.color};border-radius:10px;padding:6px;text-align:center;">
            <div style="font-weight:900;font-size:12px;color:#fde047;">${t.name}</div>
            <div style="font-weight:bold;font-size:clamp(11px,1.5vw,14px);margin-top:2px;">お題: ${teamTopics[i]}</div>
            <div id="mn-st-${i}" style="font-size:11px;color:#94a3b8;margin-top:2px;">待機中</div>
          </div>
        `).join('')}
      </div>

      <div style="background:#fffbeb;color:#0f172a;border:3px solid #f59e0b;border-radius:14px;padding:10px 12px;text-align:center;">
        <div id="mn-topic-big" style="font-size:clamp(18px,3vw,28px);font-weight:900;color:#db2777;margin-bottom:4px;">
          ${battleTeams[0].name} のお題：「${teamTopics[0]}」
        </div>

        <div style="display:flex;align-items:center;gap:8px;max-width:400px;margin:4px auto;">
          <span style="font-size:12px;font-weight:900;color:#475569;">🎤声:</span>
          <div style="flex:1;height:12px;background:#e2e8f0;border-radius:8px;overflow:hidden;">
            <div id="mn-mic-meter" style="width:0%;height:100%;background:linear-gradient(90deg,#10b981,#f59e0b,#ec4899);transition:width 0.04s;"></div>
          </div>
        </div>

        <div style="margin-top:6px;padding:8px 14px;background:#1e293b;color:#fff;border-radius:14px;display:flex;align-items:center;justify-content:center;gap:14px;min-height:84px;">
          <span style="flex-shrink:0;">${hayatoBig}</span>
                    <div id="mn-ai-msg" style="text-align:left;font-size:clamp(12px,1.6vw,16px);font-weight:bold;color:#fde047;">
            ${isRep ? 'AIハヤト「各チーム代表の一騎打ちだ！恥を捨てて5秒間全力でなりきってみろ！」' : 'AIハヤト「全チーム別のお題だ！恥を捨てて5秒間全力でなりきってみろ！」'}
          </div>

        </div>
      </div>

      <div id="mn-controls" style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
        <button id="mn-rec-btn" class="btn-primary btn-big">🎙️ ${battleTeams[0].name} モノマネ開始！(5秒)</button>
        <button id="mn-stop-btn" class="btn-secondary btn-big hidden" style="border-color:#dc2626;color:#dc2626;">⏹️ やりきった！（次へ）</button>
      </div>
    </div>
  `;

  const timerEl = document.getElementById('mn-timer');
  const topicBig = document.getElementById('mn-topic-big');
  const meterEl = document.getElementById('mn-mic-meter');
  const aiMsg = document.getElementById('mn-ai-msg');
  const recBtn = document.getElementById('mn-rec-btn');
  const stopBtn = document.getElementById('mn-stop-btn');
  const controlsEl = document.getElementById('mn-controls');

  function prepareTeam() {
    topicBig.textContent = `${battleTeams[teamIdx].name} のお題：「${teamTopics[teamIdx]}」`;
    recBtn.textContent = `🎙️ ${battleTeams[teamIdx].name} モノマネ開始！(5秒)`;
    recBtn.classList.remove('hidden');
    stopBtn.classList.add('hidden');
    timerEl.textContent = `${teamIdx + 1}/3チーム`;
    document.getElementById(`mn-st-${teamIdx}`).textContent = '挑戦中!';
  }

  recBtn.onclick = async () => {
    AssetManager.playSE('button');
    if (typeof AIHelper === 'undefined' || !AIHelper.hasApiKey()) {
      showManualFallback('AIキー未設定のため手動順位決定に切り替えます：');
      return;
    }
    try {
      recBtn.classList.add('hidden');
      if (!micReady) {
        aiMsg.textContent = '🎤 マイクを準備中…（初回のみ許可を押してください）';
        await AIHelper.prepareMic();
        micReady = true;
      }
      activeRec = await AIHelper.startMicRecording({
        onLevel: (pct) => { if (meterEl) meterEl.style.width = `${pct}%`; }
      });
      stopping = false;
      stopBtn.classList.remove('hidden');
      aiMsg.textContent = `🔴 録音中！！「${teamTopics[teamIdx]}」になりきれ！！`;
      AssetManager.playSE('step');

      const startMs = Date.now();
      timerId = setInterval(() => {
        const rem = Math.max(0, 5000 - (Date.now() - startMs));
        timerEl.textContent = `残り ${(rem / 1000).toFixed(1)}秒`;
        if (rem <= 0) finishOneTeam();
      }, 50);
    } catch (e) {
      showManualFallback(`マイク不可（${e.message}）：手動で順位を決めてください`);
    }
  };

  stopBtn.onclick = () => { AssetManager.playSE('button'); finishOneTeam(); };

  async function finishOneTeam() {
    if (stopping) return;
    stopping = true;
    clearInterval(timerId);
    stopBtn.classList.add('hidden');
    if (meterEl) meterEl.style.width = '0%';

    try {
      const audioObj = await activeRec.stop();
      recordings.push({ teamName: battleTeams[teamIdx].name, topic: teamTopics[teamIdx], audioObj });
    } catch (e) {
      recordings.push({ teamName: battleTeams[teamIdx].name, topic: teamTopics[teamIdx], audioObj: { base64: '', mimeType: 'audio/webm' } });
    }

    document.getElementById(`mn-st-${teamIdx}`).textContent = '録音完了✅';
    teamIdx++;
    if (teamIdx >= 3) {
      judgeAllMonomane();
    } else {
      aiMsg.textContent = `次は ${battleTeams[teamIdx].name} にスマホを渡してね！お題は「${teamTopics[teamIdx]}」！`;
      prepareTeam();
    }
  }

  async function judgeAllMonomane() {
    timerEl.textContent = 'AI審査中…';
    topicBig.textContent = '🤖 AIハヤトが全チームのモノマネを採点中…';
    aiMsg.textContent = '名演技を聴き比べ中…少々お待ちください！';
    AssetManager.playSE('fanfare');

    try {
      const res = await AIHelper.judgeMonomaneBattle(recordings);
      const ranked = res.order.map(i => battleTeams[i]);

      battleTeams.forEach((t, i) => {
        const rIdx = res.order.indexOf(i) + 1;
        document.getElementById(`mn-st-${i}`).textContent = `${rIdx}位！`;
      });

      AssetManager.playSE('plus');
      timerEl.textContent = `🏆 1位 ${ranked[0].name}`;
      topicBig.textContent = `🥇1位:${ranked[0].name} ／ 🥈2位:${ranked[1].name} ／ 🥉3位:${ranked[2].name}`;
      aiMsg.innerHTML = `
        <div>1:${battleTeams[0].name}→「${res.teamComments[0] || ''}」</div>
        <div>2:${battleTeams[1].name}→「${res.teamComments[1] || ''}」</div>
        <div>3:${battleTeams[2].name}→「${res.teamComments[2] || ''}」</div>
        <div style="color:#fff;margin-top:4px;">💬 総評：${res.overall}</div>
      `;

      controlsEl.innerHTML = `<button id="mn-done-btn" class="btn-primary btn-big">OK！報酬確定</button>`;
      document.getElementById('mn-done-btn').onclick = () => {
        onComplete({ ranking: ranked, comment: res.overall });
      };
    } catch (e) {
      showManualFallback(`AI通信エラー（${e.message}）：手動で1位と2位を選択してください`);
    }
  }

  function showManualFallback(msg) {
    aiMsg.textContent = msg;
    timerEl.textContent = '手動判定';
    let p1 = null;
    function renderPick() {
      controlsEl.innerHTML = '';
      topicBig.textContent = p1 === null ? '🥇 1位(+10万円)のチームをタップ！' : `🥇1位:${battleTeams[p1].name} → 🥈2位(+5万円)をタップ！`;
      battleTeams.forEach((t, i) => {
        if (i === p1) return;
        const b = document.createElement('button');
        b.className = 'btn-secondary';
        b.textContent = t.name;
        b.onclick = () => {
          if (p1 === null) { p1 = i; renderPick(); }
          else {
            const p3 = [0, 1, 2].find(x => x !== p1 && x !== i);
            onComplete({ ranking: [battleTeams[p1], battleTeams[i], battleTeams[p3]] });
          }
        };
        controlsEl.appendChild(b);
      });
    }
    renderPick();
  }
};
