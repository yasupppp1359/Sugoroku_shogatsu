/**
 * ai_helper.js (爆速1秒即答・ツンデレハヤト・完全安定版)
 * チーム戦・個人戦 共通（お絵描き / しりとり / モノマネ / シャウト 対応）
 */
const AIHelper = (() => {
  // チーム戦用・個人戦用のどちらのキー保存名でも自動で読み込める安心設計！
      const STORAGE_KEYS = ['sugoroku_gemini_api_key', 'sugoroku_solo_gemini_api_key'];
      const AI_MODELS = ['gemini-flash-latest', 'gemini-3-flash-preview'];



  const HAYATO_PERSONA = `あなたは正月特番の毒舌MC「AIハヤト」。性格は【基本は辛口＆キレのあるブラックジョーク（愛嬌があり会場が笑う毒舌）、本当に上手い・面白い時だけ10回に1回くらい照れながらデレる】。毎回違う言い回しでテンポ良く返すこと。`;

  function shrinkCanvasBase64(canvas, maxW = 360) {
    const scale = Math.min(1, maxW / canvas.width);
    const tmp = document.createElement('canvas');
    tmp.width = Math.round(canvas.width * scale);
    tmp.height = Math.round(canvas.height * scale);
    const tctx = tmp.getContext('2d');
    tctx.fillStyle = '#ffffff';
    tctx.fillRect(0, 0, tmp.width, tmp.height);
    tctx.drawImage(canvas, 0, 0, tmp.width, tmp.height);
    return tmp.toDataURL('image/jpeg', 0.78).split(',')[1];
  }

  let cachedMicStream = null;


  function getApiKey() {
    for (const k of STORAGE_KEYS) {
      try {
        const v = (localStorage.getItem(k) || '').trim();
        if (v.length > 10) return v;
      } catch (e) {}
    }
    return '';
  }
  function setApiKey(key) {
    const clean = (key || '').trim();
    STORAGE_KEYS.forEach(k => {
      try { localStorage.setItem(k, clean); } catch (e) {}
    });
  }
  function hasApiKey() { return getApiKey().length > 10; }

  function getHayatoBadge(size = 44) {
    const icon = (typeof AssetManager !== 'undefined' && AssetManager.getCharHTML)
      ? AssetManager.getCharHTML('hayato', '🤖', size)
      : '🤖';
    return `<span style="display:inline-flex;align-items:center;gap:6px;vertical-align:middle;">${icon}<b style="color:#f59e0b;">AIハヤト</b></span>`;
  }

  async function fetchWithTimeout(url, options, timeoutMs = 15000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } catch (e) {
      if (e && e.name === 'AbortError') throw new Error(`タイムアウト(${Math.round(timeoutMs / 1000)}秒)`);
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }

  function updateLiveStatus(msg) {
    ['sr-ai-msg', 'sh-ai-msg', 'mn-ai-msg', 'draw-ai-result-box', 'dbt-bottom-msg', 'ai-key-status'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = msg;
    });
  }

  // ★エラーゼロ・爆速1秒レスポンスのGoogle公式標準通信
    // ★思考ゼロ・音声軽量化対応の爆速Gemini通信
  async function callGemini(parts, expectJson = true, options = {}) {
    const apiKey = getApiKey();
    if (!apiKey) throw new Error('APIキーが設定されていません');

    const modelList = options.models || AI_MODELS;
    const timeoutMs = options.timeoutMs || 15000;
    const onProgress = options.onProgress || updateLiveStatus;

    let lastErr = null;
                for (const model of modelList) {
      try {
        if (onProgress) onProgress(`🤖 AIハヤトが判定中…`);
        const host = ['generativelanguage', 'googleapis', 'com'].join('.');
        const url = 'https://' + host + '/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(apiKey);


                                        const genConfig = {
          temperature: 0.55,
          maxOutputTokens: 320,

          ...(expectJson ? { responseMimeType: 'application/json' } : {}),
          thinkingConfig: { thinkingBudget: 0 }
        };



        const body = {
          contents: [{ parts }],
          generationConfig: genConfig
        };


        const res = await fetchWithTimeout(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        }, timeoutMs);

        if (!res.ok) {
          const errTxt = await res.text();
          lastErr = new Error(`${model} HTTP ${res.status}: ${errTxt.slice(0, 80)}`);
          continue;
        }

        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (!text) throw new Error('空の応答');
        if (options.onSuccessModel) options.onSuccessModel(model);
        if (!expectJson) return text;
        const cleaned = text.replace(/```json\s*/gi, '').replace(/```/g, '').trim();
        return JSON.parse(cleaned);
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error('通信失敗');
  }

  // ========== マイク ==========
    let meterCtx = null;

  async function prepareMic() {
    if (cachedMicStream && cachedMicStream.active) {
      const tracks = cachedMicStream.getAudioTracks();
      if (tracks.length > 0 && tracks[0].readyState === 'live') return cachedMicStream;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('マイク非対応ブラウザです');
    }
    cachedMicStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });
    return cachedMicStream;
  }

  function releaseMic() {
    if (cachedMicStream) {
      try { cachedMicStream.getTracks().forEach(tr => tr.stop()); } catch (e) {}
      cachedMicStream = null;
    }
  }

  async function startMicRecording(options = {}) {
    const stream = await prepareMic();
    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
    let chosenType = '';
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported) {
      chosenType = candidates.find(t => MediaRecorder.isTypeSupported(t)) || '';
    }
    const recOpts = { audioBitsPerSecond: 16000 };
    if (chosenType) recOpts.mimeType = chosenType;
    let recorder;
    try { recorder = new MediaRecorder(stream, recOpts); }
    catch (e) { recorder = chosenType ? new MediaRecorder(stream, { mimeType: chosenType }) : new MediaRecorder(stream); }
    let meterRaf = null, srcNode = null, analyser = null;
    if (typeof options.onLevel === 'function') {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          if (!meterCtx) meterCtx = new AC();
          if (meterCtx.state === 'suspended') meterCtx.resume();
          analyser = meterCtx.createAnalyser();
          analyser.fftSize = 256;
          srcNode = meterCtx.createMediaStreamSource(stream);
          srcNode.connect(analyser);
          const buf = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            if (!analyser) return;
            analyser.getByteFrequencyData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i++) sum += buf[i];
            options.onLevel(Math.min(100, Math.round(((sum / buf.length) / 65) * 100)));
            meterRaf = requestAnimationFrame(tick);
          };
          meterRaf = requestAnimationFrame(tick);
        }
      } catch (e) {}
    }
    const stopMeter = () => {
      if (meterRaf) { cancelAnimationFrame(meterRaf); meterRaf = null; }
      if (srcNode) { try { srcNode.disconnect(); } catch (e) {} srcNode = null; }
      analyser = null;
      if (typeof options.onLevel === 'function') options.onLevel(0);
    };
            const chunks = [];
    recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
    recorder.start(100);
    return {
      stop: () => new Promise((resolve) => {
        stopMeter();
        recorder.onstop = () => {
          const rawMime = recorder.mimeType || chosenType || 'audio/webm';
          const blob = new Blob(chunks, { type: rawMime });
          const reader = new FileReader();
          reader.onloadend = () => resolve({ base64: (reader.result || '').split(',')[1] || '', mimeType: rawMime.split(';')[0] });
          reader.readAsDataURL(blob);
        };
        if (recorder.state !== 'inactive') recorder.stop();
        else resolve({ base64: '', mimeType: 'audio/webm' });
      }),
      cancel: () => { stopMeter(); try { if (recorder.state !== 'inactive') recorder.stop(); } catch (e) {} }
    };
  }


        // ========== 1. お絵描き（単体・完全ブラインドガチ予想＋爆速照合） ==========
  async function judgeSoloDrawing(canvas, topicWord) {
    const b64 = shrinkCanvasBase64(canvas, 360);
    const guessPrompt = `${HAYATO_PERSONA}
お題は秘密だ。この絵だけを見て純粋に何を描いたか日本語で可能性が高い順に1〜3位をガチ予想せよ。
コメントは辛口ブラックジョーク中心（上手い時だけデレる・28文字以内）。
JSONのみ：{"candidates":["1位","2位","3位"],"comment":"一言"}`;

    const guessRes = await callGemini([
      { text: guessPrompt },
      { inlineData: { mimeType: 'image/jpeg', data: b64 } }
    ], true, { timeoutMs: 7000 });
    const cands = Array.isArray(guessRes.candidates) ? guessRes.candidates.slice(0, 3) : ['謎の物体', '落書き', '未確認生物'];

    const cleanTopic = topicWord.replace(/（.*?）|\(.*?\)/g, '').trim();
    const hitIdx = cleanTopic ? cands.findIndex(c => c && (c.includes(cleanTopic) || cleanTopic.includes(c))) : -1;
    if (hitIdx >= 0) {
      return { candidates: cands, comment: guessRes.comment || 'まあ悪くないな。', rank: hitIdx + 1 };
    }

    const matchPrompt = `正解「${topicWord}」と、AI予想1位「${cands[0] || ''}」2位「${cands[1] || ''}」3位「${cands[2] || ''}」を比較し、同じ意味・表記ゆれ・修飾語違い（「潰れた鏡餅」等）があればその順位（1〜3）、なければ0を数字1文字だけで返せ。`;
    const matchTxt = await callGemini([{ text: matchPrompt }], false, { timeoutMs: 4000 });
    const m = (matchTxt || '').match(/[1-3]/);
    const rank = m ? parseInt(m[0], 10) : 0;

    return {
      candidates: cands,
      comment: guessRes.comment || '画伯すぎて保険かけたくなるレベルだな。',
      rank
    };
  }



  // ========== 2. チーム対抗お絵描き（上手い順判定） ==========
  async function judgeTeamDrawings(canvases, teamNames, topicWord) {
    const parts = [{
      text: `${HAYATO_PERSONA}
お題「${topicWord}」の3枚の絵を比較し、お題への伝わりやすさ・特徴の捉え方で厳正に1位・2位・3位（0始まり番号）を決めよ。
講評はキレのある辛口ブラックジョーク（1位が神レベルなら少しデレ・35文字以内）。
JSONのみ：{"order":[1位番号,2位番号,3位番号],"comment":"辛口講評"}`
    }];
    canvases.forEach(c => parts.push({ inlineData: { mimeType: 'image/jpeg', data: shrinkCanvasBase64(c, 340) } }));
    const res = await callGemini(parts, true, { timeoutMs: 8000, think: 256 });
        let order = Array.isArray(res.order) ? res.order.map(Number) :[0, 1, 2];
    if (order.length !== 3 || new Set(order).size !== 3) order =[0, 1, 2];

    return { order, comment: res.comment || '消去法で1位を決める俺の身にもなれよ。' };
  }

  // ========== 3. 個人戦用・3〜5人お絵描き対決 ==========
  async function judgeMultiDrawings(canvases, playerNames, topicWord) {
    const n = canvases.length;
    const parts = [{
      text: `${HAYATO_PERSONA}
お題「${topicWord}」で${n}人の絵を比較し、上手い順（0始まり番号・長さ${n}）と辛口ブラックジョーク講評（35文字以内）を返せ。
JSONのみ：{"order":[1位番号,2位番号,...],"comment":"講評"}`
    }];
    canvases.forEach(c => parts.push({ inlineData: { mimeType: 'image/jpeg', data: shrinkCanvasBase64(c, 320) } }));
    const res = await callGemini(parts, true, { timeoutMs: 8000, think: 256 });
    let order = Array.isArray(res.order) ? res.order.map(Number) : playerNames.map((_, i) => i);
    if (order.length !== n || new Set(order).size !== n) order = playerNames.map((_, i) => i);
    return { order, comment: res.comment || 'べ、別に1位が上手いなんて認めてないからな！' };
  }


    // ========== 4. AI連想シャウト ==========
  async function judgeShoutRelay(audioObjs, memberNames, topic) {
    const parts = [{
      text: `${HAYATO_PERSONA}
お題は「${topic}」。${memberNames.length}人の音声を聞き取り、お題に合致＆全員被りなしなら pass:true。
コメントは辛口ブラックジョーク中心（たまにデレ・30文字以内）。
JSONのみ：{"words":["1人目","2人目",...],"pass":true,"comment":"辛口一言"}`
    }];
    audioObjs.forEach(a => parts.push({ inlineData: { mimeType: a.mimeType, data: a.base64 } }));
    const res = await callGemini(parts, true, { timeoutMs: 9000, think: 128 });
    return {
      words: Array.isArray(res.words) ? res.words : memberNames.map(() => '？'),
      pass: !!res.pass,
      comment: res.comment || 'お年玉の気迫だけは一人前だな、おい。'
    };
  }


          // ========== 5. 爆速AIしりとり（16kbps軽量音声即答版） ==========
  async function judgeShiritoriTurn(audioObj, requiredHeadChar, usedWords) {
    const prompt = `しりとり対決中のツンデレ「AIハヤト」として即答。
・頭文字：「${requiredHeadChar}」（濁点・半濁点・小文字は柔軟OK）
・既出NG：[${usedWords.join('、')}]
音声から「${requiredHeadChar}」から始まる実在する日本語の名詞を好意的に聞き取る。無音・別頭文字・既出重複・「ん」終わりだけ ok:false。
合格なら aiWord（ひらがな名詞・『ん』終わりNG・既出以外）と nextChar（ひらがな1文字）、ツンデレ一言（15文字以内）を返す。
JSONのみ：{"heard":"単語","ok":true,"reason":"一言","aiWord":"ひらがな単語","nextChar":"1文字"}`;

        const res = await callGemini([
      { text: prompt },
      { inlineData: { mimeType: audioObj.mimeType, data: audioObj.base64 } }
    ], true, { timeoutMs: 5000 });


    let aiWord = (res.aiWord || 'みかんあめ').trim();
    let nextChar = (res.nextChar || 'め').trim();
    if (aiWord.endsWith('ん') || aiWord.endsWith('ン') || nextChar === 'ん' || nextChar === 'ン') {
      aiWord = 'りんごあめ';
      nextChar = 'め';
    }
    return { heard: res.heard || '（聞き取れず）', ok: !!res.ok, reason: res.reason || 'やるじゃん！', aiWord, nextChar };
  }


    // ========== 6. 1人モノマネ（個人戦用・100点満点採点） ==========
  async function judgeMonomaneSolo(audioObj, topic) {
    const prompt = `${HAYATO_PERSONA}
プレイヤーが「${topic}」の声マネを演じた。なりきり度・勢いで0〜100点（普通60〜70点、全力80点以上）を採点し、辛口ブラックジョーク寸評（30文字以内）を返せ。
JSONのみ：{"score":75,"comment":"辛口寸評"}`;

    const res = await callGemini([
      { text: prompt },
      { inlineData: { mimeType: audioObj.mimeType, data: audioObj.base64 } }
    ], true, { timeoutMs: 9000, think: 128 });

    const sc = typeof res.score === 'number' ? Math.max(0, Math.min(100, Math.round(res.score))) : 60;
    return { score: sc, comment: res.comment || '正月から親戚の前でよくその度胸あるな…。' };
  }

  // ========== 7. チーム対抗モノマネバトル ==========
  async function judgeMonomaneBattle(items) {
    const parts = [{
      text: `${HAYATO_PERSONA}
3組が別お題で声マネに挑戦！
0番：${items[0].teamName}（「${items[0].topic}」）
1番：${items[1].teamName}（「${items[1].topic}」）
2番：${items[2].teamName}（「${items[2].topic}」）
なりきり度・勢い・面白さで1位・2位・3位（0始まり）を決め、辛口ブラックジョーク総評（35文字以内）を書け！
JSONのみ：{"order":[1位番号,2位番号,3位番号],"teamComments":["0番へ","1番へ","2番へ"],"overall":"総評"}`
    }];
    items.forEach(it => parts.push({ inlineData: { mimeType: it.audioObj.mimeType, data: it.audioObj.base64 } }));
    const res = await callGemini(parts, true, { timeoutMs: 10000, think: 128 });

    let order = Array.isArray(res.order) ? res.order.map(Number) : [0, 1, 2];
    if (order.length !== 3 || new Set(order).size !== 3) order = [0, 1, 2];
    return {
      order,
      teamComments: Array.isArray(res.teamComments) ? res.teamComments : ['ふん、まあまあだな！', '勢いだけは認める！', '笑わせんじゃねーよｗ'],
      overall: res.overall || 'チッ…全員全力すぎて普通に笑っちゃったじゃん。'
    };
  }

  // ========== 接続テスト ==========
  async function testConnection() {
    let usedM = '';
    const res = await callGemini(
      [{ text: '「接続OK」とだけ短く返答してください。' }],
      false,
      {
        models: AI_MODELS,
        timeoutMs: 6000,
        onSuccessModel: (m) => { usedM = m; }
      }
    );
    const stEl = document.getElementById('ai-key-status');
    if (stEl) {
      setTimeout(() => {
        stEl.style.color = '#059669';
        stEl.textContent = `✅ 接続成功！AIハヤトがスタンバイ完了！`;
      }, 30);
    }
    return res;
  }

  return {
    getApiKey, setApiKey, hasApiKey, getHayatoBadge,
    prepareMic, releaseMic, startMicRecording,
    judgeSoloDrawing, judgeTeamDrawings, judgeMultiDrawings,
    judgeShoutRelay, judgeShiritoriTurn, judgeMonomaneSolo, judgeMonomaneBattle,
    testConnection, callGemini
  };
})();
