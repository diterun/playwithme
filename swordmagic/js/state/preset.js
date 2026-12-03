// 상태: 시험용 계정 — index2.html(?save=year1) = 약 1년 된 계정(영주성 20)
"use strict";
Object.assign(SMF_S, (() => {
  const R = SMF_R, ST = SMF_S, { E } = window.SMF;
  function year1(S) {
    const rng = E.makeRng(20261202), ST0 = ST;
    // 영지: 모두 만렙(대장간 9), 생산 칸 8개(빵 3 · 철 3 · 마나석 2) 20레벨
    S.b = { castle: 20, brew: 20, store: 20, sanct: 20, smith: 9, exch: 20 };
    S.prod = ["빵", "빵", "빵", "철", "철", "철", "마나석", "마나석"].map((t) => ({ type: t, lv: 20, held: 0 }));
    S.res = { gold: 250000, wine: 300, 빵: 20000, 철: 15000, 마나석: 12000 };
    S.shards = { 1: 1000, 2: 1000, 3: 1000, 4: 1000, 5: 1000 }; // 교환소 시험용(사용자 2026-12-03)
    S.tut = 1; S.story = { intro: 1, tut_done: 1 };
    // 영웅: 뽑기 약 3,700번(1년 = 양조장 + 첫 승리 술) → 같은 카드로 등급업
    const saveFn = ST0.save; ST0.save = () => {};
    for (let i = 0; i < 3700; i++) ST0.gain(R.pull(rng));
    for (const id of Object.keys(S.heroes)) while (ST0.gradeUp(id)) {}
    // 레벨: 강한 순 36명 30, 그다음 36명 20~28, 나머지 5~18
    const pow = (id) => R.BYID[id].star * 10 + S.heroes[id].grade * 13;
    const ids = Object.keys(S.heroes).sort((a, b) => pow(b) - pow(a));
    ids.forEach((id, i) => { S.heroes[id].lv = i < 36 ? 30 : i < 72 ? 20 + Math.floor(rng() * 9) : 5 + Math.floor(rng() * 14); S.heroes[id].exp = 0; });
    // 1~3군: 강한 순 12명씩
    S.legions.forEach((G, k) => { G.ids = k < 3 ? ids.slice(k * 12, k * 12 + 12) : []; G.pos = {}; });
    S.cur = 0;
    for (let k = 0; k < 5; k++) ST0.ensurePos(k);
    // 사냥터: 보통 1~9장 다 깸(별 3), 10장 5전장까지 · 어려움 1~5장
    const full = (st) => ({ st, stars: Object.fromEntries(Array.from({ length: st }, (_, i) => [i + 1, 3])) });
    for (let c = 1; c <= 9; c++) S.prog[c] = full(10);
    S.prog[10] = full(5);
    for (let c = 1; c <= 5; c++) S.hardProg[c] = full(10);
    // 장비: 1년 동안 주운 사냥터 장비(앞 장일수록 여러 개) + 대장간에서 산 것, 1군엔 사냥터 장비를 먼저, 2·3군은 대장간 장비
    const I = window.SMF.I; S.inv = []; S.itemN = 0;
    const drops = [];
    const nN = [3, 2, 2, 1, 1, 1, 1, 1, 1];
    for (let c = 1; c <= 9; c++) for (let k = 0; k < nN[c - 1]; k++) { if (k && I.ONLY_ONE.has(I.DROP5[c])) break; drops.push(ST0.addItem(I.dropItem(c, 5, 1, {}, rng))); }
    for (let c = 1; c <= 9; c++) drops.push(ST0.addItem(I.dropItem(c, 10, 1, {}, rng)));
    for (let c = 1; c <= 3; c++) { drops.push(ST0.addItem(I.dropItem(c, 5, 2, {}, rng))); drops.push(ST0.addItem(I.dropItem(c, 10, 2, {}, rng))); }
    const magW = (id) => ["마법", "치유"].includes(R.BYID[id].cls), magA = (id) => ["마법", "원거리", "치유"].includes(R.BYID[id].cls);
    const tierFor = (lv) => [5, 4, 3, 2, 1].find((t) => lv >= R.WEAR_LV[t]);
    S.gear = {}; const used = new Set();
    S.legions.forEach((G, k) => {
      for (const id of G.ids) {
        if (S.gear[id]) continue;
        const lv = S.heroes[id].lv, t = tierFor(lv), m = (S.gear[id] = {});
        for (const slot of R.SLOTS) {
          const d = k === 0 && drops.filter((x) => x.slot === slot && !used.has(x.uid) && lv >= R.WEAR_LV[x.tier]).sort((a, b) => b.q - a.q || b.tier - a.tier)[0];
          if (d && (slot === "acc" || d.tier >= t)) { m[slot] = d.uid; used.add(d.uid); continue; }
          if (slot === "acc") continue;
          m[slot] = ST0.addItem({ slot, tier: t, q: 0, line: (slot === "weapon" ? magW(id) : magA(id)) ? "mag" : "phys" }).uid;
        }
      }
    });
    // 클리어 전투력(빠른 승리 기준): 1군 지금 전투력의 90%로 채움(시험용 — 1군이면 빠른 승리 가능)
    try { const pw = Math.round(SMF_B.powerOf(SMF_B.teamUnits(S.legions[0]).A) * 0.9); for (const P of [S.prog, S.hardProg]) for (const c in P) { P[c].best = {}; for (const st in P[c].stars) P[c].best[st] = pw; } } catch (e) { /* 전투 코드가 아직 없으면 건너뜀 */ }
    ST0.save = saveFn;
  }
  return { presets: { year1 } };
})());
