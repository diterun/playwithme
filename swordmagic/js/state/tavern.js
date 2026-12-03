// 상태: 주점 — 카드 얻기(도감 술 1병) · 뽑기
"use strict";
Object.assign(SMF_S, (() => {
  const R = SMF_R, ST = SMF_S;
  // 조각(교환소.md 1): 5등급까지 남은 장수(등급업 안 하고 쌓아 둔 카드 포함)를 넘는 카드 = 조각. 1장 = 조각 1 × 교환소 배율(1레벨 1.0 → 20레벨 1.5, 소수는 확률로)
  const toMax = (g) => { let t = 0; for (let k = g; k < 5; k++) t += R.GRADE_COPIES(k); return t; };
  const shardMul = () => 1 + 0.5 * ((ST.S.b.exch || 1) - 1) / 19;
  function overflow(id) { // 넘친 카드 → 조각, 얻은 조각 수
    const S = ST.S, h = S.heroes[id], over = h.copies - toMax(h.grade); if (over <= 0) return 0;
    h.copies -= over; let n = 0; for (let i = 0; i < over; i++) { const m = shardMul(); n += Math.floor(m) + (ST.rng() < m % 1 ? 1 : 0); }
    const st = R.BYID[id].star; S.shards = S.shards || {}; S.shards[st] = (S.shards[st] || 0) + n; return n;
  }
  let lastShard = 0, lastWine = 0; // lastWine = 방금 도감 술 1병을 받았나(뽑기 결과에 술 +1 표시, 사용자 2026-12-03)
  function gain(id) { // 반환 = 새 영웅인가. 조각으로 바뀌었으면 ST.lastShard() = 그 조각 수
    const S = ST.S; let isNew = false; lastShard = 0; lastWine = 0;
    if (!S.heroes[id]) { S.gotN = (S.gotN || 3) + 1; S.heroes[id] = { lv: 1, exp: 0, grade: 0, copies: 0, got: S.gotN }; isNew = true; } else { S.heroes[id].copies++; lastShard = overflow(id); }
    if (!S.codex[id]) { S.codex[id] = 1; S.res.wine += 1; lastWine = 1; }
    return isNew;
  }
  const fixShards = () => { for (const id in ST.S.heroes) overflow(id); }; // 옛 저장: 이미 넘친 카드 정리
  function recruit(n) {
    const S = ST.S; if (S.res.wine < n) return null; S.res.wine -= n;
    const out = []; for (let i = 0; i < n; i++) { const id = R.pull(ST.rng); out.push({ id, isNew: gain(id), shard: lastShard, wine: lastWine }); }
    ST.save(); return out;
  }
  return { gain, recruit, fixShards, lastShard: () => lastShard, lastWine: () => lastWine };
})());
