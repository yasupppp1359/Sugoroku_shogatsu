/**
 * mg_hint_ai.js (チーム戦・個人戦 共通『3ヒント・AI連想当てクイズ』)
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.hint_ai = function(container, context, onComplete) {
  const isTeam = !!context.team;
  const hardMode = !!context.hardMode;
  const members = isTeam
    ? (context.team.members || [{ name: '1人目' }, { name: '2人目' }, { name: '3人目' }])
    : [context.player || { name: 'プレイヤー' }];

  const reward1st = isTeam ? (hardMode ? 100000 : 80000) : 10000;
  const rewardTop3 = isTeam ? (hardMode ? 50000 : 40000) : 5000;

  const TOPICS = [
    'お寿司', 'ラーメン', 'カレーライス', 'たこ焼き', 'りんご', 'バナナ', 'スイカ',
    'ケーキ', 'アイスクリーム', 'おにぎり', '納豆', 'みかん', '鏡餅', 'おせち料理',
    '犬', 'ネコ', 'パンダ', 'ライオン', 'ゾウ', 'キリン', 'ペンギン', 'イルカ',
    'カブトムシ', 'ウサギ', 'カエル', '恐竜', '新幹線', '飛行機', '自転車', 'パトカー',
    '救急車', '消防車', 'ロケット', 'スマートフォン', 'テレビ', '冷蔵庫', '掃除機',
    'メガネ', '傘', '時計', '富士山', '温泉', '花火', '雪だるま', 'サンタクロース',
    'サッカー', '野球', 'ピアノ', 'ギター', '忍者'
  ];

  window._mgDecks = window._mgDecks || {};
  const lastHint = localStorage.getItem('last_topic_hint_ai') || '';
  if (!window._mgDecks.hint_ai || window._mgDecks.hint_ai.length === 0) {
    window._mgDecks.hint_ai = [...TOPICS].sort(() => Math.random() - 0.5);
    if (window._mgDecks.hint_ai[window._mgDecks.hint_ai.length - 1] === lastHint) {
      window._mgDecks.hint_ai.unshift(window._mgDecks.hint_ai.pop());
    }
  }
  const topic = window._mgDecks.hint_ai.pop();
  try { localStorage.setItem('last_topic_hint_ai', topic); } catch (e) {}
  const hayatoBig = (typeof AssetManager !== 'undefined' && AssetManager.getCharHTML)
    ? AssetManager.getCharHTML('hayato', '🤖', 76) : '🤖';

  let hintIdx = 0;
  const recordings = [];
  let activeRec = null;
  let timerId = null;
  let stopping = false;

  const getSpeakerName = (i) => isTeam ? members[i % members.length].name : members[0].name;

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;color:#fff;border:4px solid #38bdf8;border-radius:18px;padding:10px 14px;width:100%;max-width:920px;max-height:96%;display:flex;flex-direction:column;justify-content:space-between;gap:8px;overflow-y:auto;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
        <span style="font-size:clamp(15px,2.2vw,24px);font-weight:900;color:#fde047;">🔮 3ヒント・AI連想当てクイズ！</span>
        <span id="ht-timer" style="background:#0284c7;color:#fff;padding:4px 14px;border-radius:12px;font-weight:900;font-size:17px;">待機中</span>
      </div>

      <div style="background:#fffbeb;color:#0f172a;border:3px solid #f59e0b;border-radius:14px;padding:10px 12px;text-align:center;">
        <div style="font-size:12px;font-weight:bold;color:#dc2626;">⚠️ お題の名前そのものは絶対言わずにヒントを3つ出そう！</div>
        <div style="font-size:clamp(22px,3.8vw,36px);font-weight:900;color:#1e3a8a;margin:2px 0;">🎯 お題：「${topic}」</div>

        <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin:6px 0;">
          ${[0, 1, 2].map(i => `
            <div id="ht-slot-${i}" style="padding:5px 12px;border-radius:10px;border:2px solid #cbd5e1;background:#fff;font-weight:900;font-size:13px;">
              ヒント${i + 1}（${getSpeakerName(i)}）
            </div>
          `).join('')}
        </div>

        <div style="display:flex;align-items:center;gap:8px;max-width:380px;margin:4px auto;">
          <span style="font-size:12px;font-weight:900;color:#475569;">🎤声:</span>
          <div style="flex:1;height:11px;background:#e2e8f0;border-radius:8px;overflow:hidden;">
            <div id="ht-mic-meter" style="width:0%;height:100%;background:linear-gradient(90deg,#10b981,#38bdf8,#f59e0b);transition:width 0.04s;"></div>
          </div>
        </div>
        <div style="margin-top:6px;padding:8px 14px;background:#1e293b;color:#fff;border-radius:14px;display:flex;align-items:center;justify-content:center;gap:12px;min-height:80px;">
          <span style="flex-shrink:0;">${hayatoBig}</span>
          <div id="ht-ai-msg" style="text-align:left;font-size:clamp(12px,1.6vw,16px);font-weight:bold;color:#fde047;">
            AIハヤト「俺にお題を見せるなよ！3つのヒントだけで1位に当ててみせるぜ！（1位:${reward1st.toLocaleString()}円 / 2〜3位:${rewardTop3.toLocaleString()}円）」
          </div>
        </div>
      </div>

      <div id="ht-controls" style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
        <button id="ht-rec-btn" class="btn-primary btn-big">🎙️ ヒント1（${getSpeakerName(0)}）録音！(4秒)</button>
        <button id="ht-stop-btn" class="btn-secondary btn-big hidden" style="border-color:#dc2626;color:#dc2626;">🗣️ 言った！（次へ）</button>
      </div>
    </div>
  `;

  const timerEl = document.getElementById('ht-timer');
  const meterEl = document.getElementById('ht-mic-meter');
  const aiMsg = document.getElementById('ht-ai-msg');
  const recBtn = document.getElementById('ht-rec-btn');
  const stopBtn = document.getElementById('ht-stop-btn');
  const controlsEl = document.getElementById('ht-controls');

  recBtn.onclick = async () => {
    AssetManager.playSE('button');
    if (typeof AIHelper === 'undefined' || !AIHelper.hasApiKey()) {
      showManualFallback('AIキー未設定のため手動判定モードです：');
      return;
    }
    try {
      recBtn.classList.add('hidden');
      aiMsg.textContent = '🎤 マイク準備中…';
      await AIHelper.prepareMic();
      activeRec = await AIHelper.startMicRecording({
        onLevel: (pct) => { if (meterEl) meterEl.style.width = `${pct}%`; }
      });
      stopping = false;
      stopBtn.classList.remove('hidden');
      document.getElementById(`ht-slot-${hintIdx}`).style.borderColor = '#dc2626';
      aiMsg.textContent = `🔴 ヒント${hintIdx + 1} 録音中！「${topic}」とは言わずに特徴を叫べ！`;
      AssetManager.playSE('step');
      const startMs = Date.now();
      timerId = setInterval(() => {
        const rem = Math.max(0, 4200 - (Date.now() - startMs));
        timerEl.textContent = `ヒント${hintIdx + 1}: ${(rem / 1000).toFixed(1)}秒`;
        if (rem <= 0) finishOneHint();
      }, 50);
    } catch (e) {
      showManualFallback(`マイク不可（${e.message}）：手動で判定してください`);
    }
  };

  stopBtn.onclick = () => { AssetManager.playSE('button'); finishOneHint(); };

  async function finishOneHint() {
    if (stopping) return;
    stopping = true;
    clearInterval(timerId);
    stopBtn.classList.add('hidden');
    if (meterEl) meterEl.style.width = '0%';

    try {
      const audioObj = await activeRec.stop();
      recordings.push(audioObj);
    } catch (e) {
      recordings.push({ base64: '', mimeType: 'audio/webm' });
    }

    const slot = document.getElementById(`ht-slot-${hintIdx}`);
    slot.style.borderColor = '#10b981';
    slot.style.background = '#d1fae5';
    hintIdx++;

    if (hintIdx >= 3) {
      judgeHintsWithAI();
    } else {
      timerEl.textContent = `${hintIdx}/3完了`;
      recBtn.textContent = `🎙️ ヒント${hintIdx + 1}（${getSpeakerName(hintIdx)}）録音！(4秒)`;
      recBtn.classList.remove('hidden');
      aiMsg.textContent = isTeam
        ? `次は ${getSpeakerName(hintIdx)} にスマホを渡して！ヒント${hintIdx + 1}を録音しよう！`
        : `ナイス！続いてヒント${hintIdx + 1}を録音しよう！`;
    }
  }
  async function judgeHintsWithAI() {
    timerEl.textContent = 'AI推理中…';
    aiMsg.textContent = '🤖 AIハヤトが3つのヒントを聴いてお題を推理中…';
    AssetManager.playSE('fanfare');

        try {
      const parts = [{
        text: `お正月番組の毒舌MC「AIハヤト」（基本は辛口ブラックジョーク、たまに照れデレ）です。正解は秘密だ。3つの音声ヒントを純粋に聴き、何の言葉か日本語で可能性が高い順に1〜3位をガチ推理せよ。またヒント内で話者が言った言葉を要約せよ。
JSONのみ：{"hints":["ヒント1","ヒント2","ヒント3"],"candidates":["1位","2位","3位"],"comment":"辛口一言(25文字以内)"}`
      }];
      recordings.forEach(a => parts.push({ inlineData: { mimeType: a.mimeType, data: a.base64 } }));

      const res = await AIHelper.callGemini(parts, true, { timeoutMs: 9000 });
      const cands = Array.isArray(res.candidates) ? res.candidates : ['？', '？', '？'];
      const hintsSpoken = Array.isArray(res.hints) ? res.hints.join(' ') : '';

      // 禁句（お題そのものを言ったか）＆1〜3位一致の爆速判定
      const checkPrompt = `正解「${topic}」。ヒント発言「${hintsSpoken}」に正解そのものが含まれていれば foul:true。AI推理1位「${cands[0]||''}」2位「${cands[1]||''}」3位「${cands[2]||''}」の中に正解と同義・表記ゆれがあればその順位(1〜3、なければ0)を rank に入れよ。JSONのみ：{"foul":false,"rank":1}`;
      const chk = await AIHelper.callGemini([{ text: checkPrompt }], true, { timeoutMs: 5000 });
      const rank = chk.foul ? 0 : (typeof chk.rank === 'number' ? chk.rank : 0);
      res.foul = !!chk.foul;

      const reward = rank === 1 ? reward1st : (rank === 2 || rank === 3) ? rewardTop3 : 0;
      const success = reward > 0;

      AssetManager.playSE(success ? 'plus' : 'minus');
      timerEl.textContent = res.foul ? '⚠️ 禁句アウト！' : rank > 0 ? `🎉 ${rank}位に的中！` : '💦 外れ…';
      aiMsg.innerHTML = `
        <div>🤖 <b>AIハヤトの推理：</b>① ${cands[0] || '-'} ／ ② ${cands[1] || '-'} ／ ③ ${cands[2] || '-'}</div>
        <div style="color:#fff;margin-top:2px;">💬「${res.comment || 'ふん、こんなもんか！'}」</div>
        <div style="color:${success ? '#34d399' : '#fca5a5'};margin-top:2px;">${res.foul ? 'お題を言っちゃった！0円' : success ? `${rank}位に的中！（+${reward.toLocaleString()}円）` : '3位以内に入らず…（0円）'}</div>
      `;
      controlsEl.innerHTML = `<button id="ht-done" class="btn-primary btn-big">OK！進む</button>`;
      document.getElementById('ht-done').onclick = () => onComplete({
        success, reward, score: rank === 1 ? 100 : rank > 0 ? 60 : 0,
        message: `お題「${topic}」→ AI推理「①${cands[0]} ②${cands[1]} ③${cands[2]}」で${res.foul ? '禁句アウト' : rank > 0 ? rank + '位的中' : '外れ'}！`
      });
    } catch (e) {
      showManualFallback(`通信エラー（${e.message}）：手動で判定してください`);
    }
  }

  function showManualFallback(msg) {
    aiMsg.textContent = msg;
    timerEl.textContent = '手動判定';
    controlsEl.innerHTML = `
      <button id="ht-m1" class="btn-primary" style="background:linear-gradient(135deg,#10b981,#059669);">🥇 1位相当 (+${reward1st.toLocaleString()}円)</button>
      <button id="ht-m2" class="btn-primary" style="background:linear-gradient(135deg,#3b82f6,#1d4ed8);">🥈 2〜3位相当 (+${rewardTop3.toLocaleString()}円)</button>
      <button id="ht-m0" class="btn-secondary" style="border-color:#ef4444;color:#dc2626;">💦 失敗 (0円)</button>
    `;
    document.getElementById('ht-m1').onclick = () => onComplete({ success: true, reward: reward1st, score: 100, message: `お題「${topic}」1位クリア！` });
    document.getElementById('ht-m2').onclick = () => onComplete({ success: true, reward: rewardTop3, score: 60, message: `お題「${topic}」クリア！` });
    document.getElementById('ht-m0').onclick = () => onComplete({ success: false, reward: 0, score: 0, message: `お題「${topic}」失敗…` });
  }
};
