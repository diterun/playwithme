// 규칙 공통: 데이터 찾기 · 이름표 · 아이콘 경로 · 보간
"use strict";
window.SMF_R = (() => {
  const { D, M, I, EP } = window.SMF;
  const lerp = (tab, x) => { const ks = Object.keys(tab).map(Number).sort((a, b) => a - b); if (x <= ks[0]) return tab[ks[0]]; for (let i = 1; i < ks.length; i++) if (x <= ks[i]) { const a = ks[i - 1], b = ks[i]; return tab[a] + (tab[b] - tab[a]) * (x - a) / (b - a); } return tab[ks[ks.length - 1]]; };
  const HEROES = D.HEROES, BYID = Object.fromEntries(HEROES.map((h) => [h.id, h]));
  const BASE = Object.fromEntries(window.HERO_BASE.map((b) => [b.id, b]));
  const MONCARD = Object.fromEntries(window.MON_CARDS.map((m) => [m.id, m]));
  const RES = ["gold", "wine", "빵", "철", "마나석"];
  const RES_ICON = { gold: "gold", wine: "wine", 빵: "bread", 철: "iron", 마나석: "mana" };
  const RES_NAME = { gold: "금화", wine: "술", 빵: "빵", 철: "철", 마나석: "마나석" };
  const CLS_KEY = { 방어: "defense", 공격: "attack", 돌격: "charge", 마법: "magic", 원거리: "ranged", 치유: "healer" };
  const EL_KEY = { 화염: "fire", 냉기: "frost", 바람: "wind", 대지: "earth", 빛: "light", 어둠: "dark" };
  const FAC_KEY = { "트리아 마을 수비대": "tria", "금지의 탑": "tower", "저주받은 자들": "cursed", "제국의 성곽": "rampart", "사자 용병단": "lion", "주점의 단골들": "tavern", "테르고 상단": "tergo", "빛의 방패": "lshield", "빛의 대신전": "temple", "산맥 순찰대": "patrol", "제국 마법원": "mageacad", "일레시아의 뿌리": "elfroot", "망치와 모루": "hammer", "그랑프리 자매단": "grandprix", "무소속": "none" };
  const PAINTED = new Set(window.SMF_PAINTED || []); // 제트 그림이 있으면 PNG, 없으면 코드로 그린 SVG
  const ui = (cat, key) => `img/ui/${cat}/${key}.${PAINTED.has(cat + "/" + key) ? "png" : "svg"}`;
  // 아이콘 이름(마우스를 올리거나 꾹 누르면 뜨는 이름) — "종류/이름" → 이름
  const inv = (o) => Object.fromEntries(Object.entries(o).map(([n, k]) => [k, n]));
  const ICON_NAME = {};
  const put = (cat, map) => { for (const [k, n] of Object.entries(map)) ICON_NAME[cat + "/" + k] = n; };
  put("class", inv(CLS_KEY)); put("element", inv(EL_KEY)); put("faction", inv(FAC_KEY));
  put("race", { human: "인간", elf: "엘프", dwarf: "드워프" });
  put("condition", { vbad: "아주 나쁨", bad: "나쁨", normal: "보통", good: "좋음", vgood: "아주 좋음" });
  put("stat", { hp: "체력", atk: "공격", def: "방어", spd: "속도", mat: "마공", mdf: "마방", mov: "이동", rng: "사거리", crit: "치명", eva: "회피" });
  put("resource", inv(Object.fromEntries(Object.entries(RES_ICON).map(([k, v]) => [RES_NAME[k], v]))));
  put("tab", { hero: "영웅", legion: "군단", domain: "영지", hunt: "사냥터" });
  put("button", { sortie: "출정", quick: "빠른 승리", speed: "배속", pause: "일시정지", collect: "모두 받기", recruit: "뽑기", levelup: "올리기", gradeup: "등급업", filter: "모아보기", sort: "정렬", settings: "설정", back: "돌아가기", close: "닫기", codex: "도감" });
  put("constellation", { aries: "양자리", taurus: "황소자리", gemini: "쌍둥이자리", cancer: "게자리", leo: "사자자리", virgo: "처녀자리", libra: "천칭자리", scorpio: "전갈자리", sagittarius: "궁수자리", capricorn: "염소자리", aquarius: "물병자리", pisces: "물고기자리" });
  put("zodiac_animal", { rat: "쥐띠", ox: "소띠", tiger: "범띠", rabbit: "토끼띠", dragon: "용띠", snake: "뱀띠", horse: "말띠", goat: "양띠", monkey: "원숭이띠", rooster: "닭띠", dog: "개띠", pig: "돼지띠" });
  const iconName = (src) => { const m = (src || "").match(/img\/ui\/([^/]+)\/([^/.]+)\./); return m ? ICON_NAME[m[1] + "/" + m[2]] : null; };
  return { lerp, EP, M, I, HEROES, BYID, BASE, MONCARD, RES, RES_ICON, RES_NAME, CLS_KEY, EL_KEY, FAC_KEY, ui, iconName };
})();
