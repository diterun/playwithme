// 카드: 뒷면(넘치면 안에서 내려 봄) — 이동·사거리·치명·회피 · 속성 저항 6 · 스킬(레벨 점·효과)
//   · 별자리 상생·상극(이름) · 출정 비용 · 들어 있는 군단 · 같은 카드 장수·다음 등급 · 장비 칸
"use strict";
Object.assign(SMF_V, (() => {
  const R = SMF_R, ST = SMF_S, V = SMF_V, B = SMF_B;
  const TXT = window.SMF_SKILL_TEXT || { active: {}, passive: {}, uniqueA: {}, uniqueP: {} };
  const { SIGN_NAME, mod } = V;
  const EL = ["화염", "냉기", "바람", "대지", "빛", "어둠"];
  const pips = (n, max = 3) => `<span class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</span>`;
  const stat = (k, v) => `<span class="st"><img src="${R.ui("stat", k)}" alt="">${Math.round(v)}</span>`;
  function skillText(h, u, kind) {
    const nm = (kind === "a" ? u.skillNames.active : u.skillNames.passive).replace("★", "");
    const uq = kind === "a" ? TXT.uniqueA[h.name] : TXT.uniqueP[h.name];
    return uq && uq.name === nm ? uq.text : (kind === "a" ? TXT.active[nm] : TXT.passive[nm]) || "";
  }
  const sign = (i) => `<span class="sg">${V.signImg(i)}${SIGN_NAME[i]}</span>`;
  // 장비 칸 3개: 지금 고른 군단에서 낀 장비(군단에 없거나 미리 보기면 잠김). 누르면 고르기 창(영웅 화면이 붙임)
  function eqSlots(id, ov) {
    const inL = !ov && !!ST.S.heroes[id], gm = inL ? ST.gearMap(id) : {}; // 장비 = 영웅에게 붙음
    return R.SLOTS.map((s) => { const it = gm[s] && ST.item(gm[s]);
      return `<button class="eqs${inL ? "" : " lock"}" data-eq="${s}">${it ? `<img src="${R.itemImg(it)}"${R.itemAttr(it)} alt="" data-tip="${V.tipAttr(R.itemTip(it))}"><b class="tier">${it.tier}</b>` : `<img src="${R.slotImg(s)}" alt="" data-tip="${R.SLOT_NAME[s]}">`}</button>`; }).join("");
  }
  function back(id, u, ov) {
    u = u || V.unitOf(id, ov);
    const h = R.BYID[id], b = R.BASE[id], o = V.heroOf(id, ov);
    const { si } = V.zod(id), need = R.GRADE_COPIES(o.grade);
    const ch = B.frontCh(), c = R.heroCost(id, o.lv, ch, false), lgs = ST.legionsOf(id);
    return `<div class="face-back ${V.rare(h)}" style="${V.elv(h)}"><img class="art blur" src="${b.card}" alt="">
      <div class="inner">
        <div class="stats4">${stat("mov", u.mov)}${stat("rng", u.rng)}${stat("crit", u.crit)}${stat("eva", u.eva)}</div>
        <div class="res6">${EL.map((e) => `<span class="${u.res[e] ? "" : "zero"}"><img src="${R.ui("element", R.EL_KEY[e])}" alt="" data-tip="${e} 저항"><b>${u.res[e] || 0}</b></span>`).join("")}</div>
        <div class="skill"><div class="row"><span class="grow">${u.skillNames.active.replace("★", "")}</span>${pips(u.skillLv.active)}</div><span class="eff">${skillText(h, u, "a")}</span></div>
        <div class="skill${u.skillLv.passive ? "" : " off"}"><div class="row"><span class="grow">${u.skillNames.passive.replace("★", "")}</span>${pips(u.skillLv.passive)}</div><span class="eff">${skillText(h, u, "p")}</span></div>
        <div class="zrow"><span class="lab">나</span>${sign(si)}</div>
        <div class="zrow"><span class="lab pos">상생</span>${sign(mod(si - 1, 12))}${sign(mod(si + 1, 12))}</div>
        <div class="zrow"><span class="lab neg">상극</span>${sign(mod(si + 6, 12))}</div>
        <div class="irow">${Object.entries(c).map(([k, v]) => `<span class="cost">${V.resImg(k)}${Math.ceil(v)}</span>`).join(" ")}<span class="sub">(${ch}장)</span><span class="grow"></span>${lgs.map((i) => `<span class="lgb">${ST.S.legions[i].name}</span>`).join("")}</div>
        <div class="copies">${V.gems(o.grade)}<span>${o.grade >= 5 || ov ? "" : `${o.copies} / ${need}`}</span></div>
        <div class="irow eqrow">${eqSlots(id, ov)}</div>
      </div></div>`;
  }
  return { back };
})());
