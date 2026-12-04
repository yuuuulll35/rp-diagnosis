(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LAST = 'egglog-last2';
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(LAST) || 'null'); } catch { return null; } },
    set(v) { try { localStorage.setItem(LAST, JSON.stringify(v)); } catch {} }
  };
  const ansStore = {
    get() {
      try {
        const a = JSON.parse(localStorage.getItem('egglog-answers') || 'null');
        return Array.isArray(a) && a.length === QUESTIONS.length && a.every((k, i) => Number.isInteger(k) && k >= 0 && k < QUESTIONS[i].options.length) ? a : null;
      } catch { return null; }
    },
    set(a) { try { localStorage.setItem('egglog-answers', JSON.stringify(a)); } catch {} }
  };

  const DEX = 'egglog-dex2';
  const dexStore = {
    get() { try { return JSON.parse(localStorage.getItem(DEX) || '{}') || {}; } catch { return {}; } },
    add(code) {
      const d = this.get(), before = Object.keys(TYPES).every(k => d[k]);
      d[code] = (d[code] || 0) + 1;
      try { localStorage.setItem(DEX, JSON.stringify(d)); } catch {}
      const after = Object.keys(TYPES).every(k => d[k]);
      return { code, n: d[code], fresh: d[code] === 1, pine: d[code] === 3, complete: after && !before };
    }
  };
  const PINE = '<svg class="pine-ic" viewBox="0 0 9 11" aria-hidden="true" shape-rendering="crispEdges"><path fill="#7fbf9a" d="M4 0h1v1h1v2H5v1h2v2H6v1h2v2H1V7h1V6H1V4h2V3H2V1h2z"/><path fill="#a8775c" d="M4 9h1v2H4z"/></svg>';

  const state = { qi: 0, answers: [], self: null, card: null };

  function show(id) {
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    window.scrollTo(0, 0);
  }
  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.innerHTML = msg.split(/(?<=[.!?])\s+/).map(esc).join('<br>'); t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2000);
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch {}
      ta.remove(); return ok;
    }
  }

  const codeOf = (s) => (s[0] > 50 ? 'M' : 'O') + (s[1] >= 50 ? 'B' : 'D') + (s[2] >= 50 ? 'X' : 'L');
  const logWeight = (c) => (c && c.direct != null) ? clamp(.2 + c.direct / 100 * .5, .2, .7) : .65;
  const blend = (self, rec, c) => { if (!rec) return self.slice(); const w = logWeight(c); return self.map((s, i) => Math.round(s * (1 - w) + rec[i] * w)); };

  function selfScores() {
    const sum = [0, 0, 0], max = [0, 0, 0];
    QUESTIONS.forEach((q, i) => {
      const o = q.options[state.answers[i]];
      for (let k = 0; k < 3; k++) {
        sum[k] += o.d[k];
        max[k] += Math.max(...q.options.map(x => Math.abs(x.d[k])));
      }
    });
    return sum.map((v, k) => max[k] ? clamp(Math.round(50 + 50 * v / (max[k] * .55)), 3, 97) : 50);
  }
  function selfHabits() {
    const h = {};
    QUESTIONS.forEach((q, i) => { const o = q.options[state.answers[i]]; if (o && o.h) h[o.h.k] = o.h.v; });
    return h;
  }

  const looksLikePrompt = (t) => /\[OOC\s*\d\/2/.test(t) && /잠시 역할극 중단/.test(t);
  const unq = (s) => String(s || '').replace(/^[\s"'“”「『]+|[\s"'“”」』]+$/g, '').trim();

  const KEYS = [
    ['nick', /^별명$/], ['role', /^캐릭터\s*성$/], ['def', /^한\s*줄\s*정의$/], ['line', /^한\s*줄\s*평$/],
    ['a0', /^공략\s*범위$/], ['a1', /^(PC\s*)?(톤|말투)$/i], ['a2', /^노리는\s*(그림|것)$/], ['form', /^입력\s*형식$/],
    ['direct', /^직접\s*입력(\s*비율)?$/], ['len', /^입력\s*길이$/], ['steer', /^연출\s*개입$/],
    ['kw', /^키워드$/], ['npc', /^(유도|NPC\s*(반응|유도|조종)(법)?)$/i], ['reveal', /^본색(\s*모먼트)?$/],
    ['charm', /^매력$/], ['odd', /^기묘한\s*구석$/],
    ['habit', /^반복\s*\d?$/], ['scene', /^(장면|근거)\s*\d?$/]
  ];

  const cut = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
  function parseCard(raw) {
    const r = { role: '', roleWhy: '', nick: '', def: '', line: '', axes: [null, null, null], why: ['', '', ''], direct: null, form: null, len: null, steer: null, habitWhy: {},
      kw: [], habits: [], npc: '', reveal: '', charm: '', odd: '', scenes: [] };
    const lines = String(raw).split(/\r?\n/).map(l => l.trim()).filter(l => l && !/^```/.test(l));
    for (const rawLine of lines) {
      const line = rawLine.replace(/\*\*|__|`/g, '').replace(/^#{1,6}\s*/, '').replace(/^[-•*>]\s+/, '').replace(/：/g, ':');
      const m = line.match(/^([^:]{1,14}):\s*(.*)$/);
      if (!m) continue;
      const label = m[1].replace(/[\[\]【】]/g, '').trim(), val = m[2].trim();
      const hit = KEYS.find(([, re]) => re.test(label));
      if (!hit || !val) continue;
      const k = hit[0];
      if (k === 'role') { const [a0, ...b0] = val.split(/\s*[·•|]\s*/); r.role = unq(a0); r.roleWhy = unq(b0.join(' · ')); }
      else if (k === 'form') {
        const f = /꽉/.test(val) ? 90 : /요약|지문만|정리/.test(val) ? 35 : /대사\s*(\+|와|에|·)\s*지문|지문\s*(\+|와)\s*대사/.test(val) ? 60 : /대사만/.test(val) ? 10 : null;
        if (f != null) { r.form = f; r.habitWhy.form = val.split(/\s*[·•|]\s*/).slice(1).join(' · '); }
      } else if (/^a\d$/.test(k) || ['direct', 'len', 'steer'].includes(k)) {
        const n = val.match(/\d{1,3}/); if (!n) continue;
        const why = val.slice(n.index + n[0].length).replace(/^\s*(점|%)?\s*[·•|\-—:/]?\s*/, '').replace(/^\(.*?\)\s*/, '').trim();
        if (k !== 'a0' && k !== 'a1' && k !== 'a2') { r[k] = clamp(+n[0], 0, 100); r.habitWhy[k] = why; }
        else { const i = +k[1]; r.axes[i] = clamp(+n[0], 0, 100); r.why[i] = why; }
      } else if (k === 'kw') r.kw = val.split(/[,，、#]/).map(unq).filter(Boolean).slice(0, 5);
      else if (k === 'habit') { if (r.habits.length < 3) r.habits.push(unq(val)); }
      else if (k === 'scene') {
        if (r.scenes.length < 3) { const [a, ...b] = val.split(/\s*[·•|]\s*/); r.scenes.push({ s: unq(a), m: unq(b.join(' · ')) }); }
      } else r[k] = unq(val);
    }
    const L = { nick: 24, role: 16, def: 80, line: 70, npc: 60, reveal: 60, charm: 60, odd: 60 };
    for (const k in L) r[k] = cut(r[k], L[k]);
    r.roleWhy = cut(r.roleWhy, 70);
    r.why = r.why.map(w => cut(w, 70));
    r.kw = r.kw.map(w => cut(w, 12));
    r.habits = r.habits.map(h => cut(h, 60));
    r.scenes = r.scenes.map(e => ({ s: cut(e.s, 70), m: cut(e.m, 40) }));
    return r;
  }

  function guessAxes(text) {
    return Object.values(KEYWORD_HINTS).map(h => {
      const cnt = (arr) => arr.reduce((a, w) => a + (text.split(w).length - 1), 0);
      const p = cnt(h.plus), n = cnt(h.minus);
      return Math.round(50 + 45 * (p - n) / (p + n + 2));
    });
  }

  $('#introEgg').innerHTML = Sprites.svg('egg');
  const SHAPES = {
    spark: '<path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z"/>',
    heart: '<path d="M12 21C5 15.5 1 12 1 7.5A5.5 5.5 0 0 1 12 5a5.5 5.5 0 0 1 11 2.5C23 12 19 15.5 12 21Z"/>',
    star: '<path d="M12 1.5l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.3 5.7 20.9l1.5-7.1L1.8 8.9 9 8.1Z" stroke-linejoin="round" stroke-width="2"/>'
  };
  const deco = (n, c) => `<svg viewBox="0 0 24 24" fill="${c}" stroke="${c}" stroke-width="0">${SHAPES[n]}</svg>`;
  const DECO = [['spark', '#fff', 6, 8, 26], ['heart', '#f7a8c4', 90, 7, 20], ['star', '#fff', 4, 36, 22], ['spark', '#bfe3ff', 93, 30, 24],
    ['heart', '#fff', 7, 66, 16], ['spark', '#f7a8c4', 91, 60, 20], ['star', '#fff', 10, 90, 18], ['spark', '#fff', 86, 86, 28],
    ['spark', '#bfe3ff', 22, 18, 14], ['heart', '#f7a8c4', 78, 20, 14], ['spark', '#fff', 18, 52, 12], ['star', '#f7a8c4', 80, 72, 14]];
  $('#deco').innerHTML = DECO.map(([n, c, x, y, s], i) => `<span style="left:${x}%;top:${y}%;width:${s}px;animation-delay:${-i * .37}s" class="${i > 7 ? 'wide-only' : ''}">${deco(n, c)}</span>`).join('');
  $('#startBtn').addEventListener('click', () => {
    const begin = () => { state.qi = 0; state.answers = (ansStore.get() || []).slice(); renderQ(); show('quiz'); };
    let off = false; try { off = localStorage.getItem('egglog-guide-off') === '1'; } catch {}
    if (off) return begin();
    const m = document.createElement('div');
    m.className = 'award'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    m.innerHTML = `<div class="card aw-card guide">
      <p class="aw-t">채팅방 하나를 떠올려 주세요</p>
      <p class="aw-d">같은 사람도 방마다 플레이가 달라져요.<br>그 캐릭터와 채팅하고 있다고 생각하고 답해 주세요.</p>
      <button class="btn btn-big aw-ok">떠올렸어요</button>
      <label class="no-again"><input type="checkbox"><span>다시 안 보기</span></label></div>`;
    document.body.appendChild(m);
    m.querySelector('.aw-ok').addEventListener('click', () => {
      if (m.querySelector('.no-again input').checked) { try { localStorage.setItem('egglog-guide-off', '1'); } catch {} }
      m.remove(); begin();
    });
    m.addEventListener('click', e => { if (e.target === m) m.remove(); });
    m.querySelector('.aw-ok').focus();
  });
  $('#lastBtn').addEventListener('click', () => { const l = store.get(); if (l && l.s) { renderResult(l, false); show('result'); } });
  $('#reuseBtn').addEventListener('click', () => {
    const a = ansStore.get(); if (!a) return;
    state.answers = a.slice(); state.self = selfScores(); state.habits = selfHabits(); show('ooc');
  });
  function introLinks() {
    const l = store.get(); $('#lastBtn').hidden = !(l && Array.isArray(l.s));
    $('#reuseBtn').hidden = !ansStore.get();
  }
  introLinks();

  function renderQ() {
    const i = state.qi, q = QUESTIONS[i];
    $('#qTag').textContent = `Q${i + 1} · ${q.tag}`;
    $('#qCount').textContent = `${i + 1}/${QUESTIONS.length}`;
    $('#qText').innerHTML = q.q.split(/(?<=[.?!])\s+/).map(esc).join('<br>');
        $('#progBar').style.width = ((i + 1) / QUESTIONS.length * 100) + '%';
    $('#backBtn').style.visibility = i === 0 ? 'hidden' : 'visible';
    const box = $('#options');
    box.innerHTML = q.options.map((o, k) =>
      `<button class="opt${state.answers[i] === k ? ' picked' : ''}" data-k="${k}"><em>${String.fromCharCode(65 + k)}</em><span>${esc(o.t)}</span></button>`).join('');
    box.classList.remove('in'); void box.offsetWidth; box.classList.add('in');
  }

  $('#options').addEventListener('click', (e) => {
    const b = e.target.closest('.opt'); if (!b || b.disabled) return;
    state.answers[state.qi] = +b.dataset.k;
    $$('.opt').forEach(x => { x.disabled = true; x.classList.toggle('picked', x === b); });
    setTimeout(() => {
      if (state.qi < QUESTIONS.length - 1) { state.qi++; renderQ(); }
      else { ansStore.set(state.answers); state.self = selfScores(); state.habits = selfHabits(); show('ooc'); }
    }, 260);
  });
  $('#backBtn').addEventListener('click', () => { if (state.qi > 0) { state.qi--; renderQ(); } });

  $('#prompt1').textContent = OOC_PROMPTS[0];
  $('#prompt2').textContent = OOC_PROMPTS[1];
  $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
    const n = +b.dataset.copy;
    toast(await copyText(OOC_PROMPTS[n]) ? `OOC ${n ? '②' : '①'}를 복사했어요! 채팅방에 보내세요` : '복사에 실패했어요. 직접 드래그해 주세요');
  }));
  $$('[data-toggle]').forEach(b => b.addEventListener('click', () => {
    const box = $('#' + b.dataset.toggle); box.hidden = !box.hidden;
    b.setAttribute('aria-expanded', String(!box.hidden));
    b.textContent = box.hidden ? 'OOC 내용 보기' : 'OOC 내용 접기';
  }));
  const openPaste = n => { $('#paste' + n).hidden = false; $('#in' + n).focus(); };
  $$('[data-manual]').forEach(b => b.addEventListener('click', () => openPaste(+b.dataset.manual)));
  $$('[data-clip]').forEach(b => b.addEventListener('click', async () => {
    const n = +b.dataset.clip, ta = $('#in' + n);
    try { const t = await navigator.clipboard.readText(); if (t && t.trim()) { ta.value = t; check(n); return; } } catch {}
    openPaste(n); toast('클립보드를 읽지 못했어요. 칸에 직접 붙여넣어 주세요');
  }));

  function setMsg(n, cls, text) { const m = $('#msg' + n); m.className = 'scan-status ' + cls; m.textContent = text; }
  function setDone(n, html) {
    if (html) $('#paste' + n).hidden = true;
    $('#step' + n).classList.toggle('is-done', !!html);
    const d = $('#done' + n); d.hidden = !html;
    if (html) {
      d.innerHTML = html + `<div class="done-acts"><button class="link-btn" data-redo="${n}">다시 넣기</button><button class="link-btn" data-clear="${n}">지우기</button></div>`;
      $(`[data-redo="${n}"]`, d).addEventListener('click', () => { setDone(n, ''); setMsg(n, '', ''); openPaste(n); });
      $(`[data-clear="${n}"]`, d).addEventListener('click', () => clearStep(n));
    }
    $('#hatchBtn').disabled = !state.card;
  }
  function clearStep(n) {
    $('#in' + n).value = ''; $('#paste' + n).hidden = true;
    state.card = null;
    setDone(n, ''); setMsg(n, '', '');
  }

  function check(n, force) {
    const raw = $('#in' + n).value.trim();
    if (!raw) { setMsg(n, 'bad', '붙여넣은 답이 없어요.'); return; }
    if (looksLikePrompt(raw)) { setMsg(n, 'bad', 'OOC 주문서를 그대로 붙여넣은 것 같아요. 채팅방에 보낸 뒤 받은 답을 복사해 주세요.'); return; }
    const c = parseCard(raw);
    const missing = AXES.filter((_, i) => c.axes[i] == null).map(a => a.name);
    if (missing.length === 3 && !force) {
      setMsg(2, 'bad', `${AXES.map(x => x.name).join('·')} 수치를 찾지 못했어요. OOC ②의 답을 통째로 복사했는지 확인해 주세요.`);
      const m = $('#msg2');
      const b = document.createElement('button'); b.className = 'link-btn'; b.textContent = '그래도 본문 키워드로 추정하기';
      b.addEventListener('click', () => check(2, true)); m.appendChild(document.createElement('br')); m.appendChild(b);
      return;
    }
    let mode = 'block';
    if (missing.length) {
      const g = guessAxes(raw);
      c.axes = c.axes.map((v, i) => v == null ? g[i] : v);
      mode = 'partial';
    }
    c.mode = mode;
    state.card = c;
    const lack = [];
    if (c.direct == null) lack.push('직접 입력'); if (!c.nick) lack.push('별명'); if (!c.line) lack.push('한줄평'); if (!c.scenes.length) lack.push('장면');
    setDone(2, `<p class="done-t">${esc(c.nick || '별명 없음')}</p>
      <div class="done-axes">${c.direct != null ? `<span>직접 입력 <b>${c.direct}%</b></span>` : ''}${AXES.map((a, i) => `<span>${a.name} <b>${c.axes[i]}</b></span>`).join('')}</div>`);
    if (mode === 'partial') setMsg(2, 'warn', `△ ${missing.join('·')} 수치가 없어 본문 키워드로 추정했어요.`);
    else if (lack.length) setMsg(2, 'warn', `✓ 수치 인식 완료 · ${lack.join('·')} 항목은 비어 있어 기본 문구로 채워요.`);
    else setMsg(2, 'good', '✓ 판정 카드 인식 완료! 부화 준비 끝.');
  }
  $('#ok2').addEventListener('click', () => check(2));
  $('#in2').addEventListener('paste', () => setTimeout(() => check(2), 0));

  $('#exampleBtn').addEventListener('click', () => {
    $('#in2').value = EXAMPLE_ANSWER; check(2);
    toast('예시 답을 넣었어요');
  });
  $('#hatchBtn').addEventListener('click', () => { if (state.card) hatch(); });
  $('#skipBtn').addEventListener('click', () => { state.card = null; hatch(true); });

  function buildPayload(selfOnly) {
    const p = { s: state.self, h: state.habits || null, t: Date.now() };
    const c = selfOnly ? null : state.card;
    if (c) Object.assign(p, { r: c.axes, c: { role: c.role, roleWhy: c.roleWhy, nick: c.nick, def: c.def, line: c.line, why: c.why, kw: c.kw, habits: c.habits, npc: c.npc, reveal: c.reveal, charm: c.charm, odd: c.odd, scenes: c.scenes, mode: c.mode, direct: c.direct, form: c.form, len: c.len, steer: c.steer, hw: c.habitWhy } });
    return p;
  }

  function hatch(selfOnly) {
    const p = buildPayload(selfOnly);
    const egg = $('#hatchEgg'), txt = $('#hatchText'), fl = $('#flash');
    egg.className = 'frame-sp hatch-egg shake';
    egg.innerHTML = Sprites.svg('egg');
    txt.textContent = '두근… 두근…';
    fl.classList.remove('on');
    show('hatch');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = reduce ? [150, 300, 450] : [1300, 2300, 2900];
    setTimeout(() => { egg.innerHTML = Sprites.svg('egg', { crack: true }); egg.className = 'frame-sp hatch-egg shake hard'; txt.textContent = '쩌억…!'; }, t[0]);
    setTimeout(() => fl.classList.add('on'), t[1]);
    setTimeout(() => {
      store.set(p);
      try { history.replaceState(null, '', '#r=' + encode(p)); } catch {}
      const ev = dexStore.add(codeOf(blend(p.s, p.r || null, p.c)));
      renderResult(p, false, ev);
      show('result');
      fl.classList.remove('on');
      award(ev);
    }, t[2]);
  }

  function encode(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let bin = ''; bytes.forEach(b => bin += String.fromCharCode(b));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decode(str) {
    const b = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0))));
  }

  function syncComment(p) {
    if (p >= 85) return ['거울 보고 채팅하는 사람', '자기객관화 만렙. 본인 주장 = 로그 증언.'];
    if (p >= 68) return ['대충 알고는 있음', '큰 줄기는 맞지만, 로그는 몇 가지를 더 알고 있어요.'];
    if (p >= 48) return ['본인 피셜 ≠ 로그 피셜', '본인 주장과 로그 증언 사이에 꽤 넓은 강이 흘러요.'];
    return ['도플갱어 출현', '당신이 아는 당신은… 다른 사람의 로그를 보고 있던 건 아닐까요?'];
  }
  function axisVerdict(s, r) {
    const d = r - s;
    if (Math.abs(d) < 12) return '자각 일치';
    return d > 0 ? '생각보다 더 →' : '← 생각보다 더';
  }
  function gaugeRow(ax, s, r, why) {
    const mk = (v, cls, label) => `<span class="mk ${cls}" style="left:${v}%" aria-label="${label} ${v}"></span>`;
    const fillL = r == null ? Math.min(s, 50) : Math.min(s, r), fillW = r == null ? Math.abs(s - 50) : Math.abs(s - r);
    return `<div class="gauge">
      <div class="g-head"><b>${ax.name}</b>${r == null ? `<span class="gap">${s}</span>` : `<span class="gap">본인 ${s} · 로그 ${r} <em>${axisVerdict(s, r)}</em></span>`}</div>
      <div class="g-track${r == null ? '' : ' two'}"><span class="g-fill" style="left:${fillL}%;width:${fillW}%"></span>${mk(s, 'self', '본인 주장')}${r == null ? '' : mk(r, 'rec', '로그 증언')}</div>
      <div class="g-ends"><span>${ax.left}</span><span>${ax.right}</span></div>
      ${why ? `<p class="g-why">${esc(why)}</p>` : ''}
    </div>`;
  }

  function renderResult(p, shared, ev = null) {
    const self = p.s, rec = p.r || null, c = p.c || {};
    const fin = blend(self, rec, c);
    const code = codeOf(fin), T = TYPES[code];
    const sc = codeOf(self), ST = TYPES[sc];
    const rc = rec ? codeOf(rec) : null, RT = rec ? TYPES[rc] : null;
    const sync = rec ? Math.round(100 - self.reduce((a, v, i) => a + Math.abs(v - rec[i]), 0) / 3) : null;
    const [syncTitle, syncDesc] = sync != null ? syncComment(sync) : ['', ''];

    let title;
    if (!rec) title = `자칭 <b>${esc(ST.adj)}</b>의 ${esc(T.creature)}`;
    else if (sc === rc) title = `자기객관화 완료 · <b>${esc(T.adj)}</b>`;
    else title = `자칭 <b>${esc(ST.adj)}</b>, 실은 <b>${esc(RT.adj)}</b>`;

    const fromLog = !!rec;
    const habits = c.habits && c.habits.length ? c.habits : T.habits;
    const pick = (a, b) => (a && a.trim()) ? a : b;
    const scenes = (c.scenes || []).filter(x => x && x.s);
    const kw = (c.kw || []).filter(Boolean);
    const bubbles = [...(c.role ? [c.role] : []), ...kw.slice(0, 2), ...T.bubbles].slice(0, 3);

    const got = dexStore.get();
    const gotN = Object.keys(TYPES).filter(k => got[k]).length, allDone = gotN === Object.keys(TYPES).length;
    const dex = Object.entries(TYPES).map(([k, t]) => {
      const n = got[k] || 0, now = k === code && !shared;
      const stamp = n ? `<span class="stamp${n >= 3 ? ' pine' : ''}${now && ev ? ' new' : ''}">${n >= 3 ? '소나무' : '획득'}</span>` : '';
      return `<div class="dex-cell${n ? ' got' : ''}${k === code ? ' mine' : ''}">
        ${stamp}<div class="dex-sp">${Sprites.svg(t.sprite)}</div><small>No.${t.no}${n ? ` · ${n}회` : ''}</small><b>${n ? esc(t.creature) : '???'}</b><span class="dex-n">${n ? esc(t.name) : '아직 부화 전'}</span></div>`;
    }).join('');
    const myN = shared ? 0 : (got[code] || 0);

    const d = new Date(p.t || Date.now());
    const dstr = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;

    const sh = p.h || {}, lh = rec ? { direct: c.direct, form: c.form, len: c.len, steer: c.steer } : {};
    const HABITS = [['scope', '서술 범위', ['내 PC만', 'PC 위주', '캐릭터도 가끔', '캐릭터까지']], ['pov', '시점', ['관찰자 시점', '3인칭', '섞어서', '1인칭']], ['form', '입력 형식', ['대사만', '지문 정리', '대사+지문', '꽉 채움']], ['len', '입력 길이', ['한두 줄', '서너 줄', '한 문단', '여러 문단']], ['direct', '직접 입력', ['주로 맡김', '반반', '대부분 직접', '매 턴 직접']], ['steer', '연출 개입', ['거의 없음', '가끔', '자주', '적극 조종']]];
    const word = (ws, v) => ws[Math.min(3, Math.floor(v / 25))];
    const habitRows = HABITS.filter(([k]) => sh[k] != null || lh[k] != null).map(([k, name, ws]) => `<div class="hb">
        <b class="hb-n">${name}</b>
        <div class="hb-v">${sh[k] != null ? `<span class="hb-s">${word(ws, sh[k])}</span>` : ''}${lh[k] != null ? `<span class="hb-r">로그 ${k === 'direct' ? `${lh[k]}%` : word(ws, lh[k])}</span>` : ''}</div>
      </div>`);
    const sec = (h, body, cls = '') => `<section class="panel ${cls}"><h3 class="sec-h">${h}</h3>${body}</section>`;
    const notes = [['캐릭터 조종법', pick(c.npc, T.npc)], ['본색 모먼트', pick(c.reveal, T.reveal)], ['매력', pick(c.charm, T.charm)], ['기묘한 구석', pick(c.odd, T.weird)]];

    $('#resultBody').innerHTML = `
        <div id="capture" class="card profile">
          <span class="clip" aria-hidden="true"></span>
          <div class="ribbon"><span>부화 증명서 No.${T.no}</span></div>
          <div class="hero">
            <div class="frame pf-frame"><div class="burst"></div><div class="frame-sp id-sprite">${Sprites.svg(T.sprite)}</div><p class="say">${esc(T.say)}</p></div>
            ${myN >= 3 ? `<p class="pine-badge">${PINE}소나무 칭호 · ${myN}번째 부화</p>` : ''}
            <p class="pf-kicker">${esc(T.creature)}</p>
            <h2 class="id-name">${esc(T.name)}</h2>
            <p class="id-sub">${esc(T.sub)}</p>
            <div class="pf-tags">${bubbles.map(b => `<span class="tag">${esc(b)}</span>`).join('')}</div>
          </div>
          ${rec ? sec('본인 주장 vs 로그 증언', `
            <div class="versus">
              <div class="vs-card"><div class="vs-sp">${Sprites.svg(ST.sprite)}</div><span class="vs-lab">본인 주장</span><b>${esc(ST.creature)}</b></div>
              <div class="vs-mid"><span class="sync-num">${sync}<small>%</small></span><span class="sync-l">일치율</span></div>
              <div class="vs-card"><div class="vs-sp">${Sprites.svg(RT.sprite)}</div><span class="vs-lab">로그 증언</span><b>${esc(RT.creature)}</b></div>
            </div>
            <p class="vs-title">${title}</p>
            <p class="vs-desc"><b>${syncTitle}</b>${syncDesc}</p>`) : sec('자가진단 결과', `<p class="vs-title">${title}</p>`)}
          ${c.role ? sec('캐릭터성', `
            <p class="ai-role">${esc(c.role)}</p>
            ${c.roleWhy ? `<p class="ai-def">${esc(c.roleWhy)}</p>` : ''}`, 'center') : ''}
          ${c.nick || c.line ? sec('로그가 붙여준 별명', `
            ${c.nick ? `<p class="ai-nick">“${esc(c.nick)}”</p>` : ''}
            ${c.def ? `<p class="ai-def">${esc(c.def)}</p>` : ''}
            ${c.line ? `<p class="ai-line">${esc(c.line)}</p>` : ''}`, 'center') : ''}
          ${habitRows.length ? sec('입력 패턴', `
            <div class="habits">${habitRows.join('')}</div>`) : ''}
          ${sec('플레이 성향', `
            ${rec ? '<p class="legend"><span class="lg self">본인 주장</span><span class="lg rec">로그 증언</span></p>' : ''}
            ${AXES.map((ax, i) => gaugeRow(ax, self[i], rec ? rec[i] : null, (c.why || [])[i])).join('')}
            ${rec && c.direct != null ? `<p class="habit-w">로그 증언 반영 ${Math.round(logWeight(c) * 100)}%</p>` : ''}`)}
          ${sec('행동 특성', `<ul class="gems lines">${habits.map(h => `<li>${esc(h)}</li>`).join('')}</ul>`)}
          <div class="pf-eval">
            ${sec('찰떡 캐릭터', `<span class="ev good" aria-hidden="true">♥</span><p>${esc(T.best)}</p>`, 'center')}
            ${sec('상극 캐릭터', `<span class="ev bad" aria-hidden="true">✕</span><p>${esc(T.worst)}</p>`, 'center')}
          </div>
          <p class="id-foot">EGG LOG · ${dstr}</p>
        </div>

        <div class="actions">
          <button class="btn btn-big" id="saveImg">이미지 저장</button>
          <div class="actions-sub">
            <button class="btn sub" id="copyLink">결과 링크 복사</button>
            <button class="btn sub" id="retry">처음으로</button>
          </div>
        </div>

        ${rec || shared ? '' : `<div class="card lock">
          <div class="ribbon"><span>로그 증언</span></div>
          <div class="versus">
            <div class="vs-card"><div class="vs-sp">${Sprites.svg(ST.sprite)}</div><span class="vs-lab">본인 주장</span><b>${esc(ST.creature)}</b></div>
            <div class="vs-mid"><span class="sync-num">?</span></div>
            <div class="vs-card"><div class="vs-sp">${Sprites.svg('egg')}</div><span class="vs-lab">로그 증언</span><b>???</b></div>
          </div>
          <button class="btn btn-big" id="addOoc">OOC 넣고 다시 부화</button>
        </div>`}

        <div class="card">
          <div class="ribbon"><span>${esc(T.creature)}의 관찰 일지</span></div>
          <p class="desc">${esc(T.desc)}</p>
          <ul class="notes">${notes.map(([h, t]) => `<li><b>${h}</b><p>${esc(t)}</p></li>`).join('')}</ul>
          ${scenes.length ? sec('로그 속 장면', `<ol class="scenes">${scenes.map(e => `<li><p>${esc(e.s)}</p>${e.m ? `<small>${esc(e.m)}</small>` : ''}</li>`).join('')}</ol>`) : ''}
        </div>

        ${shared ? '' : `<div class="card">
          <div class="ribbon"><span>부화 도감</span></div>
          <div class="dex-prog${allDone ? ' full' : ''}">
            <p>${allDone ? '<b>ALL COMPLETE</b>' : `획득 <b>${gotN}</b> / ${Object.keys(TYPES).length}`}</p>
            <div class="dex-bar"><i style="width:${gotN / Object.keys(TYPES).length * 100}%"></i></div>
          </div>
          <div class="dex">${dex}</div>
        </div>`}`;

    $('#sharedBanner').hidden = !shared;
    $('#retry').addEventListener('click', restart);
    $('#copyLink').addEventListener('click', async () => {
      const url = location.href.split(/[?#]/)[0].replace(/[^/]*$/, '') + 's/' + code + '/#r=' + encode({ s: p.s, h: p.h, r: p.r, c: p.c, t: p.t });
      toast(await copyText(url) ? '결과 링크를 복사했어요!' : '복사에 실패했어요');
    });
    $('#saveImg').addEventListener('click', () => saveImage({ T, self, rec, role: c.role, nick: c.nick, tags: bubbles, axes: AXES, date: dstr }));
    const add = $('#addOoc');
    if (add) add.addEventListener('click', () => { state.self = self; state.habits = p.h || null; show('ooc'); });
  }

  function award(ev) {
    if (!ev) return;
    const T = TYPES[ev.code], q = [];
    if (ev.pine) q.push(`<div class="ribbon"><span>소나무 칭호 획득</span></div>
      <div class="frame aw-frame"><div class="burst"></div><div class="frame-sp">${Sprites.svg(T.sprite)}</div></div>
      <p class="aw-t">${PINE}${esc(T.creature)} 3번째 부화</p>
      <p class="aw-d">어느 방에서 굴려도 ${esc(T.name)}</p>`);
    if (ev.complete) {
      const word = w => [...w].map(ch => `<span style="--i:${i++}">${ch}</span>`).join('');
      let i = 0;
      const gold = ['#ffd45c', '#f5b83d', '#fff1b8', '#ffe39a', '#f7a8c4'];
      const confetti = Array.from({ length: 46 }, (_, k) => `<i style="left:${(k * 37) % 100}%;--d:${(k % 9) * .23}s;--t:${2.4 + (k % 5) * .35}s;--r:${(k * 53) % 360}deg;--x:${(k % 2 ? 1 : -1) * (20 + (k * 13) % 50)}px;background:${gold[k % gold.length]};width:${6 + k % 3 * 2}px;height:${k % 3 ? 12 : 7}px"></i>`).join('');
      q.push({ cls: 'gold', fx: `<div class="confetti" aria-hidden="true">${confetti}</div>`, html: `
      <div class="aw-hero">
        <div class="rays" aria-hidden="true"></div>
        <h2 class="aw-big" aria-label="ALL COMPLETE"><span class="ln">${word('ALL')}</span><span class="ln">${word('COMPLETE')}</span></h2>
      </div>
      <p class="aw-t">8마리 전부 부화 완료</p>
      <p class="aw-d">부화 도감을 꽉 채웠어요</p>` });
    }
    const next = () => {
      let item = q.shift(); if (!item) return;
      if (typeof item === 'string') item = { cls: '', fx: '', html: item };
      const m = document.createElement('div');
      m.className = 'award ' + item.cls; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
      m.innerHTML = `${item.fx}<div class="card aw-card">${item.html}<button class="btn btn-big aw-ok">확인</button></div>`;
      document.body.appendChild(m);
      const close = () => { m.remove(); next(); };
      m.querySelector('.aw-ok').addEventListener('click', close);
      m.addEventListener('click', e => { if (e.target === m) close(); });
      m.querySelector('.aw-ok').focus();
    };
    setTimeout(next, 700);
  }

  function restart() {
    try { history.replaceState(null, '', location.pathname + location.search); } catch {}
    Object.assign(state, { qi: 0, answers: [], self: null, card: null });
    clearStep(2);
    introLinks();
    show('intro');
  }
  $('#tryBtn').addEventListener('click', restart);

  async function saveImage(o) {
    let blob;
    try {
      const cv = await ShareCard.draw(o);
      blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
    } catch {}
    if (!blob) { toast('이미지를 만들지 못했어요'); return; }
    const url = URL.createObjectURL(blob), name = `egg-log-${o.T.no}.png`;
    const file = new File([blob], name, { type: 'image/png' });
    const canShare = matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] });
    const m = document.createElement('div');
    m.className = 'award'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    m.innerHTML = `<div class="card aw-card shot">
      <img class="shot-img" src="${url}" alt="${esc(o.T.name)} 결과 이미지">
      <button class="btn btn-big aw-ok">${canShare ? '저장·공유' : '저장하기'}</button>
      <button class="link-btn shot-close">닫기</button></div>`;
    document.body.appendChild(m);
    const close = () => { m.remove(); URL.revokeObjectURL(url); };
    m.querySelector('.aw-ok').addEventListener('click', async () => {
      if (canShare) { try { await navigator.share({ files: [file], title: 'EGG LOG' }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      const l = document.createElement('a'); l.href = url; l.download = name;
      document.body.appendChild(l); l.click(); l.remove();
      toast('저장했어요');
    });
    m.querySelector('.shot-close').addEventListener('click', close);
    m.addEventListener('click', e => { if (e.target === m) close(); });
  }

  const h = location.hash.match(/^#r=([\w-]+)/);
  if (h) {
    try {
      const p = decode(h[1]);
      const last = store.get(), mine = !!(last && last.t === p.t);
      if (Array.isArray(p.s) && p.s.length === 3) { renderResult(p, !mine); show('result'); }
    } catch {}
  }
})();
