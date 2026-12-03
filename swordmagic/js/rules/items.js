// 규칙: 장비(장비_초안.md) — 이름 · 그림(임시 코드 그림, 0-5에서 바꿈) · 착용 레벨 · 대장간 값 · 효과 글
//   장비 하나 = { uid, slot: "weapon"|"armor"|"acc", tier 1~5, q: 0 대장간 · 1 좋음(보통 장) · 2 아주 좋음(어려움 장), line: "phys"|"mag", both, el, id(고유 효과) }
"use strict";
Object.assign(SMF_R, (() => {
  const SLOTS = ["weapon", "armor", "acc"];
  const SLOT_NAME = { weapon: "무기", armor: "방어구", acc: "악세사리" };
  const WEAR_LV = [0, 1, 7, 13, 20, 27]; // 단계 → 착용 레벨 ✅
  const SMITH_LV = [0, 1, 3, 5, 7, 9]; // 단계 → 대장간 레벨 ✅
  const PRICE = [0, 40, 150, 500, 1200, 2500]; // 대장간 값(금화) ✅, 되팔기 없음 ✅
  const QNAME = ["대장간", "좋음", "아주 좋음"];
  const SMITH_NAME = {
    weapon: { phys: ["청동 검", "철 검", "강철 검", "미스릴 검", "명장의 검"], mag: ["참나무 지팡이", "수정 지팡이", "룬 지팡이", "마도 지팡이", "명장의 지팡이"] },
    armor: { phys: ["가죽 갑옷", "사슬 갑옷", "판금 갑옷", "미스릴 갑옷", "명장의 갑옷"], mag: ["천 로브", "마법사 로브", "룬 로브", "마도 로브", "명장의 로브"] },
  };
  // 사냥터 장비 40개(보통 / 어려움 값) — 효과 글은 장비_초안.md 4 그대로
  const UNIQ = {
    fang: ["잿빛 송곳니", "같은 대상을 연달아 치면 피해 +{3/6}%씩 (최대 3번)"],
    thorn: ["가시나무", "액티브가 맞은 대상은 받는 피해 +{5/10}% (1행동)"],
    gartuk: ["가르툭의 도끼", "체력 50% 아래면 주는 피해 +{8/15}%"],
    hammer: ["서리 거인의 망치", "액티브가 맞으면 대상 행동 게이지 −{50/100}"],
    judge: ["천상의 맹세", "액티브 피해의 {5/10}%만큼 가장 다친 아군 회복"],
    cloak: ["산적 두목의 털망토", "내가 행동할 때마다, 다음에 처음 받는 피해 −{15/25}%"],
    miner: ["드워프 광부 갑옷", "체력 50% 아래면 받는 피해 −{8/15}%"],
    night: ["밤 그림자 망토", "원거리·마법에게 받는 피해 −{6/12}%"],
    blackiron: ["사령관의 흑철 갑옷", "쓰러질 피해를 받으면 3행동 동안 체력 1로 버티며 싸움, 그사이 회복받으면 삶(전투당 한 번){/. 버티는 동안 주는 피해 +20%}"],
    dragonscale: ["붉은 용의 비늘", "모든 속성 저항 +{5/10}, 받는 피해 −{3/6}%"],
    pack: ["무리의 목걸이", "치명 +{2/4}. 옆에 붙은 아군 1명마다 치명 +{1/2} (최대 2명)"],
    raider: ["약탈자의 반지", "회피 +{2/4}. 적을 쓰러뜨리면 행동 게이지 +{50/100} (전투당 2번)"],
    feather: ["바람결 깃털", "속도 +{1/2}. 전투 시작 때 행동 게이지 +{50/100}"],
    lavaheart: ["용암 심장", "체력 +{4/8}%. 쓰러질 때 상하좌우 적에게 내 최대 체력의 {10/20}% 화염 피해"],
    drum: ["족장의 뿔나팔", "치명 +{2/4}. 액티브를 쓰면 옆 아군 1명 행동 게이지 +{30/60}"],
    crescent: ["은빛 초승달", "빛 저항 +{15/25}. 주는 치유 +{8/15}%"],
    snowclaw: ["설원의 발톱", "회피 +{2/4}. 회피하면 다음 공격 피해 +{10/20}%"],
    seal: ["망자의 인장", "어둠 저항 +{15/25}. 쓰러진 아군 1명마다 주는 피해 +{3/6}% (최대 3명)"],
    angel: ["대천사의 깃털", "속도 +{1/2}. 전투 시작 때 가장 앞 아군 1명에게 보호막(최대 체력 {10/20}%)"],
    dragoneye: ["용의 눈", "모든 속성 저항 +{5/10}. 속성 부가 효과 +{20/40}%"],
  };
  const pick = (txt, q) => txt.replace(/\{([^/}]*)\/([^}]*)\}/g, (_, a, b) => (q >= 2 ? b : a));
  const QMUL = [1, 1.1, 1.2];
  const itemName = (it) => (it.id ? UNIQ[it.id][0] : SMITH_NAME[it.slot][it.line][it.tier - 1]);
  const itemFx = (it) => (it.id ? pick(UNIQ[it.id][1], it.q) : "");
  // 기본 능력치 글(장비_초안 3)
  function itemStats(it) {
    const m = QMUL[it.q || 0], r = (x) => Math.round(x * 10) / 10, out = [];
    if (it.slot === "weapon") { out.push(`${it.line === "mag" ? "마공" : "공격"} +${r(3 * it.tier * m)}%`); if (it.el) out.push(`${it.el} 공격`); }
    if (it.slot === "armor") { out.push(`${it.both ? "방어·마방" : it.line === "mag" ? "마방" : "방어"} +${r(3 * it.tier * m)}%`, `체력 +${r(2 * it.tier * m)}%`); if (it.el) out.push(`${it.el} 저항 +${it.q >= 2 ? 20 : 10}`); }
    if (it.slot === "acc") out.push(`모든 저항 +${r(it.tier * (it.q >= 2 ? 1.5 : 1))}`);
    return out;
  }
  const itemTip = (it) => [`${itemName(it)} · ${it.tier}단계${it.q ? " · " + QNAME[it.q] : ""}`, itemStats(it).join(" · "), itemFx(it), `착용 Lv ${WEAR_LV[it.tier]}`].filter(Boolean).join("\n");
  // 그림(임시): 칼·지팡이·갑옷·로브·반지, 테두리 색 = 대장간 회색 · 좋음 파랑 · 아주 좋음 보라
  const QCOL = ["#b9b0a2", "#6cb8ff", "#d08cff"];
  const svg = (body, c) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#1c1610" stroke="${c}" stroke-width="3"/>${body}</svg>`);
  const ART = {
    sword: '<path d="M44 12 L50 14 L52 20 L28 44 L20 36 Z" fill="#dfe6ee" stroke="#5a6470" stroke-width="1.5"/><path d="M17 33 L31 47 L28 50 L14 36 Z" fill="#c9a24a"/><path d="M19 45 L13 51" stroke="#7a4a20" stroke-width="5" stroke-linecap="round"/>',
    staff: '<path d="M20 52 L42 22" stroke="#8a5a2a" stroke-width="5" stroke-linecap="round"/><circle cx="45" cy="18" r="8" fill="#7fd8ff" stroke="#e8fbff" stroke-width="2"/>',
    armor: '<path d="M20 16 L28 14 Q32 20 36 14 L44 16 L50 26 L44 30 L44 50 L20 50 L20 30 L14 26 Z" fill="#a9b3bd" stroke="#4a525a" stroke-width="2"/><path d="M26 30 H38 M26 38 H38" stroke="#4a525a" stroke-width="2"/>',
    robe: '<path d="M24 14 L32 20 L40 14 L46 22 L42 26 L46 52 L18 52 L22 26 L18 22 Z" fill="#5b4fa8" stroke="#d8c890" stroke-width="2"/><path d="M32 20 V52" stroke="#d8c890" stroke-width="2"/>',
    ring: '<circle cx="32" cy="36" r="12" fill="none" stroke="#e8c060" stroke-width="5"/><path d="M26 20 L32 12 L38 20 L32 26 Z" fill="#ff6a8a" stroke="#fff" stroke-width="1.5"/>',
  };
  const artKey = (it) => (it.slot === "acc" ? "ring" : it.slot === "weapon" ? (it.line === "mag" ? "staff" : "sword") : it.line === "mag" && !it.both ? "robe" : "armor");
  // 제트 그림(도구/그림/제트/zimage_finish.py → img/ui/item/<키>.png): 대장간 = smith_<검·지팡이·갑옷·로브> 4장, 사냥터 = 고유 id마다 1장(줄기·보통/어려움 같은 그림)
  //   테두리 색 = 단계(영웅 성급 색과 같음: 1 흰 · 2 초록 · 3 파랑 · 4 보라 · 5 금). 그림이 없으면 옛 코드 그림
  const TIERCOL = ["", "#e8e8e8", "#5fe07a", "#4aa8ff", "#c070ff", "#ffd040"];
  const PAINT = new Set(window.SMF_PAINTED || []);
  const artName = (it) => (it.id ? it.id : "smith_" + artKey(it));
  const itemPainted = (it) => PAINT.has("item/" + artName(it));
  const itemImg = (it) => (itemPainted(it) ? `img/ui/item/${artName(it)}.png` : svg(ART[artKey(it)], QCOL[it.q || 0]));
  const itemAttr = (it, cls = "") => ` class="${cls}${itemPainted(it) ? ` itp" style="--tc:${TIERCOL[it.tier || 1]}` : ""}"`;
  const slotImg = (slot) => svg(ART[{ weapon: "sword", armor: "armor", acc: "ring" }[slot]].replace(/fill="#[0-9a-f]+"/gi, 'fill="#3a3026"').replace(/stroke="#[0-9a-f]+"/gi, 'stroke="#6a5a48"'), "#4a3c2c");
  const bagImg = svg('<path d="M22 24 Q22 14 32 14 Q42 14 42 24" fill="none" stroke="#c9a24a" stroke-width="3"/><path d="M16 24 H48 L45 50 Q44 53 41 53 H23 Q20 53 19 50 Z" fill="#8a5a2a" stroke="#e0c080" stroke-width="2"/><path d="M16 30 H48" stroke="#e0c080" stroke-width="2"/><circle cx="32" cy="34" r="3" fill="#e0c080"/>', "#a8803a");
  return { UNIQ, bagImg, SLOTS, SLOT_NAME, WEAR_LV, SMITH_LV, PRICE, QNAME, itemName, itemFx, itemStats, itemTip, itemImg, itemAttr, slotImg };
})());
