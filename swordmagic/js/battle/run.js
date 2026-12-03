// 전투: 전장 정보 · 군단 → 전투 유닛(결속·별자리·장비·컨디션·피로·행동 방식) · 출정 비용 · 전투력 · 전투 계산 · 얼굴 그림
"use strict";
window.SMF_B = (() => {
  const R = SMF_R, ST = SMF_S, { E, T, M, I } = window.SMF;
  const faceStyle = (card, face) => { const [x, y, z] = face || [50, 18, 1]; return `background-image:url('${card}');background-size:${z * 100}% auto;background-position:${x}% ${y}%`; };
  const heroFace = (id) => faceStyle(R.BASE[id].card, R.BASE[id].face);
  const monFace = (id) => { const m = R.MONCARD[id] || {}; return faceStyle(m.card || "", m.face); };

  // 전장 정보: { key, ch, st, hard, lv, foes, scale, boss, tut }
  function stageInfo(ch, st, hard) {
    if (ch === 0) return { key: "tut", ch: 1, st: 0, hard: false, lv: M.TUTORIAL.lv, foes: M.TUTORIAL.foes, scale: M.TUTORIAL.scale, boss: false, tut: true };
    const s = R.stageOf(ch, st), h = hard ? s.hard : s;
    return { key: `${hard ? "h" : "n"}${ch}-${st}`, ch, st, hard, lv: h.lv, foes: h.foes, scale: h.scale, boss: s.boss, tut: false };
  }
  const frontCh = () => Math.min(10, 1 + Object.values(ST.S.prog).filter((p) => p.st >= 10).length); // 지금 진행 중인 장
  // 행동 방식: 프리셋 → 병종별 바꿈 → 영웅별 바꿈
  const behOf = (G) => { const b = JSON.parse(JSON.stringify(T.PRESETS[G.preset] || T.PRESETS.기본)); for (const [c, o] of Object.entries(G.behCls || {})) b[c] = { ...b[c], ...o }; return b; };
  // 군단 → 전투 유닛. opt.fresh = 피로를 한 판 더 한 것으로(출정할 때)
  function teamUnits(G, opt = {}) {
    const S = ST.S, ids = G.ids, rr = E.makeRng(opt.seed || 1);
    const A = T.makeTeam(ids, "A", { lvs: ids.map((id) => S.heroes[id].lv), grades: ids.map((id) => S.heroes[id].grade), bonds: true, zodiac: G.slot ? ST.ringOf(G) : true, noPlace: true }, rr); // 명단 칸이 있으면 바로 옆 칸끼리만 이웃
    const beh = behOf(G);
    A.forEach((u, i) => {
      const id = ids[i], p = G.pos[id] || [3, 6]; u.x = p[0]; u.y = p[1];
      I.equip(u, ST.gearItems(id)); // 장비(영웅에게 붙음)
      const m = (1 + R.condOf(id, ST.dayKey())[1] / 100) * R.fatigueMul((S.fat.n[id] || 0) + (opt.fresh ? 1 : 0));
      for (const k of ["atk", "def", "mat", "mdf"]) u[k] *= m; u.maxHp *= m; u.hp = u.maxHp;
      if (G.behHero && G.behHero[id]) u.beh = { ...beh[u.cls], ...G.behHero[id] };
    });
    I.teamStart(A); // 장비의 아군 효과(대천사의 깃털)
    A.bondsOn = A.bondsOn || [];
    return { A, beh };
  }
  // 전투력(빠른 승리 기준, 임시): 체력/5 + 공격 + 마공 + 방어 + 마방, 결속·별자리·컨디션·피로 반영
  const powerOf = (A) => Math.round(A.reduce((t, u) => t + u.maxHp / 5 + u.atk + u.mat + u.def + u.mdf, 0));
  function costOf(info, G = ST.S.legion) {
    const S = ST.S, c = { 빵: 0, 철: 0, 마나석: 0 };
    if (info.tut) return c;
    for (const id of G.ids) { const x = R.heroCost(id, S.heroes[id].lv, info.ch, info.hard); for (const k in c) c[k] += x[k]; }
    for (const k in c) c[k] = Math.ceil(c[k]); return c;
  }
  const canPay = (c) => Object.entries(c).every(([k, v]) => ST.S.res[k] >= v);

  // 적 진형: 전장마다 고정(전장 이름으로 정한 시드)
  const keySeed = (k) => { let h = 2166136261; for (const c of k) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  // 몬스터 id = 몬스터#순번:B (같은 몬스터 여러 마리가 이름표가 겹치면 재생 화면이 한 마리만 움직임)
  function enemies(info) { const B = info.foes.map((fid) => M.makeMonster(M.BYID[fid], info.lv, info.scale, "B")); B.forEach((u, i) => (u.id = `${u.mon}#${i}:B`)); T.place(B, "B", E.makeRng(keySeed(info.key))); return B; }
  function run(info) {
    const S = ST.S, G = S.legion, ids = G.ids.slice();
    if (!ids.length) return null;
    ST.ensurePos();
    const cost = costOf(info); if (!canPay(cost)) return null;
    for (const k in cost) S.res[k] -= cost[k];
    const seed = (Math.random() * 1e9) >>> 0;
    const build = () => { const t = teamUnits(G, { fresh: true, seed }); return { A: t.A, B: enemies(info), beh: t.beh }; };
    const a = build();
    S.bondSeen = S.bondSeen || {}; for (const n of a.A.bondsOn) S.bondSeen[n] = 1; // 결속 도감
    const res = E.simulate({ A: a.A, B: a.B, behA: a.beh, behB: T.PRESETS.기본, record: true }, seed);
    const shown = build(); // 재생용(처음 상태)
    for (const id of ids) S.fat.n[id] = (S.fat.n[id] || 0) + 1;
    return { info, ids, res, shown: [...shown.A, ...shown.B], seed };
  }
  return { stageInfo, frontCh, behOf, teamUnits, powerOf, costOf, canPay, run, enemies, heroFace, monFace, faceStyle };
})();
