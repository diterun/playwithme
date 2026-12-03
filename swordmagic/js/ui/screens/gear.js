// 화면: 장비 — 고르기 창(뒷면 장비 칸을 누르면) · 가방(영웅 탭) · 대장간 상점(영지)
//   같은 장비(종류·단계·줄기·속성·효과가 같은 것)는 한 줄로 묶고 ×개수. 얼굴 = 지금 군단에서 끼고 있는 영웅
"use strict";
Object.assign(SMF_V, (() => {
  const R = SMF_R, ST = SMF_S, B = SMF_B, V = SMF_V, { T, I } = window.SMF;
  const keyOf = (it) => [it.slot, it.tier, it.q || 0, it.line || "", it.both ? 1 : 0, it.el || "", it.id || ""].join("|");
  function groups(slot) { // [{ it(대표), all[], worn{uid: 영웅} }]
    const out = new Map();
    for (const it of ST.S.inv) {
      if (slot && it.slot !== slot) continue;
      const k = keyOf(it); if (!out.has(k)) out.set(k, { it, all: [] }); out.get(k).all.push(it);
    }
    return [...out.values()].map((g) => ({ ...g, who: g.all.map((x) => ST.wearer(x.uid)).filter(Boolean) }))
      .sort((a, b) => (b.it.q || 0) - (a.it.q || 0) || b.it.tier - a.it.tier || a.it.slot.localeCompare(b.it.slot));
  }
  const img = (it) => `<span class="itimg"><img src="${R.itemImg(it)}"${R.itemAttr(it)} alt="" data-tip="${V.tipAttr(R.itemTip(it))}"><b class="tier">${it.tier}</b></span>`;
  const nm = (it) => `<b class="itn q${it.q || 0}">${R.itemName(it)}</b>${it.el ? `<img class="itel" src="${R.ui("element", R.EL_KEY[it.el])}" alt="">` : ""}${it.line && it.slot !== "acc" ? `<img class="itel" src="${R.ui("stat", it.slot === "weapon" ? (it.line === "mag" ? "mat" : "atk") : it.both ? "def" : it.line === "mag" ? "mdf" : "def")}" alt="">` : ""}`;
  const faces = (ids) => ids.slice(0, 3).map((id) => `<span class="face xs2" style="${B.heroFace(id)}" data-tip="${R.BYID[id].name}"></span>`).join("") + (ids.length > 3 ? `<span class="sub" data-tip="${V.tipAttr(ids.slice(3).map((id) => R.BYID[id].name).join("\n"))}">+${ids.length - 3}</span>` : ""); // 3명까지, 나머지는 +n
  // 능력치 차이(이 영웅이 지금 장비 → 이 장비로 바꾸면)
  const STAT = [["maxHp", "hp"], ["atk", "atk"], ["def", "def"], ["mat", "mat"], ["mdf", "mdf"], ["spd", "spd"], ["crit", "crit"], ["eva", "eva"]];
  function unitWith(id, gm) { const o = ST.S.heroes[id], u = T.makeTeam([id], "A", { lvs: [o.lv], grades: [o.grade], noPlace: true }, Math.random)[0]; I.equip(u, R.SLOTS.map((s) => gm[s] && ST.item(gm[s])).filter(Boolean)); return u; }
  function diff(u0, u1) {
    const d = STAT.map(([k, ic]) => [ic, Math.round(u1[k] - u0[k])]).filter(([, v]) => v);
    const r0 = Object.values(u0.res).reduce((t, x) => t + x, 0), r1 = Object.values(u1.res).reduce((t, x) => t + x, 0);
    return d.map(([ic, v]) => `<span class="df ${v > 0 ? "pos" : "neg"}"><img src="${R.ui("stat", ic)}" alt="">${v > 0 ? "+" : ""}${v}</span>`).join("") + (Math.round(r1 - r0) ? `<span class="df ${r1 > r0 ? "pos" : "neg"}">저항 ${r1 > r0 ? "+" : ""}${Math.round(r1 - r0)}</span>` : "");
  }
  // ---------- 고르기 창 ----------
  function gearPick(id, slot, back) {
    const gm = ST.gearMap(id), cur = gm[slot], u0 = unitWith(id, gm), lv = ST.S.heroes[id].lv;
    const list = groups(slot).sort((a, b) => b.all.some((x) => x.uid === cur) - a.all.some((x) => x.uid === cur)); // 지금 낀 것을 맨 위로
    let h = `<div class="row"><span class="face xs" style="${B.heroFace(id)}"></span><b class="grow">${R.BYID[id].name} · ${R.SLOT_NAME[slot]}</b><button class="ibtn" id="gclose"><img src="${R.ui("button", "close")}" alt="" style="width:30px;height:30px"></button></div>`;
    if (cur) h += `<div class="itrow" data-off="1"><span class="itimg"><img src="${R.slotImg(slot)}" alt=""></span><div class="grow">빼기<div class="dfs">${diff(u0, unitWith(id, { ...gm, [slot]: null }))}</div></div></div>`;
    h += list.map((g, k) => {
      const mine = g.all.some((x) => x.uid === cur), ok = lv >= R.WEAR_LV[g.it.tier];
      const after = mine ? "" : diff(u0, unitWith(id, { ...gm, [slot]: g.it.uid }));
      return `<div class="itrow${mine ? " on" : ""}${ok ? "" : " off"}" data-g="${k}">${img(g.it)}<div class="grow">${nm(g.it)}${g.all.length > 1 ? ` <span class="sub">×${g.all.length}</span>` : ""}${ok ? "" : ` <span class="need">Lv ${R.WEAR_LV[g.it.tier]}</span>`}<div class="dfs">${after}</div></div><div class="faces">${faces(g.who.filter((w) => w !== id))}</div></div>`;
    }).join("") || `<div class="sub" style="padding:10px">-</div>`;
    V.modal(h, (box) => {
      const mo = V.$("modal"); mo.onclick = (e) => { if (e.target === mo) back(); };
      box.querySelector("#gclose").onclick = back;
      const off = box.querySelector("[data-off]"); if (off) off.onclick = () => { ST.equipItem(id, slot, null); back(); };
      box.querySelectorAll("[data-g]").forEach((r) => (r.onclick = () => {
        const g = list[+r.dataset.g]; if (g.all.some((x) => x.uid === cur) || lv < R.WEAR_LV[g.it.tier]) return;
        const free = g.all.find((x) => !ST.wearer(x.uid)) || g.all[0]; // 아무도 안 낀 것부터, 없으면 다른 영웅에게서 가져옴
        ST.equipItem(id, slot, free.uid); back();
      }));
    });
  }
  // ---------- 가방 ----------
  let bagSlot = "";
  // 가방 정렬·모아보기(사용자 2026-12-03, 영웅 탭과 같은 단추): 정렬 = 단계 · 품질 · 개수 · 얻은 순 · 이름, 모아보기 = 단계 · 품질 · 속성 · 줄기 · 착용
  const BSORT = [["tier", "단계"], ["q", "품질"], ["cnt", "개수"], ["got", "얻은 순"], ["name", "이름"]];
  const bv = { sort: "tier", desc: true, panel: null, f: { tier: [], q: [], el: [], line: [], worn: [] } };
  const EL_ORDER = ["화염", "냉기", "바람", "대지", "빛", "어둠"];
  const BF = () => [
    ["tier", [1, 2, 3, 4, 5].map((t) => [t, `<b class="bft">${t}</b>`])],
    ["q", [0, 1, 2].map((q) => [q, R.QNAME[q]])],
    ["el", [...EL_ORDER.map((e) => [e, `<img src="${R.ui("element", R.EL_KEY[e])}" alt="">`]), ["none", "무속성"]]], // 무속성 = 속성 없는 장비(사용자 2026-12-03)
    ["line", [["phys", `<img src="${R.ui("stat", "atk")}" alt="">`], ["mag", `<img src="${R.ui("stat", "mat")}" alt="">`]]],
    ["worn", [[1, "착용"], [0, "안 낌"]]],
  ];
  const bMatch = (g) => { const f = bv.f, it = g.it; return (!f.tier.length || f.tier.includes(it.tier)) && (!f.q.length || f.q.includes(it.q || 0)) && (!f.el.length || f.el.includes(it.el || "none")) && (!f.line.length || (it.slot !== "acc" && f.line.includes(it.line))) && (!f.worn.length || f.worn.includes(g.who.length ? 1 : 0)); };
  const bN = () => Object.values(bv.f).reduce((t, a) => t + a.length, 0);
  function bag() {
    const key = { tier: (g) => g.it.tier * 10 + (g.it.q || 0), q: (g) => (g.it.q || 0) * 10 + g.it.tier, cnt: (g) => g.all.length, got: (g) => Math.max(...g.all.map((x) => x.uid)), name: null }[bv.sort];
    const nm = (g) => R.itemName(g.it);
    const list = groups(bagSlot).filter(bMatch).sort(key ? (a, b) => (key(a) - key(b)) * (bv.desc ? -1 : 1) || nm(a).localeCompare(nm(b), "ko") : (a, b) => nm(a).localeCompare(nm(b), "ko") * (bv.desc ? -1 : 1));
    let h = `<div class="row"><div class="chips grow">${[["", "전체"], ...R.SLOTS.map((s) => [s, R.SLOT_NAME[s]])].map(([k, n]) => `<button class="chip${bagSlot === k ? " on" : ""}" data-bs="${k}">${n}</button>`).join("")}</div><button class="ibtn" id="bclose"><img src="${R.ui("button", "close")}" alt="" style="width:30px;height:30px"></button></div>`;
    h += `<div class="htool"><button class="ibtn tbtn${bv.panel === "sort" ? " on" : ""}" data-bp="sort"><img src="${R.ui("button", "sort")}" alt=""></button><button class="ibtn tbtn${bv.panel === "filter" || bN() ? " on" : ""}" data-bp="filter"><img src="${R.ui("button", "filter")}" alt="">${bN() ? `<b class="dot">${bN()}</b>` : ""}</button><span class="grow cnt">${list.length}</span></div>`;
    if (bv.panel === "sort") h += `<div class="hpanel chips">${BSORT.map(([k, n]) => `<button class="chip${bv.sort === k ? " on" : ""}" data-bsort="${k}">${n}${bv.sort === k ? (bv.desc ? " ▼" : " ▲") : ""}</button>`).join("")}</div>`;
    if (bv.panel === "filter") h += `<div class="hpanel">${BF().map(([g, items]) => `<div class="chips">${items.map(([v, lab]) => `<button class="chip${lab.startsWith("<") ? " ic" : ""}${bv.f[g].includes(v) ? " on" : ""}" data-bf="${g}" data-bv="${v}">${lab}</button>`).join("")}</div>`).join("")}</div>`;
    // 아이템 칸(사용자 2026-12-03): 같은 장비(종류·단계·줄기·속성·효과가 모두 같은 것)만 한 칸에 ×개수, 조금이라도 다르면 따로.
    //   귀퉁이: 왼쪽 위 = 줄기(공격/마공·방어/마방), 왼쪽 아래 = 속성, 오른쪽 위 = 개수, 오른쪽 아래 = 단계. 끼고 있으면 금빛 테. 말풍선 = 장비 설명(+ 낀 영웅)
    const line = (it) => (it.line && it.slot !== "acc" ? `<img class="bl" src="${R.ui("stat", it.slot === "weapon" ? (it.line === "mag" ? "mat" : "atk") : it.both ? "def" : it.line === "mag" ? "mdf" : "def")}" alt="">` : "");
    h += `<div class="bagrid">${list.map((g, k) => `<div data-bi="${k}" class="bagc q${g.it.q || 0}${g.who.length ? " worn" : ""}" data-tip="${V.tipAttr(R.itemTip(g.it) + (g.who.length ? "\n착용: " + g.who.map((id) => R.BYID[id].name).join(", ") : ""))}"><img src="${R.itemImg(g.it)}"${R.itemAttr(g.it, "bi")} alt="">${line(g.it)}${g.it.el ? `<img class="be" src="${R.ui("element", R.EL_KEY[g.it.el])}" alt="">` : ""}${g.all.length > 1 ? `<b class="bn">×${g.all.length}</b>` : ""}<b class="tier">${g.it.tier}</b></div>`).join("")}</div>` + (list.length ? "" : `<div class="sub" style="padding:10px">-</div>`);
    V.modal(h, (box) => {
      box.classList.add("codexbox", "fixh"); // 탭·정렬·모아보기를 바꿔도 창 크기 그대로
      box.querySelector("#bclose").onclick = V.close;
      box.querySelectorAll("[data-bs]").forEach((b) => (b.onclick = () => { bagSlot = b.dataset.bs; bag(); }));
      box.querySelectorAll("[data-bi]").forEach((c) => (c.onclick = () => itemWin(list[+c.dataset.bi].it, bag)));
      box.querySelectorAll("[data-bp]").forEach((b) => (b.onclick = () => { bv.panel = bv.panel === b.dataset.bp ? null : b.dataset.bp; bag(); }));
      box.querySelectorAll("[data-bsort]").forEach((b) => (b.onclick = () => { const k = b.dataset.bsort; if (bv.sort === k) bv.desc = !bv.desc; else { bv.sort = k; bv.desc = k !== "name"; } bag(); }));
      box.querySelectorAll("[data-bf]").forEach((b) => (b.onclick = () => { const a = bv.f[b.dataset.bf], raw = b.dataset.bv, v = isNaN(+raw) ? raw : +raw, i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); bag(); }));
    });
  }
  // 장비 상세(가방 칸을 누르면): 그림 · 이름 · 단계 · 능력치 · 고유 효과 · 착용 Lv + 착용자(바꾸기 · 빼기) · 끼우기(안 낀 것이 남아 있으면)
  function itemWin(it0, back) {
    const g = groups(it0.slot).find((x) => keyOf(x.it) === keyOf(it0)); if (!g) return back();
    const it = g.it, worn = g.all.map((x) => ({ uid: x.uid, who: ST.wearer(x.uid) })).filter((x) => x.who), spare = g.all.filter((x) => !ST.wearer(x.uid));
    const re = () => itemWin(it0, back);
    const pick = (onPick) => V.heroPick(re, onPick, Object.keys(ST.S.heroes).filter((id) => ST.S.heroes[id].lv < R.WEAR_LV[it.tier] || worn.some((w) => w.who === id)));
    let h = `<div class="row"><b class="grow bh">${nm(it)}</b><button class="ibtn" id="iwclose"><img src="${R.ui("button", "close")}" alt="" style="width:30px;height:30px"></button></div>
      <div class="iwtop"><span class="iwimg"><img src="${R.itemImg(it)}"${R.itemAttr(it)} alt=""><b class="tier">${it.tier}</b></span><div class="grow">
        <div class="sub">${it.tier}단계${it.q ? " · " + R.QNAME[it.q] : ""} · 착용 Lv ${R.WEAR_LV[it.tier]}${g.all.length > 1 ? ` · ×${g.all.length}` : ""}</div>
        <div>${R.itemStats(it).join(" · ")}</div>${R.itemFx(it) ? `<div class="fx">${R.itemFx(it)}</div>` : ""}</div></div>
      <div class="slab">착용</div>
      ${worn.map((w) => `<div class="itrow"><span class="face sf" style="${B.heroFace(w.who)}"></span><div class="grow"><b>${R.BYID[w.who].name}</b> <span class="sub">Lv ${ST.S.heroes[w.who].lv}</span></div><button class="btn sm" data-iwch="${w.uid}">바꾸기</button><button class="btn sm" data-iwoff="${w.uid}">빼기</button></div>`).join("") || `<div class="sub" style="text-align:center;padding:6px">-</div>`}
      ${spare.length ? `<div style="text-align:center;margin-top:8px"><button class="btn" id="iwadd">끼우기${g.all.length > 1 ? ` <span class="sub">(${spare.length})</span>` : ""}</button></div>` : ""}`;
    V.modal(h, (box) => {
      box.classList.add("wbox");
      box.querySelector("#iwclose").onclick = back;
      const mo = V.$("modal"); mo.onclick = (e) => { if (e.target === mo) back(); };
      box.querySelectorAll("[data-iwoff]").forEach((b) => (b.onclick = () => { const u = +b.dataset.iwoff; ST.equipItem(ST.wearer(u), it.slot, null); re(); }));
      box.querySelectorAll("[data-iwch]").forEach((b) => (b.onclick = () => { const u = +b.dataset.iwch; pick((id) => { ST.equipItem(id, it.slot, u); }); }));
      const add = box.querySelector("#iwadd"); if (add) add.onclick = () => pick((id) => { const s = g.all.find((x) => !ST.wearer(x.uid)); if (s) ST.equipItem(id, it.slot, s.uid); });
    });
  }
  // ---------- 대장간 상점: 1~5단계 탭(처음 = 열린 단계 중 가장 높은 것, 안 열린 단계도 볼 수는 있음) ----------
  let smTier = 0;
  function smith(after) {
    const S = ST.S, have = (it) => S.inv.filter((x) => keyOf(x) === keyOf(it)).length;
    const top = [1, 2, 3, 4, 5].filter((t) => S.b.smith >= R.SMITH_LV[t]).pop() || 1;
    if (!smTier) smTier = top;
    const t = smTier, open = S.b.smith >= R.SMITH_LV[t];
    let h = `<div class="row"><b class="grow">대장간 ${S.b.smith}</b><span>${V.resImg("gold")} ${V.fmt(S.res.gold)}</span><button class="ibtn" id="sclose"><img src="${R.ui("button", "close")}" alt="" style="width:30px;height:30px"></button></div>`;
    h += `<div class="chips smtabs">${[1, 2, 3, 4, 5].map((k) => `<button class="chip${k === t ? " on" : ""}${S.b.smith >= R.SMITH_LV[k] ? "" : " lock"}" data-st="${k}">${k}단계</button>`).join("")}</div>`;
    h += `<div class="smtier${open ? "" : " off"}"><div class="sub">착용 Lv ${R.WEAR_LV[t]}${open ? "" : ` · 대장간 ${R.SMITH_LV[t]}`}</div>`;
    for (const [slot, line] of [["weapon", "phys"], ["weapon", "mag"], ["armor", "phys"], ["armor", "mag"]]) {
      const it = { slot, tier: t, q: 0, line }, n = have(it);
      h += `<div class="itrow">${img(it)}<div class="grow">${nm(it)}${n ? ` <span class="sub">×${n}</span>` : ""}<div class="sub">${R.itemStats(it).join(" · ")}</div></div><button class="btn sm" data-buy="${slot},${line},${t}" ${open && S.res.gold >= R.PRICE[t] ? "" : "disabled"}>${V.resImg("gold")}${V.fmt(R.PRICE[t])}</button></div>`;
    }
    h += `</div>`;
    V.modal(h, (box) => {
      box.classList.add("codexbox");
      box.querySelector("#sclose").onclick = () => { smTier = 0; V.close(); if (after) after(); };
      box.querySelectorAll("[data-st]").forEach((b) => (b.onclick = () => { smTier = +b.dataset.st; smith(after); }));
      box.querySelectorAll("[data-buy]").forEach((b) => (b.onclick = () => { const [s, l, tt] = b.dataset.buy.split(","); const it = ST.buy(s, l, +tt); if (it) { V.toast(R.itemName(it)); V.bar(); smith(after); } }));
    });
  }
  return { gearPick, bag, smith };
})());
