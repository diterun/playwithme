// 상태: 영웅 — 등급업 · 경험치 · 군단 편성
"use strict";
Object.assign(SMF_S, (() => {
  const R = SMF_R, ST = SMF_S;
  function gradeUp(id) { const h = ST.S.heroes[id]; if (!h || h.grade >= 5 || h.copies < R.GRADE_COPIES(h.grade)) return false; h.copies -= R.GRADE_COPIES(h.grade); h.grade++; ST.save(); return true; }
  const canGrade = (id) => { const h = ST.S.heroes[id]; return !!h && h.grade < 5 && h.copies >= R.GRADE_COPIES(h.grade); };
  function gradeAll() { // 모두 등급업(사용자 2026-12-03): 오를 수 있는 만큼 전부. 반환 = 오른 영웅 수
    let n = 0; for (const id of Object.keys(ST.S.heroes)) { let up = false; while (canGrade(id) && gradeUp(id)) up = true; if (up) n++; } return n;
  }
  function addExp(id, x) { const h = ST.S.heroes[id]; h.exp += x; let up = 0; while (h.lv < 30 && h.exp >= R.expNeed(h.lv)) { h.exp -= R.expNeed(h.lv); h.lv++; up++; } if (h.lv >= 30) h.exp = 0; return up; }
  const LG = (li) => (li == null ? ST.S.legion : ST.S.legions[li]);
  // 명단 칸(2026-12-03 사용자: 띄엄띄엄 세우기): slot[id] = 원 위 칸 번호(0 ~ 출정 인원−1). 바로 옆 칸끼리만 별자리 이웃. ids는 칸 순서로 정렬해 둠
  function ensureSlots(li) {
    const G = LG(li), n = R.party(ST.S.b.castle), sl = (G.slot = G.slot || {}), used = new Set();
    for (const id of Object.keys(sl)) if (!G.ids.includes(id)) delete sl[id];
    for (const id of G.ids) { const v = sl[id]; if (Number.isInteger(v) && v >= 0 && v < n && !used.has(v)) used.add(v); else delete sl[id]; }
    for (const id of G.ids) if (sl[id] == null) { let k = 0; while (used.has(k)) k++; sl[id] = k; used.add(k); } // 옛 저장 = 앞에서부터 붙여서
    G.ids.sort((a, b) => sl[a] - sl[b]);
    return sl;
  }
  function ringOf(G) { // 전투용 칸 목록(저장은 안 건드림 — 칸 없는 영웅은 빈칸에 붙임)
    const n = R.party(ST.S.b.castle), sl = G.slot || {}, used = new Set(), out = G.ids.map((id) => { const v = sl[id]; if (Number.isInteger(v) && v < n && !used.has(v)) { used.add(v); return v; } return null; });
    return { slots: out.map((v) => { if (v != null) return v; let k = 0; while (used.has(k)) k++; used.add(k); return k; }), n };
  }
  function toggleLegion(id) { const S = ST.S, G = S.legion, L = G.ids, i = L.indexOf(id); if (i >= 0) { L.splice(i, 1); delete G.pos[id]; } else if (L.length < R.party(S.b.castle)) { L.push(id); } else return false; ensurePos(); ensureSlots(); ST.save(); return true; }
  function swapOrder(a, b) { const sl = ensureSlots(); if (sl[a] == null || sl[b] == null) return; [sl[a], sl[b]] = [sl[b], sl[a]]; ensureSlots(); ST.save(); } // 명단 칸 맞바꾸기(별자리 이웃)
  // 끌어다 놓기: 명단 i번 칸에 놓기 — 명단 안 영웅이면 그 칸으로 옮김(다른 영웅이 있으면 맞바꿈, 빈칸이면 그냥 옮김 = 띄엄띄엄 가능), 밖 영웅이면 빈칸에 넣거나 그 칸 영웅과 바꿔 넣음
  function placeAt(id, i) {
    const S = ST.S, G = S.legion, L = G.ids, n = R.party(S.b.castle), sl = ensureSlots();
    const other = L.find((x) => sl[x] === i);
    if (L.includes(id)) { if (other && other !== id) sl[other] = sl[id]; sl[id] = i; }
    else if (other) { L[L.indexOf(other)] = id; delete G.pos[other]; delete sl[other]; sl[id] = i; }
    else if (L.length < n) { L.push(id); sl[id] = i; } else return false;
    ensurePos(); ensureSlots(); ST.save(); return true;
  }
  // 별자리 순서 맞추기(사용자 2026-12-03): 지금 명단 그대로, 앞 칸부터 붙여 세우고 상생 합이 가장 크게(교환 탐색 여러 번)
  function zodiacSort() {
    const G = ST.S.legion, L = G.ids, k = L.length, n = R.party(ST.S.b.castle); if (k < 2) return false;
    const Z = window.SMF.T.B, ring = { slots: L.map((_, i) => i), n };
    const score = (o) => Z.zodiacBonus(o.map((id) => R.BYID[id]), ring).reduce((a, b) => a + b, 0);
    let best = L.slice(), bs = score(best);
    for (let r = 0; r < 6; r++) {
      const o = L.slice().sort(() => Math.random() - 0.5); let s = score(o);
      for (let it = 0; it < 3000; it++) { const i = (Math.random() * k) | 0, j = (Math.random() * k) | 0; if (i === j) continue; [o[i], o[j]] = [o[j], o[i]]; const t = score(o); if (t >= s) s = t; else [o[i], o[j]] = [o[j], o[i]]; }
      if (s > bs) { bs = s; best = o.slice(); }
    }
    G.slot = {}; best.forEach((id, i) => (G.slot[id] = i)); ensureSlots(); ST.save(); return true;
  }
  // 자동 배치(사용자 2026-12-03): 고른 속성 영웅 위주로 지금 군단을 새로 짬
  //   고른 속성 영웅을 먼저(모자라면 다른 영웅), 그 안에서는 결속·장비 포함 전투력이 가장 커지게 한 명씩 → 진형 자리 = 병종대로, 별자리 순서 맞춤
  function autoLegion(els) { // els = 고른 속성 목록(여러 개 가능, 영웅 속성 중 하나라도 들면 그 속성 영웅)
    els = [].concat(els);
    const S = ST.S, G = S.legion, n = R.party(S.b.castle), B = window.SMF_B, all = Object.keys(S.heroes);
    const pw = (ids) => B.powerOf(B.teamUnits({ ...G, ids, pos: {}, slot: null }).A);
    const solo = {}; for (const id of all) solo[id] = pw([id]);
    const has = (id) => R.BYID[id].el.some((e) => els.includes(e)), bySolo = (a, b) => solo[b] - solo[a];
    const pool = [...all.filter(has).sort(bySolo).slice(0, 36 + 12 * (els.length - 1)),...all.filter((id) => !has(id)).sort(bySolo).slice(0, 24)];
    // 병종 상한(전투력 식이 방어를 크게 쳐서 방어만 차는 것 막기): 12명 기준 방어 4 · 치유 2 · 나머지 각 4. 못 채우면 상한을 풀어 채움
    const CAP = { 방어: 0.3, 치유: 0.17, 공격: 0.34, 돌격: 0.34, 원거리: 0.34, 마법: 0.34 }, cap = (c) => Math.max(1, Math.round(n * CAP[c]));
    const team = [], cnt = {};
    for (let loose = 0; loose < 2 && team.length < Math.min(n, all.length); loose++) {
      while (team.length < Math.min(n, all.length)) {
        const ne = team.filter(has).length; let best = null, bs = -Infinity;
        for (const id of loose ? all : pool) {
          if (team.includes(id)) continue; const c = R.BYID[id].cls; if (!loose && (cnt[c] || 0) >= cap(c)) continue;
          const s = (ne + (has(id) ? 1 : 0)) * 1e7 + pw([...team, id]); if (s > bs) { bs = s; best = id; }
        }
        if (!best) break; team.push(best); cnt[R.BYID[best].cls] = (cnt[R.BYID[best].cls] || 0) + 1;
      }
    }
    G.ids = team; G.pos = {}; G.slot = {}; ensurePos(); ensureSlots(); zodiacSort(); ST.save(); return team.length;
  }
  function removeFrom(id) { const G = ST.S.legion, i = G.ids.indexOf(id); if (i < 0) return false; G.ids.splice(i, 1); delete G.pos[id]; if (G.slot) delete G.slot[id]; ST.save(); return true; }
  const legionsOf = (id) => ST.S.legions.map((G, i) => (G.ids.includes(id) ? i : -1)).filter((i) => i >= 0);
  function setBeh(scope, key, field, val) { const G = ST.S.legion, T = scope === "cls" ? G.behCls : G.behHero; T[key] = { ...(T[key] || {}), [field]: val }; ST.save(); }
  function clearBehHero(id) { delete ST.S.legion.behHero[id]; ST.save(); }
  // 진형(✅ 8×6 자리): pos[id] = [x, y], 우리 진영 y 6(앞줄) ~ 11(뒷줄). 처음 넣은 영웅만 병종에 맞는 줄의 빈칸에 자동으로, 그 뒤로는 그대로 유지
  const ROW_PREF = { 방어: 0, 공격: 1, 돌격: 1, 원거리: 3, 마법: 4, 치유: 5 };
  function ensurePos(li) {
    const G = LG(li), pos = (G.pos = G.pos || {}), taken = new Set(Object.values(pos).map(([x, y]) => x + "," + y));
    for (const id of G.ids) {
      if (pos[id]) continue;
      const r0 = ROW_PREF[R.BYID[id].cls];
      outer: for (let k = 0; k < 6; k++) for (const r of [r0 + k, r0 - k]) { if (r < 0 || r > 5) continue; for (const x of [3, 4, 2, 5, 1, 6, 0, 7]) { const y = 6 + r; if (!taken.has(x + "," + y)) { pos[id] = [x, y]; taken.add(x + "," + y); break outer; } } }
    }
  }
  function moveHero(id, x, y) { // 빈칸이면 옮기고, 다른 영웅이 있으면 자리를 바꿈
    if (!LG().ids.includes(id)) return;
    const pos = LG().pos, other = Object.keys(pos).find((k) => k !== id && pos[k][0] === x && pos[k][1] === y);
    if (other) pos[other] = pos[id]; pos[id] = [x, y]; ST.save();
  }
  return { ensureSlots, ringOf, canGrade, gradeAll, zodiacSort, autoLegion, gradeUp, addExp, toggleLegion, placeAt, removeFrom, swapOrder, legionsOf, setBeh, clearBehHero, ensurePos, moveHero };
})());
