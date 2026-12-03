// 전투: 보상 — 별 · 경험치 · 금화 · 첫 승리(술·장 끝 영웅·★5 고르기) · 장비 드랍 · 전투력
"use strict";
Object.assign(SMF_B, (() => {
  const R = SMF_R, ST = SMF_S, { E, T, I } = window.SMF;
  function settle(b) {
    const S = ST.S, { info, ids, res } = b, win = res.winner === "A" || !!b.quick; // 빠른 승리 = 전투 없이 ★★★
    const out = { win, stars: 0, exp: 0, gold: 0, wine: 0, levelUps: [], heroes: [], items: [] };
    const A = res.units.filter((u) => u.side === "A"), dead = A.filter((u) => u.dead).length;
    if (win) out.stars = b.quick || dead === 0 ? 3 : dead * 2 >= A.length ? 1 : 2;
    if (info.tut) { if (win) { S.tut = 1; } ST.save(); return out; }
    if (S.tut < 2 && info.ch === 1 && info.st === 1 && !info.hard) S.story.fought11 = 1; // 튜토리얼: 1-1을 한 번 싸웠음(져도 다음 단계로)
    const avgLv = ids.reduce((t, id) => t + S.heroes[id].lv, 0) / ids.length;
    const mul = R.battleMul(avgLv, info.ch, info.hard);
    const exp = Math.round((20 + 10 * info.lv) * mul * (win ? 1 : 0.5) * (info.hard ? 1.5 : 1));
    out.exp = exp;
    out.party = ids.map((id) => ({ id, lv0: S.heroes[id].lv, exp0: S.heroes[id].exp })); // 결과 창 경험치 바(전 → 후)
    for (const id of ids) { if (ST.addExp(id, exp)) out.levelUps.push(id); }
    for (const p of out.party) { p.lv1 = S.heroes[p.id].lv; p.exp1 = S.heroes[p.id].exp; }
    const sx = Math.round(exp * R.sanctPct()); // 공명의 성소
    for (const id of ST.sanctList()) if (ST.addExp(id, sx) && !out.levelUps.includes(id)) out.levelUps.push(id); // 훈련생은 모두 10%: 출정한 훈련생 = 1.1배(사용자 2026-12-03)
    if (win) {
      out.gold = Math.round((20 + 5 * S.b.castle + 5 * info.ch) * mul * (info.hard ? 1.5 : 1));
      const P = ST.P(info.hard), p = (P[info.ch] = P[info.ch] || { st: 0, stars: {} });
      const first = info.st > p.st;
      if (first) {
        p.st = info.st;
        out.wine = (info.boss ? 5 * info.ch : 1) * (info.hard ? 2 : 1);
        out.gold += out.gold * 5;
        if (info.boss) {
          const rw = R.REWARD_HERO[info.ch][info.hard ? 1 : 0];
          if (rw === "★5") out.choose5 = true;
          else { const id = R.heroByName(rw); if (id) { ST.gain(id); out.heroes.push(id); } }
        }
      }
      p.stars[info.st] = Math.max(p.stars[info.st] || 0, out.stars);
      if (out.stars === 3) { const pw = SMF_B.powerOf(SMF_B.teamUnits(S.legion).A); p.best = p.best || {}; p.best[info.st] = Math.min(p.best[info.st] || Infinity, pw); }
      // 장비 드랍(5전장·10전장)
      if (info.st === 5 || info.st === 10) {
        const n = (info.hard ? R.DROP_H : R.DROP_N)[info.ch - 1];
        const id = info.st === 10 ? I.DROP10[info.ch] : I.DROP5[info.ch];
        const have = S.inv.some((x) => x.id === id && x.q === (info.hard ? 2 : 1));
        if (!(I.ONLY_ONE.has(id) && have) && Math.random() < 1 / n) { const it = ST.addItem(I.dropItem(info.ch, info.st, info.hard ? 2 : 1, {}, Math.random)); out.items.push(it); }
      }
      S.res.gold += out.gold; S.res.wine += out.wine;
    }
    ST.save(); return out;
  }
  // 전투력(빠른 승리 기준용, 임시: 체력 + 공격 + 마공 + 방어 + 마방 합)
  function power(ids) {
    const S = ST.S, A = T.makeTeam(ids, "A", { lvs: ids.map((id) => S.heroes[id].lv), grades: ids.map((id) => S.heroes[id].grade), noPlace: true }, E.makeRng(1));
    return Math.round(A.reduce((t, u) => t + u.maxHp / 5 + u.atk + u.mat + u.def + u.mdf, 0));
  }
  return { settle, power };
})());
