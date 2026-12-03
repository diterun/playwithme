// 규칙: 출정 비용 · 사냥터 · 장 끝 영웅 · 장비 드랍 · 컨디션 · 피로
"use strict";
Object.assign(SMF_R, (() => {
  const { EP, M, BASE, BYID, HEROES } = SMF_R;
  // 출정 (마을_건물.md 9): 영웅 기본 비용 × 영웅 레벨 배율 × 전장 배율(어려움 k장 = 보통 k+2장)
  const chMulIdx = (ch, hard) => (hard ? ch + 2 : ch);
  function heroCost(id, lv, ch, hard) {
    const b = BASE[id], h = window.HERO_SAVED.heroes[id] || {};
    const c = window.HERO_COST.heroCost(id, { ...b, ...h, cls: h.cls || b.cls, el1: h.el1 || b.el1 });
    const m = EP.lvMul(lv) * EP.chMul(chMulIdx(ch, hard));
    return { 빵: c.빵 * m, 철: c.철 * m, 마나석: c.마나석 * m };
  }
  const battleMul = (lv, ch, hard) => EP.lvMul(lv) * EP.chMul(chMulIdx(ch, hard));
  // 사냥터
  const STAGES = window.SMF_STAGES;
  const stageOf = (ch, st) => STAGES.find((x) => x.ch === ch && x.st === st);
  const CH_NAME = Object.fromEntries(M.CHAPTERS.map((c) => [c.ch, c.name]));
  const REWARD_HERO = { 1: ["hagen", "클라라"], 2: ["렐리아", "드레이크"], 3: ["다엘린", "실반"], 4: ["발고", "비그디스"], 5: ["아그네스", "가론"], 6: ["소렐", "네리스"], 7: ["엘레나", "바르그"], 8: ["브리아나", "아리아"], 9: ["자라", "★5"], 10: ["브락", "★5"] };
  const heroByName = (n) => (BYID[n] ? n : (HEROES.find((h) => h.name === n) || {}).id);
  const DROP_N = [400, 650, 900, 1200, 1450, 1700, 1950, 2250, 2500, 2750], DROP_H = [1100, 1450, 1800, 2150, 2500, 2850, 3250, 3600, 3950, 4300]; // 장비_초안.md 6
  // 컨디션 (전투규칙.md 4) — 영웅·날짜로 정해짐
  const COND = [["vbad", -10, 0.1], ["bad", -5, 0.2], ["normal", 0, 0.4], ["good", 5, 0.2], ["vgood", 10, 0.1]];
  function condOf(id, dayKey) { let x = 0; for (const ch of id + dayKey) x = (x * 31 + ch.charCodeAt(0)) >>> 0; x = ((x ^ (x >>> 13)) * 2654435761 >>> 0) / 4294967296; for (const c of COND) { if (x < c[2]) return c; x -= c[2]; } return COND[2]; }
  // 피로: 하루 11번째 싸움부터 −2%씩, −30%까지
  const fatigueMul = (n) => (n <= 10 ? 1 : 1 - Math.min(0.3, 0.02 * (n - 10)));
  return { heroCost, battleMul, STAGES, stageOf, CH_NAME, REWARD_HERO, heroByName, DROP_N, DROP_H, condOf, fatigueMul };
})());
