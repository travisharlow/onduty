/* Chief's tour: one house fire from alert to report, then the daily work. Loaded last by index.html and command.html.
   Each page exposes window.ODT.go(screen, options). The step lives in the address (#tour-3), so the tour carries across both pages. */
window.ODTour = (() => {
  const DEMO = 'Demo: simulated', NOW = 'Working now', LATER = 'Demo now, live link still to build';
  const STEPS = [
    ['index', 'call', 'A call comes in', 'The type, address and units are on one screen. A member answers with one tap: station, scene or unavailable.', LATER, { call: true }],
    ['index', 'respmap', 'You see who is coming', 'Names, qualifications and arrival times. Location is shared only if the member agrees on that call. It stops at the station, when you clear them or when the call closes, and is never saved.', DEMO, { call: true }],
    ['command', 'sizeup', 'One button builds the size-up', 'Building facts and the hydrant are already filled in. Tap what you see and the radio report is written for you.', DEMO],
    ['command', 'board', 'Run the fire on one board', 'Tap a unit, then a group. PAR clocks, low air and mutual aid companies are on the same screen.', DEMO],
    ['command', 'mayday', 'MAYDAY is one tap', 'It opens the LUNAR checklist and starts a time-stamped log. The radio MAYDAY always comes first.', DEMO],
    ['command', 'tank', 'Rural water, worked out live', 'Needed fire flow against what your tenders are really delivering, including mutual aid.', DEMO],
    ['command', 'aar', 'The report is already drafted', 'Times, assignments and benchmarks come from the board, so nobody rebuilds the call from memory.', DEMO],
    ['index', 'exposure', 'Exposures follow the firefighter', 'Each member keeps their own exposure record and takes it with them if they change departments.', DEMO, { call: false }],
    ['index', 'avail', 'Find coverage gaps early', 'See the hours with no driver, medic or officer available, then ask for help in one tap.', DEMO, { call: false }],
    ['index', 'pts', 'Volunteer points, kept for you', 'Tracks the 50 points a year Nebraska asks for, and shows who is short while there is still time.', DEMO, { call: false }],
    ['index', 'truth', 'What is real today', 'What works now, what this demo simulates, and what still has to be built and proven.', NOW, { call: false }]
  ];
  let at = -1, card = null;
  const file = p => p === 'index' ? 'index.html' : 'command.html';
  const setHash = h => { try { history.replaceState(null, '', h || location.pathname + location.search) } catch (_) { location.hash = h } };
  function end() {
    at = -1; card?.remove(); card = null; document.body.classList.remove('touring'); setHash('');
  }
  function show(n) {
    const s = STEPS[n]; if (!s) return end();
    if (s[0] !== ODT.page) { location.href = file(s[0]) + '#tour-' + (n + 1); return }
    at = n; setHash('#tour-' + (n + 1)); document.body.classList.add('touring');
    ODT.go(s[1], s[5] || {});
    if (!card) {
      card = document.createElement('section'); card.className = 'odt'; card.setAttribute('aria-label', "Chief's tour");
      card.addEventListener('click', e => {
        const b = e.target.closest('[data-t]'); if (!b) return;
        b.dataset.t === 'x' ? end() : show(at + (+b.dataset.t));
      });
      document.body.append(card);
    }
    const last = n === STEPS.length - 1;
    card.innerHTML = `<div class="odt-p"><i style="width:${(n + 1) / STEPS.length * 100}%"></i></div>
      <div class="odt-h"><span>${n + 1} of ${STEPS.length}</span><span class="odt-s ${s[4] === NOW ? 'now' : ''}">${s[4] === NOW ? 'Status page' : s[4]}</span><button data-t="x" aria-label="End the tour">End tour</button></div>
      <div role="status"><h2>${s[2]}</h2><p>${s[3]}</p></div>
      <div class="odt-b"><button data-t="-1" ${n ? '' : 'disabled'}>Back</button><button class="go" data-t="${last ? 'x' : 1}">${last ? 'Look around' : 'Next'}</button></div>`;
  }
  addEventListener('keydown', e => {
    if (at < 0 || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === 'ArrowRight' && at < STEPS.length - 1) show(at + 1); else if (e.key === 'ArrowLeft' && at) show(at - 1); else if (e.key === 'Escape') end();
  });
  const boot = () => { const m = /^#tour-(\d+)$/.exec(location.hash); if (m) show(Math.min(STEPS.length, Math.max(1, +m[1])) - 1) };
  addEventListener('hashchange', boot);
  setTimeout(boot, 60);
  return { start: () => show(0), end };
})();
