// 영웅 출정 비용(빵·철·마나석) — 한 번 출정할 때 쓰는 양. 숫자는 임시(생산량과 함께 나중에 맞춤).
// = 병종 기본 모양 × 성급 배율 × (유니크 +10%, 특수 유니크 +10% 더) + 능력치 규칙 + 개별 조정(SPECIAL)
// 실제 한 판 비용 = 이 기본값 × 영웅 레벨 배율 × 전장 배율(2026-12-02, ../../../문서/마을_건물.md 9 · ../../전투/엔진/econ_params.js)
(function () {
  const BASE = { 방어: [3, 3, 1], 공격: [3, 2, 1], 돌격: [4, 2, 1], 원거리: [2, 2, 1], 마법: [2, 1, 3], 치유: [2, 1, 2] }; // 빵·철·마나석 (★1)
  const STAR = { 1: 1.0, 2: 1.1, 3: 1.2, 4: 1.35, 5: 1.5 };
  // 개별 조정 [빵, 철, 마나석, 이유] — Claude가 영웅 설정을 보고 직접 정함(2026-12-01)
  const SPECIAL = {
    ulric: [2, 0, 0, "주점의 거인: 먹는 양이 다르다"],
    torva: [1, 1, 0, "광전사: 쌍도끼를 갈아 치우고 많이 먹는다"],
    balgo: [0, 1, 0, "룬 대장장이: 룬 장비에 철을 쓴다"],
    h116: [0, 0, 1, "철부지 전투 마법사: 불을 마구 쓴다"],
    talia: [0, 1, 0, "그림자 볼트: 무거운 볼트"],
    oswin: [0, 1, 0, "무거운 석궁"],
    lyra: [-1, 0, 1, "바람을 타는 대마법사: 걷지 않고 바람으로 난다"],
    h246: [-1, 0, 0, "천 년을 졸던 엘프: 잘 먹지 않는다"],
  };
  function heroCost(id, h) {
    const b = BASE[h.cls] || [2, 2, 2], m = STAR[h.star] || 1, a = h.adj || {};
    const up = (h.unique ? 1.1 : 1) * (h.note ? 1.1 : 1);
    const c = b.map((v) => v * m * up);
    const why = [];
    if ((a.mov || 0) > 0) { c[0] += 1; why.push("이동 +1 → 빵 +1"); }
    if ((a.rng || 0) > 0) { if (h.cls === "마법" || h.cls === "치유") c[2] += 1; else c[1] += 1; why.push("사거리 +1"); }
    if ((a.rng || 0) < 0) { c[1] -= 1; why.push("투척·새총 → 철 −1"); }
    if (h.el2 || ((h.el1 === "빛" || h.el1 === "어둠") && !h.el2)) { c[2] += 1; why.push(h.el2 ? "속성 2개 → 마나석 +1" : "빛·어둠 단일 → 마나석 +1"); }
    const s = SPECIAL[id];
    if (s) { for (let i = 0; i < 3; i++) c[i] += s[i]; why.push(s[3]); }
    const r = c.map((v) => Math.max(1, Math.round(v)));
    return { 빵: r[0], 철: r[1], 마나석: r[2], why: why.join(" · ") };
  }
  const api = { BASE, STAR, SPECIAL, heroCost };
  if (typeof module !== "undefined") module.exports = api; else window.HERO_COST = api;
})();
