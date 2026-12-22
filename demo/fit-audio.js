/* OnDuty + Command On Scene demo: shared screen fit (phone, iPad, PC) and audio. Loaded by index.html and command.html. */

/* ===== Audio: read-aloud, sample radio traffic, dictation ===== */
window.ODA = (() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  const synth = window.speechSynthesis;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let cx = null, job = 0, keepRef = null, onStop = null, bar = null, skipVoice = null;
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  const ctx = () => {
    try { cx = cx || new AC(); if (cx.state !== 'running') cx.resume(); } catch (_) { cx = null; }
    return cx;
  };
  /* Short burst of radio static, so each transmission opens and closes like a real channel. */
  function squelch(len, vol) {
    const c = ctx(); if (!c) return;
    try {
      const n = Math.floor(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = b; f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = .8; g.gain.value = vol;
      s.connect(f); f.connect(g); g.connect(c.destination); s.start();
    } catch (_) {}
  }
  function tones() {
    const c = ctx(); if (!c) return;
    try {
      [[853, 0], [960, .55]].forEach(([hz, at]) => {
        const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
        o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .02);
        g.gain.setValueAtTime(.22, t + .45); g.gain.linearRampToValueAtTime(0, t + .5);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .52);
      });
    } catch (_) {}
  }

  const voices = () => { try { return synth.getVoices().filter(v => /^en/i.test(v.lang)); } catch (_) { return []; } };
  function pick(localOnly) {
    const score = v => {
      const n = v.name; let s = 0;
      if (/natural|neural|premium|enhanced|siri/i.test(n)) s += 50;
      if (/(Ava|Evan|Zoe|Nathan|Samantha|Aria|Guy|Jenny|Davis|Tom|Allison|Noelle|David|Zira|Mark)/.test(n)) s += 15;
      if (/en(-|_)US/i.test(v.lang)) s += 10;
      if (v.localService) s += 8;
      if (/compact|espeak|novelty|bad news|bells|whisper|zarvox|trinoids|albert|jester|organ|cellos|bubbles|boing|superstar|wobble|grandma|grandpa|rocko|shelley|flo|eddy|reed|sandy/i.test(n)) s -= 100;
      return s;
    };
    return voices().filter(v => v !== skipVoice && (!localOnly || v.localService)).sort((a, b) => score(b) - score(a))[0] || null;
  }
  try { synth.getVoices(); synth.addEventListener && synth.addEventListener('voiceschanged', () => {}); } catch (_) {}

  /* Speak one sentence. Resolves true if a voice really started, false if the device stayed silent. */
  function utter(text, rate, voice) {
    return new Promise(done => {
      if (!synth || !window.SpeechSynthesisUtterance) return done(false);
      const u = new SpeechSynthesisUtterance(text); keepRef = u;
      let started = false, over = false;
      const end = ok => { if (over) return; over = true; clearTimeout(t1); clearTimeout(t2); done(ok); };
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-US';
      u.rate = rate;
      u.onstart = () => { started = true; };
      u.onend = () => end(started);
      u.onerror = () => end(started);
      const t1 = setTimeout(() => { if (!started) { try { synth.cancel(); } catch (_) {} end(false); } }, 3000);
      const t2 = setTimeout(() => end(started), 5000 + text.length * 130);
      try { synth.resume(); synth.speak(u); } catch (_) { end(false); }
    });
  }
  /* If the first voice never starts (often an online voice behind a firewall), switch to one installed on the device. */
  async function sentence(text, rate, my) {
    const v = pick(false);
    if (await utter(text, rate, v)) return true;
    if (my !== job) return false;
    if (v && !v.localService) skipVoice = v;
    const l = pick(true);
    return l && l !== v ? utter(text, rate, l) : false;
  }

  function show(title, line) {
    if (!bar) {
      bar = document.createElement('div'); bar.className = 'oda'; bar.setAttribute('role', 'status');
      bar.innerHTML = '<span class="oda-eq"><i></i><i></i><i></i></span><div><b></b><span class="oda-line"></span></div><button type="button">Stop</button>';
      bar.querySelector('button').onclick = () => stop();
      document.body.appendChild(bar);
    }
    bar.hidden = false;
    if (title != null) bar.querySelector('b').textContent = title;
    bar.querySelector('.oda-line').textContent = line || '';
  }
  function stop(quiet) {
    job++;
    try { synth && synth.cancel(); } catch (_) {}
    if (bar) bar.hidden = true;
    const f = onStop; onStop = null;
    if (f && !quiet) f();
  }

  /* play({title, lines, radio, loop, rate, tone, onLine, onStop}). onStop runs at the end or when the user taps Stop. */
  let warm = false;
  async function play(o) {
    const busy = !!synth && (synth.speaking || synth.pending);
    stop();
    const my = job; onStop = o.onStop || null;
    ctx(); show(o.title, o.lines[0]);
    /* iPhone and iPad only allow speech that starts inside the tap, so open the voice with a silent word first. */
    if (!warm && synth && window.SpeechSynthesisUtterance) { warm = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } catch (_) {} }
    if (o.tone) { tones(); await sleep(1300); }
    else if (busy) await sleep(120); /* Chrome drops speech that is queued in the same instant as cancel() */
    let silent = false;
    do {
      for (const line of o.lines) {
        if (my !== job) return;
        show(null, silent ? line + ' (No voice on this device: showing the words only.)' : line);
        if (o.radio) { squelch(.16, .22); await sleep(190); }
        if (my !== job) return;
        for (const part of line.match(/[^.!?]+[.!?]*/g) || [line]) {
          if (my !== job) return;
          if (!silent && !(await sentence(part.trim(), o.rate || 1, my)) && my === job) {
            silent = true;
            show(null, line + ' (No voice on this device: showing the words only.)');
          }
          if (silent && my === job) await sleep(400 + part.length * 45);
        }
        if (my !== job) return;
        if (o.radio) squelch(.22, .16);
        if (o.onLine) o.onLine(line);
        await sleep(o.radio ? 1100 : 60);
      }
    } while (o.loop && my === job);
    if (my === job) stop();
  }

  const RADIO = {
    tac: ['Command from interior crew. We have water on the fire, second floor.',
      'Command copies. Water on the fire. Report conditions.',
      'Smoke is lifting, heat is dropping. Starting the primary search.',
      'Command, roof crew. Vertical vent is open.',
      'Command copies, vent is open. All crews, stand by for PAR.',
      'Interior crew, PAR of four.'],
    dispatch: ['Units responding, be advised. Second caller reports everyone is out of the house.',
      'Dispatch, chief is en route. Show me responding.',
      'Copy, chief is responding. Law enforcement is on the way for traffic control.',
      'Gas utility has been notified. Estimated arrival fifteen minutes.'],
    mutual: ['Mutual aid engine is responding with four.',
      'Copy, mutual aid engine responding. Report to Level 1 staging.',
      'Mutual aid tanker, five minutes out.']
  };
  const radio = (kind, title, onStop) => play({ title: '🔊 ' + title + ' · sample traffic', lines: RADIO[kind] || RADIO.tac, radio: true, loop: true, rate: 1.08, onStop });

  /* One-shot dictation. done(text) on success, fail(plain-words reason) if the mic cannot be used. */
  const micWhy = e => /audio-capture/.test(e) ? 'No microphone found on this device.'
    : /not-allowed|service-not-allowed/.test(e) ? 'The microphone is blocked. Click the icon beside the web address and allow Microphone.'
    : /no-speech/.test(e) ? 'Nothing heard. Tap and try again.'
    : /unsupported/.test(e) ? 'This browser has no voice typing. Use Chrome or Edge.'
    : 'Voice service could not be reached.';
  let ear = null;
  function dictate(btn, done, fail) {
    if (ear) { try { ear.stop(); } catch (_) {} return; }
    if (!SR) return fail(micWhy('unsupported'));
    stop();
    const old = btn.innerHTML; let got = '', err = '';
    try {
      ear = new SR(); ear.lang = 'en-US'; ear.interimResults = false;
      btn.textContent = '● Listening… tap to stop';
      ear.onresult = e => { got = [...e.results].map(r => r[0].transcript).join(' ').trim(); };
      ear.onerror = e => { err = e.error; };
      ear.onend = () => { ear = null; btn.innerHTML = old; got ? done(got) : fail(micWhy(err || 'no-speech')); };
      ear.start();
    } catch (_) { ear = null; btn.innerHTML = old; fail(micWhy('')); }
  }
  return { play, stop, radio, dictate, micWhy };
})();

/* ===== Screen fit: one column on a phone, two on an iPad, up to four on a PC, so a screen fits without scrolling where it can ===== */
window.ODFit = (() => {
  const seen = {}; let ro = null, cur = null, busy = false;
  const device = () => innerWidth >= 1100 && innerHeight >= 500 ? 'pc' : innerWidth >= 768 ? 'ipad' : 'phone';
  function mark() {
    const d = device();
    ['pc', 'pad', 'phone'].forEach(c => document.body.classList.remove('od-' + c));
    document.body.classList.add('od-' + (d === 'ipad' ? 'pad' : d));
    document.body.classList.toggle('ipad', d !== 'phone');
  }
  const over = sc => sc.scrollHeight - sc.clientHeight;
  function set(w, n, z) {
    w.style.columnCount = n > 1 ? n : ''; w.style.zoom = z && z !== 1 ? z : '';
    w.classList.toggle('multi', n > 1); w.dataset.n = n;
  }
  function run(sc, key) {
    if (!sc) return 1;
    let w = sc.querySelector(':scope>.fitw');
    if (!w) { w = document.createElement('div'); w.className = 'fitw'; w.append(...sc.childNodes); sc.append(w); }
    w.dataset.k = key;
    const W = sc.clientWidth - 40, max = W < 620 ? 1 : Math.min(4, Math.floor((W + 16) / 300));
    cur = { sc, w, key, max }; busy = true;
    let best = 1, low = Infinity;
    if (max > 1) {
      for (let n = Math.min(max, seen[key] || 1); n <= max; n++) {
        set(w, n); const o = over(sc);
        if (o <= 1) { best = n; low = 0; break; }
        if (o < low - 40) { best = n; low = o; }
      }
      set(w, best);
      if (low > 0 && W >= 900) for (const z of [.95, .9, .86]) { set(w, best, z); if (over(sc) <= 1) { low = 0; break; } }
      if (low > 0) set(w, best);
      /* Room to spare on a PC: make it a little bigger instead of leaving the bottom of the screen empty. */
      else if (best > 1 && !w.style.zoom && device() === 'pc') { for (const z of [1.2, 1.1, 1]) { set(w, best, z); if (over(sc) <= 1) break; } }
      seen[key] = best;
    } else set(w, 1);
    if (!ro && window.ResizeObserver) ro = new ResizeObserver(() => {
      if (busy || !cur || cur.max < 2 || !cur.w.isConnected || over(cur.sc) <= 1 || +cur.w.dataset.n >= cur.max) return;
      requestAnimationFrame(() => cur && cur.w.isConnected && run(cur.sc, cur.key));
    });
    if (ro) { ro.disconnect(); ro.observe(w); }
    requestAnimationFrame(() => { busy = false; });
    return best;
  }
  let t;
  addEventListener('resize', () => { mark(); clearTimeout(t); t = setTimeout(() => { for (const k in seen) delete seen[k]; if (cur && cur.w.isConnected) run(cur.sc, cur.key); }, 80); });
  return { run, mark, device };
})();

document.head.insertAdjacentHTML('beforeend', `<style id="odfit">
.fitw.multi{column-gap:16px}
.fitw.multi>*{max-width:100%}
.fitw.multi :is(.card,.btns,.tg,.row,.rrow,.box,.box2,.b2box,.b2stage,.b2inc,.b2cmd,.b2strip,.seg,.chk,.crew,.tier,.nrw,.asr,.alert,.turn,.gps,.incbar,.sheet,.qrow,.bchips,.tri,.mtiles,.cam,.vc,.cat,.tkc,.rgrid,.qk,.idle,.step,.tile,tr,svg,button,label,select,textarea){break-inside:avoid}
.fitw.multi .sec{break-after:avoid;break-inside:avoid}
.fitw.multi>.sec:first-child{margin-top:0}
.fitw.multi>:is(.itabs,#incbar,.banner:first-child,.sample:first-child,.itabs+.sample){column-span:all}
.fitw.multi .hgrid,.fitw.multi .hgrid>div{display:contents}
.fitw.multi .lgrid{grid-template-columns:minmax(0,1fr)}
.fitw.multi .grid{grid-template-columns:repeat(3,minmax(0,1fr))}
.fitw.multi :is(.cams,.org){grid-template-columns:repeat(2,minmax(0,1fr))}
.oda{position:fixed;z-index:97;left:50%;transform:translateX(-50%);bottom:calc(104px + env(safe-area-inset-bottom,0px));width:min(560px,calc(100vw - 24px));box-sizing:border-box;display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:14px;border:2px solid #D4AF37;background:#0B2545;color:#fff;font:14px/1.35 Inter,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.45)}
.oda[hidden]{display:none}.oda div{flex:1;min-width:0}.oda b{display:block;font-weight:700}.oda div span{display:block;color:#cfe0f5;font-size:13px}
.oda button{flex:none;min-height:44px;padding:0 16px;border:0;border-radius:10px;background:#B22234;color:#fff;font:700 14px Inter,system-ui,sans-serif;cursor:pointer}
.oda-eq{display:inline-flex;gap:3px;align-items:flex-end;height:18px;flex:none}.oda-eq i{width:4px;height:8px;background:#D4AF37;animation:odaeq .8s ease-in-out infinite}.oda-eq i:nth-child(2){animation-delay:.2s}.oda-eq i:nth-child(3){animation-delay:.4s}
@keyframes odaeq{50%{height:18px}}@media(prefers-reduced-motion:reduce){.oda-eq i{animation:none}}
body.ipad .oda{bottom:28px}
@media(min-width:768px){.fd-ov{align-items:center!important}.fd-card{border-radius:20px!important}}
</style>`);
