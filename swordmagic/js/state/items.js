// 상태: 장비 — 가방(S.inv) · 대장간에서 사기 · 군단마다 끼기/빼기(✅ 2026-12-03: 장비는 군단 묶음의 일부)
//   ✅ 2026-12-03 장비 = 영웅에게 붙음(사용자, 옛 '군단마다 따로'를 바꿈): S.gear[영웅] = { weapon: uid, armor: uid, acc: uid }.
//   장비 하나 = 영웅 한 명. 어느 군단에 있든·군단 밖이든 같은 장비. 다른 영웅이 끼던 걸 고르면 그 영웅에게서 빠짐
"use strict";
Object.assign(SMF_S, (() => {
  const R = SMF_R, ST = SMF_S;
  function fixInv() { // 옛 저장: uid 붙이기 · 군단마다 장비 → 영웅 장비(1군부터 차례로, 그다음 군단 밖, 겹치면 먼저 차지한 영웅)
    const S = ST.S; S.itemN = S.itemN || 0;
    for (const it of S.inv) if (!it.uid) it.uid = ++S.itemN;
    if (!S.gear) {
      S.gear = {}; const used = new Set();
      for (const src of [...S.legions.map((L) => L.gear || {}), S.freeGear || {}]) for (const id in src) for (const s of R.SLOTS) {
        const u = src[id][s]; if (!u || used.has(u) || (S.gear[id] && S.gear[id][s])) continue;
        (S.gear[id] = S.gear[id] || {})[s] = u; used.add(u);
      }
    }
    for (const L of S.legions) delete L.gear; delete S.freeGear;
  }
  const item = (uid) => ST.S.inv.find((x) => x.uid === uid);
  function addItem(it) { const S = ST.S; S.itemN = (S.itemN || 0) + 1; it.uid = S.itemN; S.inv.push(it); return it; }
  // 대장간: 단계는 대장간 레벨로 열림, 값은 금화
  function buy(slot, line, tier) {
    const S = ST.S;
    if (S.b.smith < R.SMITH_LV[tier] || S.res.gold < R.PRICE[tier]) return null;
    S.res.gold -= R.PRICE[tier];
    const it = addItem({ slot, tier, q: 0, line }); ST.save(); return it;
  }
  const gearMap = (id) => (ST.S.gear && ST.S.gear[id]) || {};
  const gearItems = (id) => R.SLOTS.map((s) => gearMap(id)[s]).map((u) => (u ? item(u) : null)).filter(Boolean);
  const wearer = (uid) => Object.keys(ST.S.gear || {}).find((id) => R.SLOTS.some((s) => ST.S.gear[id][s] === uid)); // 누가 끼고 있나
  const canWear = (id, it) => ST.S.heroes[id].lv >= R.WEAR_LV[it.tier];
  // 끼기(uid = null이면 빼기). 다른 영웅이 끼고 있으면 그 영웅에게서 가져옴
  function equipItem(id, slot, uid) {
    const S = ST.S; if (!S.heroes[id]) return false;
    S.gear = S.gear || {};
    if (uid) {
      const it = item(uid); if (!it || it.slot !== slot || !canWear(id, it)) return false;
      const w = wearer(uid); if (w) delete S.gear[w][slot];
    }
    const m = (S.gear[id] = S.gear[id] || {});
    if (uid) m[slot] = uid; else delete m[slot];
    ST.save(); return true;
  }
  return { fixInv, item, addItem, buy, gearItems, gearMap, wearer, canWear, equipItem };
})());
