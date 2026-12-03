// 화면: 도감 창 — 영웅 도감(기본 = 가진 영웅만, 전체로 바꾸면 못 얻은 영웅은 어둡게, 모아보기 필터) · 결속 설명(56개, 모으기 아님 — 사용자 2026-12-03) · 별자리 상생표
//   가진 영웅을 누르면 자세히 보기(앞/뒷면 · 레벨·등급 미리 보기), 닫으면 도감으로
"use strict";
Object.assign(SMF_V, (() => {
  const R = SMF_R, ST = SMF_S, V = SMF_V, { T, I } = window.SMF;
  // 결속 탭 = 띠 · 소속 · 병종 · 속성 · 기타(종족 등) 나눠 보기(사용자 2026-12-03)
  const BGRP = ["띠", "소속", "병종", "속성", "기타"];
  let bgrp = "띠";
  const bgOf = (b) => (BGRP.includes(b.group) ? b.group : "기타");
  // 몬스터 탭(사용자 2026-12-03): 1~10장 나눠 보기, 아직 못 만난 몬스터(열린 전장에 안 나온 것) = 검은 그림자 + ???
  let mch = 0;
  const STAT_ICON = { hp: "hp", atk: "atk", def: "def", mat: "mat", mdf: "mdf", spd: "spd", mov: "mov", rng: "rng", crit: "crit", eva: "eva" };
  const STAT_KO = { hp: "체력", atk: "공격", def: "방어", mat: "마공", mdf: "마방", spd: "속도", mov: "이동", rng: "사거리", crit: "치명", eva: "회피" };
  const PCT = new Set(["hp", "atk", "def", "mat", "mdf"]);
  const range = (a) => { const out = []; let s = a[0], p = a[0]; for (const x of [...a.slice(1), null]) { if (x === p + 1) { p = x; continue; } out.push(s === p ? `${s}` : `${s}~${p}`); s = p = x; } return out.join(", "); };
  // 장 하나의 몬스터별 나오는 전장(보통·어려움) + 만난 몬스터
  function chMons(ch) {
    const seen = new Set(), whereN = {}, whereH = {};
    for (const x of R.STAGES.filter((x) => x.ch === ch)) {
      for (const id of x.foes) (whereN[id] = whereN[id] || new Set()).add(x.st);
      for (const id of x.hard.foes) (whereH[id] = whereH[id] || new Set()).add(x.st);
      if (ST.unlocked(ch, x.st, false)) x.foes.forEach((id) => seen.add(id));
      if (ST.unlocked(ch, x.st, true)) x.hard.foes.forEach((id) => seen.add(id));
    }
    return { seen, whereN, whereH };
  }
  // 몬스터 설명(도감 줄 · 몬스터 창 공통): 이름 · 병종·속성 · 나오는 곳 · 보정 · 스킬
  function monInfo(m, w) {
    const TXT = window.SMF_SKILL_TEXT || {}, ch = m.ch;
    const n = [...(w.whereN[m.id] || [])].sort((a, b) => a - b), hd = [...(w.whereH[m.id] || [])].sort((a, b) => a - b);
    const adj = Object.entries(m.adj || {}).filter(([, v]) => v).map(([k, v]) => `<span class="cxadj ${v > 0 ? "pos" : "neg"}"><img src="${R.ui("stat", STAT_ICON[k])}" alt="" data-tip="${STAT_KO[k]}">${v > 0 ? "+" : ""}${v}${PCT.has(k) ? "%" : ""}</span>`).join("");
    const bt = m.boss ? (TXT.boss || {})[m.id] : null;
    const sa = bt ? bt.a : { name: m.active[0], text: (TXT.active || {})[m.active[1]] || "" };
    const sp = bt ? bt.p : { name: m.passive[0], text: (TXT.passive || {})[m.passive[1]] || "" };
    return `<div><b>${m.name}</b>${m.boss ? ' <span class="cxboss">우두머리</span>' : ""} <img class="cxic" src="${R.ui("class", R.CLS_KEY[m.cls])}" alt="" data-tip="${m.cls}">${m.el.map((e) => `<img class="cxic" src="${R.ui("element", R.EL_KEY[e])}" alt="" data-tip="${e}">`).join("")}</div>
        <div class="cxwhere">${n.length ? `<span>${ch}-${range(n)}</span>` : ""}${hd.length ? `<span class="hd">어려움 ${ch}-${range(hd)}</span>` : ""}</div>
        ${adj ? `<div class="cxadjs">${adj}</div>` : ""}
        <div class="cxsk"><b>${sa.name}</b> <span class="sub">${sa.text}</span></div>
        <div class="cxsk"><b>${sp.name}</b> <span class="sub">${sp.text}</span></div>`;
  }
  function monTab() {
    const M = window.SMF.M, ch = mch || Math.min(10, B_front()), w = chMons(ch);
    const mons = M.MONSTERS.filter((m) => m.ch === ch).sort((a, b) => a.boss - b.boss);
    let h = `<div class="chips cxsub cxch">${Array.from({ length: 10 }, (_, i) => i + 1).map((c) => `<button class="chip${c === ch ? " on" : ""}" data-mch="${c}">${c}</button>`).join("")}</div>`;
    h += `<div class="cxchn">${ch}장 : ${R.CH_NAME[ch] || ""}</div>`;
    h += mons.map((m) => {
      const face = window.SMF_B.monFace(m.id);
      if (!w.seen.has(m.id)) return `<div class="cxit cxmon unseen"><span class="face sf mf" style="${face}"></span><div class="grow"><b>???</b>${m.boss ? ' <span class="cxboss">우두머리</span>' : ""}</div></div>`;
      return `<div class="cxit cxmon${m.boss ? " boss" : ""}"><span class="face sf mf" style="${face}"></span><div class="grow">${monInfo(m, w)}</div></div>`;
    }).join("");
    return h;
  }
  // 몬스터 창(사용자 2026-12-03: 사냥터 전장 창 · 출정 창에서 몬스터를 누르면): 카드 그림 + 설명 + 이 전장에서의 실제 능력치(info가 있으면)
  const REAL = [["maxHp", "hp"], ["atk", "atk"], ["def", "def"], ["mat", "mat"], ["mdf", "mdf"], ["spd", "spd"], ["mov", "mov"], ["rng", "rng"], ["crit", "crit"], ["eva", "eva"]];
  function monWin(id, back, info) {
    const SB = window.SMF_B, m = window.SMF.M.BYID[id]; if (!m) return back();
    const u = info ? SB.enemies(info).find((x) => (x.mon || x.id) === id) : null;
    const stats = u ? `<div class="mwstats">${REAL.map(([k, ic]) => `<span><img src="${R.ui("stat", ic)}" alt="" data-tip="${STAT_KO[ic]}">${Math.round(u[k])}</span>`).join("")}</div>` : "";
    V.modal(`<div class="row"><span class="grow sub">${info ? `${info.hard ? "어려움 " : ""}${info.ch}-${info.st} · Lv ${info.lv}` : ""}</span><button class="ibtn" id="mclose"><img src="${R.ui("button", "close")}" alt="" style="width:30px;height:30px"></button></div>
      <div class="mwtop"><img class="mwcard${m.boss ? " boss" : ""}" src="${(R.MONCARD[id] || {}).card || ""}" alt=""><div class="grow">${monInfo(m, chMons(m.ch))}</div></div>${stats}`, (box) => {
      box.classList.add("wbox");
      box.querySelector("#mclose").onclick = back;
      const mo = V.$("modal"); mo.onclick = (e) => { if (e.target === mo) back(); };
    });
  }
  const B_front = () => window.SMF_B.frontCh();
  // 장비 탭(사용자 2026-12-03): 모으기 아님 = 얻었는지 표시 없음. 설명 + 어디서 나오는지. 대장간 / 사냥터
  let igrp = "hunt";
  const HD = (a, b) => (a === b ? a : `${a}<i class="hdv">/${b}</i>`); // 보통 / 어려움 값(어려움 = 빨강)
  const both = (txt) => txt.replace(/\{([^/}]*)\/([^}]*)\}/g, (_, a, b) => HD(a, b));
  // 보통 글과 어려움 글의 숫자만 다르면 "3.3/7.2"로 합침
  const merge = (a, b) => { const na = a.match(/[\d.]+/g) || [], nb = b.match(/[\d.]+/g) || []; let k = 0; return a.replace(/[^\d.]+/g, "") === "" || a.replace(/[\d.]+/g, "#") !== b.replace(/[\d.]+/g, "#") ? a : a.replace(/[\d.]+/g, () => { const r = HD(na[k], nb[k]); k++; return r; }); };
  function huntItems() {
    const rows = [];
    for (const [st, tbl] of [[5, I.DROP5], [10, I.DROP10]]) for (let ch = 1; ch <= 10; ch++) {
      const id = tbl[ch], slot = st === 10 ? "acc" : ch % 2 ? "weapon" : "armor";
      const fixEl = { blackiron: "어둠", hammer: "냉기" }[id], fixLine = { hammer: "phys" }[id], bothA = slot === "armor" && ch >= 8;
      const tN = I.tierOfCh(ch), tH = Math.min(5, I.tierOfCh(ch + 2));
      const mk = (tier, q) => ({ slot, tier, q, id, line: fixLine || "phys", both: bothA, el: fixEl });
      const sN = R.itemStats(mk(tN, 1)), sH = R.itemStats(mk(tH, 2));
      let stats = sN.map((x, i) => merge(x, sH[i] || x));
      if (slot !== "acc" && !fixLine) stats[0] = stats[0].replace(/^(공격|방어|마방)(?!·)/, slot === "weapon" ? "공격/마공" : "방어/마방");
      if (slot === "weapon" && !fixEl) stats.push("속성 공격 하나(무작위)");
      if (slot === "armor" && !fixEl) stats.push(`속성 저항 ${HD("+10", "+20")}(무작위)`);
      rows.push({ ch, st, it: mk(tH, 2), tN, tH, stats, fx: both(R.UNIQ[id][1]) });
    }
    rows.sort((a, b) => a.ch - b.ch || a.st - b.st);
    return rows.map((r) => `<div class="cxit"><img src="${R.itemImg(r.it)}"${R.itemAttr(r.it, "cxi")} alt=""><div class="grow">
      <div><b class="itn q1">${R.UNIQ[r.it.id][0]}</b> <span class="sub">${R.SLOT_NAME[r.it.slot]}</span></div>
      <div class="cxwhere"><span>${r.ch}-${r.st} · ${r.tN}단계</span><span class="hd">어려움 ${r.ch}-${r.st} · ${r.tH}단계</span></div>
      <div class="sub">${r.stats.join(" · ")}</div><div class="fx">${r.fx}</div></div></div>`).join("");
  }
  function smithItems() {
    let h = "";
    for (let t = 1; t <= 5; t++) for (const [slot, line] of [["weapon", "phys"], ["weapon", "mag"], ["armor", "phys"], ["armor", "mag"]]) {
      const it = { slot, tier: t, q: 0, line };
      h += `<div class="cxit"><img src="${R.itemImg(it)}"${R.itemAttr(it, "cxi")} alt=""><div class="grow"><div><b class="itn">${R.itemName(it)}</b> <span class="sub">${t}단계</span></div>
        <div class="cxwhere"><span>대장간 ${R.SMITH_LV[t]} · ${V.resImg("gold")} ${V.fmt(R.PRICE[t])}</span><span>착용 Lv ${R.WEAR_LV[t]}</span></div><div class="sub">${R.itemStats(it).join(" · ")}</div></div></div>`;
    }
    return h;
  }
  let tab = "hero";
  const cv = { all: false, panel: false, f: { cls: [], el: [], star: [], race: [], fac: [] } };
  const unknownCard = (id) => `<div class="card mini unknown ${V.rare(R.BYID[id])}" style="${V.elv(R.BYID[id])}"><img class="art" src="${R.BASE[id].card}" alt="" loading="lazy"><div class="bot"><div class="stars">${"★".repeat(R.BYID[id].star)}</div></div></div>`;
  // 별자리 상생표: 12궁 원, 하나를 누르면 나머지와의 상성(이웃 한 명당 %). 숫자 = 도구/전투/엔진/bonds.js ZODIAC_BY_DIST
  const ZBD = [0, 7, 3, 2, -3, -5, -10];
  let zsel = 0;
  function zodWheel() {
    const pos = (i, r) => { const a = -Math.PI / 2 + (i / 12) * Math.PI * 2; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; };
    const [cx, cy] = pos(zsel, 38);
    let svg = "";
    for (let i = 0; i < 12; i++) {
      if (i === zsel) continue;
      const d = Math.min((i - zsel + 12) % 12, (zsel - i + 12) % 12), v = ZBD[d], [x, y] = pos(i, 38);
      svg += `<line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" class="${v > 0 ? "pos" : "neg"}" stroke-width="${(0.3 + Math.abs(v) * 0.12).toFixed(2)}"/>`;
    }
    let h = `<div class="zwheel"><svg viewBox="0 0 100 100">${svg}</svg>`;
    for (let i = 0; i < 12; i++) {
      const [x, y] = pos(i, 38);
      h += `<button class="zs${i === zsel ? " on" : ""}" data-zs="${i}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%" >${V.signImg(i)}<b>${V.SIGN_NAME[i]}</b></button>`;
    }
    const sg = (v) => `<b class="${v > 0 ? "pos" : "neg"}">${v > 0 ? "+" : ""}${v}%</b>`;
    return h + `</div><div class="zleg">${[1, 2, 3, 4, 5].map((d) => `<span>${d}칸 옆 ${sg(ZBD[d])}</span>`).join("")}<span>반대편 ${sg(ZBD[6])}</span></div>`;
  }
  function codex() {
    const S = ST.S, own = Object.keys(S.codex).length;
    const bonds = T.B.BONDS.map((b) => b.name);
    let h = `<div class="row"><div class="chips grow"><button class="chip${tab === "hero" ? " on" : ""}" data-ct="hero">영웅</button><button class="chip${tab === "bond" ? " on" : ""}" data-ct="bond">결속</button><button class="chip${tab === "item" ? " on" : ""}" data-ct="item">장비</button><button class="chip${tab === "mon" ? " on" : ""}" data-ct="mon">몬스터</button><button class="chip${tab === "zod" ? " on" : ""}" data-ct="zod">별자리</button></div>
      <button class="ibtn" id="cclose"><img src="${R.ui("button", "close")}" alt="" style="width:30px;height:30px"></button></div>`;
    let ids = [];
    if (tab === "hero") {
      ids = R.HEROES.filter((x) => (cv.all || S.heroes[x.id]) && V.matchF(cv.f, x)).sort((a, b) => b.star - a.star || a.name.localeCompare(b.name, "ko")).map((x) => x.id);
      const nf = V.nF(cv.f);
      h += `<div class="htool">
        <div class="chips"><button class="chip${cv.all ? "" : " on"}" data-all="0">가진 영웅</button><button class="chip${cv.all ? " on" : ""}" data-all="1">전체</button></div>
        <button class="ibtn tbtn${cv.panel || nf ? " on" : ""}" id="cfilter"><img src="${R.ui("button", "filter")}" alt="">${nf ? `<b class="dot">${nf}</b>` : ""}</button>
        <span class="grow cnt">${ids.length}</span></div>`;
      if (cv.panel) h += V.filterHtml(cv.f);
      h += `<div class="cards five" id="cgrid">${ids.map((id) => (S.heroes[id] ? V.card(id) : unknownCard(id))).join("")}</div>`;
    } else if (tab === "zod") {
      h += zodWheel();
    } else if (tab === "mon") {
      h += monTab();
    } else if (tab === "item") {
      h += `<div class="chips cxsub">${[["hunt", "사냥터"], ["smith", "대장간"]].map(([k, n]) => `<button class="chip${igrp === k ? " on" : ""}" data-ig="${k}">${n}</button>`).join("")}</div>`;
      h += igrp === "hunt" ? huntItems() : smithItems();
    } else {
      h += `<div class="chips cxsub">${BGRP.map((g) => `<button class="chip${bgrp === g ? " on" : ""}" data-bg="${g}">${g}</button>`).join("")}</div>`;
      h += T.B.BONDS.filter((b) => bgOf(b) === bgrp).map((b) => b.name).map((n) => `<div class="bondrow"><img src="${R.bondIcon(n)}" alt=""><div class="grow"><b>${n}</b><div class="sub">${R.bondText(n)}</div></div></div>`).join("");
    }
    V.modal(h, (box) => {
      box.classList.add("codexbox", "fixh"); // 탭을 바꿔도 창 크기 그대로
      box.querySelectorAll("[data-ct]").forEach((b) => (b.onclick = () => { tab = b.dataset.ct; codex(); }));
      box.querySelector("#cclose").onclick = V.close;
      box.querySelectorAll("[data-bg]").forEach((b) => (b.onclick = () => { bgrp = b.dataset.bg; codex(); }));
      box.querySelectorAll("[data-mch]").forEach((b) => (b.onclick = () => { mch = +b.dataset.mch; codex(); }));
      box.querySelectorAll("[data-ig]").forEach((b) => (b.onclick = () => { igrp = b.dataset.ig; codex(); }));
      box.querySelectorAll("[data-zs]").forEach((b) => (b.onclick = () => { zsel = +b.dataset.zs; codex(); }));
      if (tab !== "hero") return;
      box.querySelectorAll("[data-all]").forEach((b) => (b.onclick = () => { cv.all = b.dataset.all === "1"; codex(); }));
      box.querySelector("#cfilter").onclick = () => { cv.panel = !cv.panel; codex(); };
      V.bindFilter(box, cv.f, codex);
      const mine = ids.filter((id) => S.heroes[id]);
      box.querySelectorAll("#cgrid .card:not(.unknown)").forEach((c) => (c.onclick = () => V.heroDetail(mine, mine.indexOf(c.dataset.id), {
        preview: true, onClose: codex,
        onFac: (fac) => { cv.f.fac = [fac]; cv.panel = true; codex(); },
      })));
    });
  }
  return { codex, monWin };
})());
