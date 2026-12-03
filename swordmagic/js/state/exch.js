// 상태: 교환소(교환소.md) — 조각 S.shards{1~5} 으로 사기. 한 달 제한 = 지정권(집단마다) · 이달의 영웅 → 산 달엔 회색
"use strict";
Object.assign(SMF_S, (() => {
  const R = SMF_R, ST = SMF_S;
  const monthKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}`; };
  const sh = () => (ST.S.shards = ST.S.shards || {});
  function monthly() { const S = ST.S, m = monthKey(); if (!S.exchM || S.exchM.m !== m) S.exchM = { m, got: {} }; return S.exchM.got; }
  const bought = (k) => !!monthly()[k];
  // 지정권 집단: 소속(저주받은 자들 빼고) · 속성(빛·어둠 빼고) · 종족. 값 = 24 × (그 집단 카드 평균 가치 ÷ 모든 성급이 있는 집단)
  const BASE = [0, 0.64, 0.26, 0.086, 0.012, 0.002], TAV = [0, 0.682, 0.24, 0.07, 0.007, 0.001];
  const NO_PICK = new Set(["저주받은 자들", "빛", "어둠"]);
  const inGroup = (kind, v) => (h) => (kind === "el" ? h.el.includes(v) : h[kind] === v);
  function starProb(kind, v) { const has = [1, 2, 3, 4, 5].filter((s) => R.HEROES.some((h) => h.star === s && inGroup(kind, v)(h))), t = has.reduce((a, s) => a + BASE[s], 0); return Object.fromEntries(has.map((s) => [s, BASE[s] / t])); }
  const worth = (p) => Object.entries(p).reduce((a, [s, x]) => a + x / TAV[s], 0);
  const FULL = worth(Object.fromEntries([1, 2, 3, 4, 5].map((s) => [s, BASE[s]])));
  const pickCost = (kind, v) => Math.round(24 * worth(starProb(kind, v)) / FULL);
  function pickGroups() {
    const uniq = (f) => [...new Set(R.HEROES.flatMap(f))];
    return [["fac", uniq((h) => [h.fac])], ["el", uniq((h) => h.el)], ["race", uniq((h) => [h.race])]].map(([kind, vs]) => [kind, vs.filter((v) => v && !NO_PICK.has(v)).map((v) => ({ v, cost: pickCost(kind, v), done: bought(`pick:${kind}:${v}`) }))]);
  }
  // 이달의 영웅: 달마다 정해짐(★4 석 달에 두 번 · ★5 한 번 꼴), 값 ★3 조각 120/400(유니크 ×1.5)
  function moon() {
    const m = monthKey(); let x = 0; for (const c of m) x = (x * 31 + c.charCodeAt(0)) >>> 0;
    const rnd = () => ((x = (x * 1103515245 + 12345) >>> 0) / 4294967296);
    rnd(); const star = rnd() < 2 / 3 ? 4 : 5, pool = R.HEROES.filter((h) => h.star === star), h = pool[Math.floor(rnd() * pool.length)];
    return { id: h.id, star, cost: (star === 4 ? 120 : 400) * (h.unique ? 1.5 : 1), done: bought("moon") };
  }
  const W = (h) => (h.unique ? 0.2 : 1);
  function rollFrom(pool) { const w = pool.reduce((t, h) => t + W(h), 0); let y = ST.rng() * w; for (const h of pool) { y -= W(h); if (y <= 0) return h.id; } return pool[pool.length - 1].id; }
  const notMax = (h) => !(ST.S.heroes[h.id] && ST.S.heroes[h.id].grade >= 5);
  // 사기: 성공 = 뽑힌 카드 목록 [{id,isNew}] 또는 true, 실패 = null. cnt = 묶음(★2·★3 카드 · 경험치 책만 10)
  const MULTI = new Set(["card2", "card3", "book"]);
  // 30레벨까지 남은 경험치(경험치 책 10권 막기)
  function expLeft(id) { const h = ST.S.heroes[id]; if (!h || h.lv >= 30) return 0; let t = R.expNeed(h.lv) - h.exp; for (let L = h.lv + 1; L < 30; L++) t += R.expNeed(L); return t; }
  function exchBuy(key, arg, cnt = 1) {
    const S = ST.S, s = sh(), row = R.EXCH.find((r) => r[0] === key); if (!row) return null;
    let [, , n, cost, need] = row; if (S.b.exch < need) return null; if (cnt > 1 && !MULTI.has(key)) return null;
    let mk = null, roll = null;
    if (key === "pick") { const [kind, v] = arg; cost = pickCost(kind, v); mk = `pick:${kind}:${v}`; roll = () => { const p = starProb(kind, v); let x = ST.rng(), st = 1; for (const k in p) { st = +k; if (x < p[k]) break; x -= p[k]; } return rollFrom(R.HEROES.filter((h) => h.star === st && inGroup(kind, v)(h))); }; }
    else if (key === "moon") { const m = moon(); cost = m.cost; mk = "moon"; roll = () => m.id; }
    else if (key.startsWith("card")) { const st = +key[4]; roll = () => rollFrom(R.HEROES.filter((h) => h.star === st)); }
    else if (key.startsWith("same")) { const st = +key[4], pool = R.HEROES.filter((h) => h.star === st && notMax(h)); if (!pool.length) return null; roll = () => rollFrom(pool); }
    if (mk && bought(mk)) return null;
    cost *= cnt; if ((s[n] || 0) < cost) return null;
    if (key === "book") { const h = S.heroes[arg]; if (!h || h.lv >= 30 || (cnt > 1 && expLeft(arg) < 1000 * cnt)) return null; s[n] -= cost; ST.addExp(arg, 1000 * cnt); ST.save(); return true; }
    if (key === "pack") { const cap = R.storeCap(S.b.store); s[n] -= cost; for (const [r, a] of [["빵", 100], ["철", 60], ["마나석", 50]]) S.res[r] = Math.max(S.res[r], Math.min(cap, S.res[r] + a)); ST.save(); return true; }
    s[n] -= cost; if (mk) monthly()[mk] = 1;
    const out = []; for (let i = 0; i < cnt; i++) { const id = roll(); out.push({ id, isNew: ST.gain(id), shard: ST.lastShard(), wine: ST.lastWine() }); } ST.save(); return out;
  }
  return { expLeft, monthKey, exchBought: bought, pickGroups, pickCost, moon, exchBuy };
})());
