/**
 * qblab.js — compact Training Hub: QB Lab drills, Playbook Library cards.
 * Drawer UI never covers the live play field; it sits as a side sheet.
 */
(function (root) {
  const D = root.QBData;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const CONCEPTS = [
    { id: 'Smash', read: 'Hi-lo on the corner. Squat corner = throw the corner route in the hole. Off corner = hitch underneath.' },
    { id: 'Stick', read: 'Read the apex / flat defender. Widen to the flat → stick. Sit on the stick → throw the flat.' },
    { id: 'Mesh', read: 'Man: hit the crosser running away from his trail. Zone: take the sit in the window.' },
    { id: 'Four Verticals', read: 'One-high: the post safety can only carry one seam. Throw the seam away from his leverage.' },
    { id: 'Flood (Sail)', read: 'Three levels. Clear the corner with the go, occupy the flat, throw the sail in the void.' },
    { id: 'Dagger', read: 'Seam holds the safety; dig sits behind the hook. If the robber jumps the dig, throw the seam.' },
  ];

  const DRILLS = [
    { id: 'shell', title: 'Shell recognition', prompt: 'Two safeties split wide at 12–13 yards. One-high or two-high?', choices: ['One-high (closed)', 'Two-high (open)'], answer: 1, why: 'Two deep safeties splitting the hashes is a two-high / open shell.' },
    { id: 'manzone', title: 'Man vs zone tell', prompt: 'Corners are pressed with inside leverage and their eyes are on the receiver. Man or zone?', choices: ['Man', 'Zone'], answer: 0, why: 'Press with inside shade and eyes on the man is man coverage. Zone corners squat or bail with eyes on the QB.' },
    { id: 'conflict', title: 'Conflict defender', prompt: 'Stick vs Cover 3: who is the conflict defender?', choices: ['Apex / flat defender', 'Post safety', 'Nose tackle'], answer: 0, why: 'The apex defender is stretched by the stick and the flat. His first move tells you the throw.' },
    { id: 'motion', title: 'Motion tell', prompt: 'You send the slot in motion and a defender runs with him across the formation. What did you learn?', choices: ['Man — he traveled', 'Zone — they bumped'], answer: 0, why: 'Travel with motion is man. A bump-and-pass with no travel is zone.' },
    { id: 'rotate', title: 'Post-snap rotation', prompt: 'The defense showed two-high, then on the first two steps one safety spun to the post. What should you confirm?', choices: ['The post-snap shell', 'The coin toss'], answer: 0, why: 'Disguise is common. Confirm the shell after the snap before you lock the progression.' },
  ];

  function coverageCards() {
    return Object.entries(D.COVERAGES).map(([k, c]) => {
      const v = (D.VARIANTS || []).find((x) => x.id === c.variant) || {};
      return { id: k, name: c.name, tell: v.tell || '', post: v.post || '', shell: c.shell };
    });
  }

  function conceptCards() {
    const names = [...new Set((D.PLAYS || []).filter((p) => p.type !== 'run').map((p) => p.name))];
    return names.map((n) => {
      const hit = CONCEPTS.find((c) => c.id === n) || { id: n, read: 'Work the progression: free-access alert, then 1 → 2 → 3 → checkdown. Throw the open man.' };
      const sample = (D.PLAYS || []).find((p) => p.name === n);
      return { name: n, read: hit.read, progression: sample && sample.progression, conflict: sample && sample.conflict };
    });
  }

  function miniDiagram(kind) {
    const two = kind !== 'one';
    return `<svg class="piq-mini" viewBox="0 0 160 90" aria-hidden="true">
      <rect width="160" height="90" fill="#14532d"/>
      <line x1="0" x2="160" y1="70" y2="70" stroke="#fff8"/>
      <circle cx="28" cy="62" r="4" fill="#60a5fa"/><circle cx="132" cy="62" r="4" fill="#60a5fa"/>
      <circle cx="80" cy="74" r="4" fill="#93c5fd"/>
      ${two ? '<circle cx="52" cy="28" r="4.5" fill="#f87171"/><circle cx="108" cy="28" r="4.5" fill="#f87171"/>' : '<circle cx="80" cy="24" r="4.5" fill="#f87171"/>'}
      <circle cx="18" cy="48" r="4" fill="#fca5a5"/><circle cx="142" cy="48" r="4" fill="#fca5a5"/>
    </svg>`;
  }

  function renderLab(tab) {
    tab = tab || 'lab';
    if (tab === 'book') {
      const cov = coverageCards().map((c) => `<article class="piq-card"><h4>${esc(c.name)}</h4>${miniDiagram(c.shell === 'C3' || c.shell === 'C1' || c.shell === 'C0' ? 'one' : 'two')}<p><b>Tell:</b> ${esc(c.tell)}</p><p><b>After snap:</b> ${esc(c.post)}</p></article>`).join('');
      const con = conceptCards().map((c) => `<article class="piq-card"><h4>${esc(c.name)}</h4>${miniDiagram('two')}<p>${esc(c.read)}</p><p class="piq-small">Read order: ${(c.progression || []).join(' → ') || '—'}</p></article>`).join('');
      return `<div class="piq-lab"><div class="piq-lbl">Offensive concepts</div><div class="piq-grid">${con}</div><div class="piq-lbl">Coverages</div><div class="piq-grid">${cov}</div></div>`;
    }
    const drills = DRILLS.map((d, i) => `<article class="piq-card" data-drill="${d.id}"><h4>${esc(d.title)}</h4><p>${esc(d.prompt)}</p><div class="piq-choices">${d.choices.map((ch, k) => `<button class="piq-chip" data-d="${i}" data-k="${k}">${esc(ch)}</button>`).join('')}</div><p class="piq-why" hidden></p></article>`).join('');
    const notes = CONCEPTS.map((c) => `<article class="piq-card"><h4>${esc(c.id)}</h4><p>${esc(c.read)}</p></article>`).join('');
    return `<div class="piq-lab"><div class="piq-lbl">Quick-check drills</div>${drills}<div class="piq-lbl">Concept keys</div><div class="piq-grid">${notes}</div></div>`;
  }

  function bindLab(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll('[data-d]').forEach((b) => {
      b.onclick = () => {
        const d = DRILLS[+b.dataset.d], ok = +b.dataset.k === d.answer;
        const card = b.closest('.piq-card'), why = card.querySelector('.piq-why');
        why.hidden = false; why.textContent = (ok ? 'Correct. ' : 'Not quite. ') + d.why;
        why.className = 'piq-why ' + (ok ? 'ok' : 'bad');
      };
    });
  }

  const api = { DRILLS, CONCEPTS, renderLab, bindLab, coverageCards, conceptCards };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QBLab = api;
})(typeof window !== 'undefined' ? window : globalThis);
