// 카드: 작은 카드(목록·군단·뽑기 결과) — 그림 위주, 글자는 이름 한 줄
//   테두리 색 = 속성(2개면 대각선 반반), 유니크 = 테두리를 따라 빛이 돎
"use strict";
Object.assign(SMF_V, (() => {
  const R = SMF_R, ST = SMF_S;
  const SIGN_KEY = ["aries", "taurus", "gemini", "cancer", "leo", "virgo", "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces"];
  const SIGN_NAME = ["양자리", "황소자리", "쌍둥이자리", "게자리", "사자자리", "처녀자리", "천칭자리", "전갈자리", "궁수자리", "염소자리", "물병자리", "물고기자리"];
  const TTI_KEY = ["rat", "ox", "tiger", "rabbit", "dragon", "snake", "horse", "goat", "monkey", "rooster", "dog", "pig"];
  const TTI_NAME = ["쥐", "소", "범", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];
  const mod = (a, n) => ((a % n) + n) % n;
  const zod = (id) => { const b = R.BASE[id]; return { si: mod(b.m - 1, 12), ti: mod(b.y - 1, 12) }; }; // 별자리(태어난 달) · 띠(생년)
  const signImg = (i, cls = "") => `<img class="${cls}" src="${R.ui("constellation", SIGN_KEY[i])}" alt="">`;
  const ttiImg = (i, cls = "") => `<img class="${cls}" src="${R.ui("zodiac_animal", TTI_KEY[i])}" alt="">`;
  // 속성 테두리 색(어둠 = 검정에 보라를 섞음)
  const EL_COLOR = { 화염: "#e2482c", 냉기: "#72cdf2", 바람: "#52c46c", 대지: "#b98a3e", 빛: "#f6eab4", 어둠: "#5a2a80" };
  const rare = (h) => "elb" + (h.unique ? " uniq" : "");
  const elv = (h) => `--e1:${EL_COLOR[h.el[0]]};--e2:${EL_COLOR[h.el[1] || h.el[0]]}`;
  const gems = (g) => `<span class="gems">${Array.from({ length: 5 }, (_, i) => `<i class="${i < g ? "on" : ""}"></i>`).join("")}</span>`;
  function card(id, extra = "", ord = 0) {
    const h = R.BYID[id], b = R.BASE[id], o = ST.S.heroes[id] || { lv: 1, grade: 0 }, cond = R.condOf(id, ST.dayKey());
    return `<div class="card mini ${rare(h)}${extra}" style="${elv(h)}" data-id="${id}"><img class="art" src="${b.card}" alt="" loading="lazy">
      <div class="tl"><img src="${R.ui("class", R.CLS_KEY[h.cls])}" alt=""><img class="cond" src="${R.ui("condition", cond[0])}" alt=""></div>
      <div class="tr">${signImg(zod(id).si)}</div>
      <div class="bot"><div class="stars">${"★".repeat(h.star)}</div><div class="nm">${h.name}</div><div class="lvrow"><span class="lv"><small>Lv</small>${o.lv}</span>${gems(o.grade)}</div></div>${ord ? `<span class="ord">${ord}</span>` : ""}</div>`;
  }
  return { card, gems, rare, elv, zod, signImg, ttiImg, SIGN_NAME, TTI_NAME, mod };
})());
