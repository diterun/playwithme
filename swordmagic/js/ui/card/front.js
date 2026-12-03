// 카드: 앞면(자세히 보기) — 그림(테두리 = 속성) · 병종 · 속성 · 소속 문장 · 별자리 · 띠 · 컨디션 · 종족 · 이름·성급 · 레벨·등급 · 기본 능력치 6(전투규칙: 앞면 = 체력·공격·방어 / 속도·마공·마방)
"use strict";
Object.assign(SMF_V, (() => {
  const R = SMF_R, ST = SMF_S, V = SMF_V, { T, I } = window.SMF;
  // 지금 레벨·등급으로 만든 전투 유닛(능력치·스킬·저항). ov = 미리 보기 { lv, grade }
  const heroOf = (id, ov) => ({ ...(ST.S.heroes[id] || { lv: 1, exp: 0, grade: 0, copies: 0 }), ...(ov || {}) });
  function unitOf(id, ov) { // 미리 보기가 아니면 지금 군단에서 낀 장비까지
    const o = heroOf(id, ov), u = T.makeTeam([id], "A", { lvs: [o.lv], grades: [o.grade], noPlace: true }, Math.random)[0];
    if (!ov && ST.S.heroes[id]) I.equip(u, ST.gearItems(id));
    return u;
  }
  const stat = (k, v) => `<span class="st"><img src="${R.ui("stat", k)}" alt="">${Math.round(v)}</span>`;
  function front(id, u, ov) {
    u = u || unitOf(id, ov);
    const h = R.BYID[id], b = R.BASE[id], o = heroOf(id, ov), cond = R.condOf(id, ST.dayKey());
    const z = V.zod(id);
    return `<div class="face-front ${V.rare(h)}" style="${V.elv(h)}"><img class="art" src="${b.card}" alt="">
      <div class="tl"><img class="cls" src="${R.ui("class", R.CLS_KEY[h.cls])}" alt="">${h.el.map((e) => `<img src="${R.ui("element", R.EL_KEY[e])}" alt="">`).join("")}<img class="cond" src="${R.ui("condition", cond[0])}" alt=""></div>
      <div class="tr"><img src="${R.ui("faction", R.FAC_KEY[h.fac] || "none")}" alt="">${V.signImg(z.si, "zs")}${V.ttiImg(z.ti, "zs")}</div>
      <div class="band">
        <div class="row"><div class="grow"><div class="stars">${"★".repeat(h.star)}</div><div class="nmrow"><span class="nm">${h.name}</span>${V.raceTag(h.race)}</div></div><div class="lvbadge"><small>Lv</small>${o.lv}</div></div>
        <div class="row" style="justify-content:space-between">${V.gems(o.grade)}${o.lv < 30 && !ov ? `<span class="expbar" data-tip="${V.fmt(o.exp)} / ${V.fmt(R.expNeed(o.lv))}"><i style="width:${Math.min(100, o.exp / R.expNeed(o.lv) * 100)}%"></i></span>` : ""}</div>
        <div class="stats6">${stat("hp", u.maxHp)}${stat("atk", u.atk)}${stat("def", u.def)}${stat("spd", u.spd)}${stat("mat", u.mat)}${stat("mdf", u.mdf)}</div>
      </div></div>`;
  }
  return { front, unitOf, heroOf };
})());
