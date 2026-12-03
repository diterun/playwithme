// 규칙: 영지 (마을_건물.md)
"use strict";
Object.assign(SMF_R, (() => {
  const { lerp, EP } = SMF_R;
  const BUILD = {
    castle: { name: "영주성", max: 20 }, brew: { name: "양조장", max: 20 }, store: { name: "창고", max: 20 },
    sanct: { name: "공명의 성소", max: 20 }, smith: { name: "대장간", max: 9 }, exch: { name: "교환소", max: 20 },
  };
  const PROD = { 빵: "제빵소", 철: "광산", 마나석: "마나석 채굴장" };
  const upCost = (b, next) => (b === "castle" ? 2 : 1) * Math.round(next <= 8 ? 60 * (next - 1) ** 2 : 10290 * ((next - 1) / 7) ** 2);
  const castleGoldH = (L) => lerp({ 1: 20, 2: 25, 3: 30, 4: 35, 5: 40, 6: 46, 7: 52, 8: 58, 10: 70, 12: 84, 15: 105, 16: 112, 20: 140 }, L);
  const holdH = (L) => 2 + (L - 1) * 22 / 19;
  const prodRate = (type, L) => EP.prod1[type] * (1 + 0.25 * (L - 1));
  const storeCap = (L) => Math.round(lerp(EP.store, L));
  const brewDay = (L) => Math.round(lerp({ 1: 3, 5: 5, 10: 8, 15: 11, 20: 15 }, L));
  const party = (cL) => Math.min(12, 4 + cL);
  const slots = (cL) => 3 + [4, 8, 12, 16, 20].filter((x) => cL >= x).length;
  // 공명의 성소: 훈련생 수 · 받는 경험치 비율(그 판 경험치의 몇 배, 고정)
  const sanctSlots = (L) => Math.round(lerp({ 1: 3, 5: 6, 10: 10, 15: 15, 20: 20 }, L));
  const sanctPct = () => 0.1; // ✅ 2026-12-03 사용자: 레벨과 상관없이 일정하게 적게(출정한 영웅만큼 빨리 크면 안 됨). 레벨은 훈련생 수만
  // 교환소 품목(교환소.md 5·6): [키, 이름, 내는 조각 성급, 값, 여는 교환소 레벨, 말풍선]
  const EXCH = [
    ["card2", "★2 카드", 1, 15, 1, "★2 영웅 한 명 무작위"],
    ["book", "경험치 책", 1, 8, 1, "영웅 한 명 경험치 1,000"],
    ["pack", "자원 꾸러미", 1, 8, 1, "빵 100 · 철 60 · 마나석 50"],
    ["card3", "★3 카드", 2, 30, 5, "★3 영웅 한 명 무작위"],
    ["pick", "지정 영입권", 2, 24, 5, "소속 · 속성 · 종족 중 하나를 골라 그 안에서 한 명"],
    ["card4", "★4 카드", 3, 40, 10, "★4 영웅 한 명 무작위"],
    ["same4", "다른 ★4 카드", 4, 15, 10, "5등급이 아닌 ★4 영웅 한 명 무작위"],
    ["same5", "다른 ★5 카드", 5, 15, 10, "5등급이 아닌 ★5 영웅 한 명 무작위"],
    ["moon", "이달의 영웅", 3, 120, 15, ""],
  ];
  return { EXCH, sanctSlots, sanctPct, BUILD, PROD, upCost, castleGoldH, holdH, prodRate, storeCap, brewDay, party, slots };
})());
