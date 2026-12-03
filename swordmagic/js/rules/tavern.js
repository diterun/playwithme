// 규칙: 주점 뽑기 (주점.md) · 성장(사냥터_초안.md 7)
"use strict";
Object.assign(SMF_R, (() => {
  const { HEROES, EP } = SMF_R;
  const RATE = [[1, 0.682], [2, 0.24], [3, 0.07], [4, 0.007], [5, 0.001]];
  function pull(rng) { // 성급 → 그 성급 안에서 반짝(유니크)은 1/5
    let x = rng(), star = 1; for (const [s, p] of RATE) { if (x < p) { star = s; break; } x -= p; }
    const pool = HEROES.filter((h) => h.star === star), w = pool.reduce((t, h) => t + (h.unique ? 0.2 : 1), 0);
    let y = rng() * w; for (const h of pool) { y -= h.unique ? 0.2 : 1; if (y <= 0) return h.id; } return pool[pool.length - 1].id;
  }
  const expNeed = (L) => Math.round(EP.expC * (L + 3) ** EP.expP);
  const GRADE_COPIES = (g) => g + 1; // 다음 등급까지 같은 영웅 장수
  return { pull, expNeed, GRADE_COPIES };
})());
