// 화면: 영웅(군단 합침, 2026-12-02 사용자) — 1~5군 · 명단 줄(이웃 상성·결속·전투력·비용) · [진형] · 정렬·모아보기·도감 · 작은 카드 5장씩
//   끌어다 놓기: 카드 → 명단 자리(넣기·바꾸기) / 명단 안에서 순서 / 명단 → 목록(빼기). 짧게 누르면 자세히 보기
"use strict";
SMF_V.screens.hero = (() => {
  const R = SMF_R, ST = SMF_S, B = SMF_B, V = SMF_V;
  const { toast, modal, close, card } = V;
  const render = () => V.render();
  const SORTS = [["star", "성급"], ["lv", "레벨"], ["grade", "등급"], ["got", "얻은 순"], ["name", "이름"]];
  const GROUPS = [
    ["cls", Object.entries(R.CLS_KEY).map(([n, k]) => [n, R.ui("class", k)])],
    ["el", Object.entries(R.EL_KEY).map(([n, k]) => [n, R.ui("element", k)])],
    ["star", [1, 2, 3, 4, 5].map((s) => [s, null])],
    ["race", [["인간", "race"], ["엘프", "race"], ["드워프", "race"]]],
  ];
  const view = { sort: "star", desc: true, f: { cls: [], el: [], star: [], race: [], fac: [], si: [], ti: [] }, panel: null, codex: false, q: "" };
  // 모아보기(필터): 영웅 탭 · 도감 · 영웅 고르기 창이 같이 씀. f = { cls, el, star, race, fac, si(별자리), ti(띠) }
  //   소속 · 별자리 · 띠는 많아서 한 번 더 접음(사용자 2026-12-03): 줄 하나 = 접힌 단추 3개, 누르면 그 묶음만 펼침. 접혀 있어도 고른 것은 단추 옆에 보임
  const arr = (f, g) => f[g] || (f[g] = []);
  const matchF = (f, h) => { const z = V.zod(h.id); return (!f.cls.length || f.cls.includes(h.cls)) && (!f.el.length || h.el.some((e) => f.el.includes(e))) &&
    (!f.star.length || f.star.includes(h.star)) && (!f.race.length || f.race.includes(h.race)) && (!f.fac.length || f.fac.includes(h.fac)) &&
    (!arr(f, "si").length || f.si.includes(z.si)) && (!arr(f, "ti").length || f.ti.includes(z.ti)); };
  const match = (h) => matchF(view.f, h);
  const nF = (f) => Object.values(f).reduce((t, a) => t + a.length, 0);
  let fOpen = ""; // 펼친 묶음: "" · fac · si · ti
  const facs = () => Object.keys(R.FAC_KEY).filter((n) => R.HEROES.some((x) => x.fac === n));
  const MORE = () => [
    ["fac", "소속", facs().map((n) => [n, `<img src="${R.ui("faction", R.FAC_KEY[n] || "none")}" alt="">`, n])],
    ["si", "별자리", V.SIGN_NAME.map((n, i) => [i, V.signImg(i), n])],
    ["ti", "띠", V.TTI_NAME.map((n, i) => [i, V.ttiImg(i), n + "띠"])],
  ];
  const fchip = (g, v, lab, name, on) => `<button class="chip ic${on ? " on" : ""}" data-f="${g}" data-v="${v}" data-tip="${name}">${lab}</button>`;
  const filterHtml = (f) => { arr(f, "si"); arr(f, "ti"); const more = MORE(); return `<div class="hpanel">${GROUPS.map(([g, items]) => `<div class="chips">${items.map(([v, img]) => `<button class="chip ic${f[g].includes(v) ? " on" : ""}" data-f="${g}" data-v="${v}">${img === "race" ? V.raceTag(v) : img ? `<img src="${img}" alt="">` : `<span class="stars">${"★".repeat(v)}</span>`}</button>`).join("")}</div>`).join("")}
        <div class="chips fmore">${more.map(([g, n]) => `<button class="chip fold${fOpen === g ? " open" : ""}${f[g].length ? " has" : ""}" data-fo="${g}">${n}${f[g].length ? ` <b>${f[g].length}</b>` : ""} ${fOpen === g ? "▴" : "▾"}</button>`).join("")}</div>
        ${more.map(([g, , items]) => (fOpen === g ? `<div class="chips fsub">${items.map(([v, lab, name]) => fchip(g, v, lab, name, f[g].includes(v))).join("")}</div>` : f[g].length ? `<div class="chips">${items.filter(([v]) => f[g].includes(v)).map(([v, lab, name]) => fchip(g, v, lab, name, true)).join("")}</div>` : "")).join("")}
        ${nF(f) ? `<div style="text-align:right"><button class="ibtn" id="fclear"><img src="${R.ui("button", "close")}" alt="" style="width:28px;height:28px"></button></div>` : ""}</div>`; };
  function bindFilter(v, f, re) {
    v.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => { const g = b.dataset.f, num = ["star", "si", "ti"].includes(g), val = num ? +b.dataset.v : b.dataset.v, a = arr(f, g), k = a.indexOf(val); if (k >= 0) a.splice(k, 1); else { a.push(val); toast(g === "star" ? "★" + val : g === "si" ? V.SIGN_NAME[val] : g === "ti" ? V.TTI_NAME[val] + "띠" : val); } re(); }));
    v.querySelectorAll("[data-fo]").forEach((b) => (b.onclick = () => { fOpen = fOpen === b.dataset.fo ? "" : b.dataset.fo; re(); }));
    const fc = v.querySelector("#fclear"); if (fc) fc.onclick = () => { for (const g in f) f[g] = []; re(); };
  }
  function list() {
    const S = ST.S, H = S.heroes;
    const o = (id) => H[id] || { lv: 0, grade: 0, got: 0 };
    const key = { star: (id) => R.BYID[id].star * 1000 + o(id).lv, lv: (id) => o(id).lv * 10 + o(id).grade, grade: (id) => o(id).grade * 100 + o(id).lv, got: (id) => o(id).got || 0, name: null }[view.sort];
    const q = view.q.trim(), ids = Object.keys(H).filter((id) => match(R.BYID[id]) && (!q || R.BYID[id].name.includes(q)));
    ids.sort(key ? (a, b) => (key(a) - key(b)) * (view.desc ? -1 : 1) || R.BYID[a].name.localeCompare(R.BYID[b].name, "ko") : (a, b) => R.BYID[a].name.localeCompare(R.BYID[b].name, "ko") * (view.desc ? -1 : 1));
    return ids;
  }
  const nFilter = () => nF(view.f);
  const sg = (v) => (v > 0 ? "+" : "") + v;
  const zc = (v) => (v > 0 ? "pos" : v < 0 ? "neg" : "zero");
  function nearBonds(G, on) { // 한 명 더 넣으면 새로 켜지는 결속 → { 이름: [영웅...] }
    const S = ST.S, out = {};
    if (G.ids.length >= R.party(S.b.castle)) return out;
    for (const id of Object.keys(S.heroes)) {
      if (G.ids.includes(id)) continue;
      for (const n of B.teamUnits({ ...G, ids: [...G.ids, id], pos: {} }).A.bondsOn) if (!on.includes(n)) (out[n] = out[n] || []).push(id);
    }
    return out;
  }
  // ---------- 군단(명단 줄) ----------
  let lastBonds = null;
  function legionHtml() {
    const S = ST.S, G = S.legion, n = R.party(S.b.castle), L = G.ids;
    ST.ensurePos(); const sl = ST.ensureSlots(); // 명단 칸(띄엄띄엄 가능)
    const A = B.teamUnits(G).A, on = A.bondsOn, near = nearBonds(G, on);
    const ch = B.frontCh(), cost = B.costOf({ ch, hard: false, tut: false }, G);
    let h = `<div class="row"><div class="chips lgsel grow">${S.legions.map((g, i) => `<button class="chip${i === S.cur ? " on" : ""}" data-lg="${i}"><span class="lgn">${g.name}</span></button>`).join("")}</div><button class="btn sm" id="formation">진형</button></div>`;
    // 명단 줄: 얼굴 · 아래 선 그래프 하나(합계 = 컨디션 + 피로 + 별자리 상생·상극, 명단은 고리로 이어짐 — 빈칸을 사이에 두면 안 이어짐)
    // 명단 = 원형(2026-12-03 사용자): 출정 인원 n칸을 원 위에 같은 간격(위에서 시계 방향, 5명 = 오각형), 가운데 = 고리 그래프
    h += `<div class="roster ring"><svg class="rgraph" viewBox="0 0 100 100"></svg>${L.length > 1 ? `<button class="btn sm zsort" id="zsort">별자리 순서</button>` : ""}<button class="btn sm autob" id="autob">자동 배치</button>`; // 오른쪽 위 구석 = 자동 배치 // 왼쪽 위 구석 = 별자리 순서 맞추기
    for (let i = 0; i < n; i++) {
      const id = L.find((x) => sl[x] === i), a = -Math.PI / 2 + (i / n) * Math.PI * 2, pos = `left:${(50 + RING_R * Math.cos(a)).toFixed(2)}%;top:${(50 + RING_R * Math.sin(a)).toFixed(2)}%`;
      if (!id) { h += `<div class="rm empty" style="${pos}" data-drop="slot" data-i="${i}"><span class="face"></span></div>`; continue; }
      const u = A[L.indexOf(id)], f = S.fat.n[id] || 0, cond = R.condOf(id, ST.dayKey())[1], fat = Math.round((R.fatigueMul(f + 1) - 1) * 100), today = cond + fat, z = u.zodiac || 0;
      h += `<div class="rm" style="${pos}" data-drop="slot" data-i="${i}" data-row="${id}" data-td="${today}" data-zd="${z}" data-tip2="합계 ${sg(today + z)}%&#10;기분 ${sg(cond)}% 컨디션 ${sg(fat)}% 상생 ${sg(z)}%"><span class="face" style="${B.heroFace(id)}"></span></div>`;
    }
    h += `</div>`;
    h += `<div class="sumrow"><button class="btn sm bondbtn" id="bondbtn"><img src="${R.ui("tab", "legion")}" alt="">결속 +${on.length}</button>`;

    h += `<span class="pw"><img src="${R.ui("stat", "atk")}" alt="" data-tip="전투력">${B.powerOf(A).toLocaleString()}</span><span class="grow"></span>${Object.entries(cost).map(([k, v]) => `<span class="cost">${V.resImg(k)}${v}</span>`).join(" ")}<span class="sub">(${ch}장 한 판)</span></div>`;
    lastBonds = { A, on, near };
    return { h, nearSet: new Set(Object.values(near).flat()) };
  }
  function html() {
    const lg = legionHtml(), ids = list(), all = Object.keys(ST.S.heroes).length, L = ST.S.legion.ids;
    let h = lg.h + `<div class="htool">
      <button class="ibtn tbtn${view.panel === "sort" ? " on" : ""}" data-panel="sort"><img src="${R.ui("button", "sort")}" alt=""></button>
      <button class="ibtn tbtn${view.panel === "filter" || nFilter() ? " on" : ""}" data-panel="filter"><img src="${R.ui("button", "filter")}" alt="">${nFilter() ? `<b class="dot">${nFilter()}</b>` : ""}</button>
      <input id="hq" class="grow sq hq" type="search" autocomplete="off" value="${view.q.replace(/"/g, "&quot;")}">
      <span class="cnt">${ids.length}${ids.length !== all ? ` / ${all}` : ""}</span>
      ${Object.keys(ST.S.heroes).some(ST.canGrade) ? `<button class="btn sm" id="gall">모두 등급업</button>` : ""}
      <button class="ibtn tbtn" id="bag"><img src="${R.bagImg}" alt="" data-tip="가방"></button>
      <button class="ibtn tbtn" id="codex"><img src="${R.ui("button", "codex")}" alt=""></button></div>`;
    if (view.panel === "sort") h += `<div class="hpanel chips">${SORTS.map(([k, n]) => `<button class="chip${view.sort === k ? " on" : ""}" data-sort="${k}">${n}${view.sort === k ? (view.desc ? " ▼" : " ▲") : ""}</button>`).join("")}</div>`;
    if (view.panel === "filter") h += filterHtml(view.f);
    return h + `<div class="cards five" id="hgrid" data-drop="out">${ids.map((id) => {
      if (!ST.S.heroes[id]) return `<div class="card mini unknown ${V.rare(R.BYID[id])}" style="${V.elv(R.BYID[id])}" data-id="${id}"><img class="art" src="${R.BASE[id].card}" alt="" loading="lazy"><div class="bot"><div class="stars">${"★".repeat(R.BYID[id].star)}</div></div></div>`;
      const k = L.indexOf(id);
      return card(id, (k >= 0 ? " in" : "") + (lg.nearSet.has(id) ? " nearb" : ""), k >= 0 ? (ST.S.legion.slot || {})[id] + 1 || k + 1 : 0); // 번호 = 명단 칸
    }).join("")}</div>`;
  }
  // ---------- 결속 창: 켜진 결속(효과 · 받는 영웅) · 1명 더면 켜질 결속 ----------
  function bondPopup() {
    const { A, on, near } = lastBonds, G = ST.S.legion;
    const who = (n) => A.map((u, i) => ((u.bondNames || []).includes(n) ? G.ids[i] : null)).filter(Boolean);
    const row = (n, ids, nearMode) => `<div class="bondrow${nearMode ? " near" : ""}"><img src="${R.bondIcon(n)}" alt=""><div class="grow"><b>${n}</b><div class="sub">${R.bondText(n)}</div>
      <div class="faces">${nearMode ? "+1 " : ""}${ids.map((id) => `<span class="face xs2" style="${B.heroFace(id)}" data-tip="${R.BYID[id].name}"></span>`).join("")}</div></div></div>`;
    modal(`<div class="row"><b class="grow">${G.name} 결속 +${on.length}</b><button class="ibtn" id="bclose"><img src="${R.ui("button", "close")}" alt="" style="width:30px;height:30px"></button></div>
      ${on.map((n) => row(n, who(n))).join("") || '<div class="sub">-</div>'}
      ${Object.keys(near).length ? `<h3>1명 더</h3>${Object.entries(near).map(([n, ids]) => row(n, ids, true)).join("")}` : ""}`, (box) => (box.querySelector("#bclose").onclick = close));
  }
  // ---------- 자동 배치 창: 속성 6개 중 여러 개 → [배치] ----------
  function autoWin() {
    const pick = new Set();
    const EL = Object.keys(R.EL_KEY);
    modal(`<div class="row"><b class="grow">자동 배치</b><button class="ibtn" id="aclose"><img src="${R.ui("button", "close")}" alt="" style="width:30px;height:30px"></button></div>
      <div class="aels">${EL.map((e) => `<button class="chip ael" data-el="${e}"><img src="${R.ui("element", R.EL_KEY[e])}" alt="">${e}</button>`).join("")}</div>
      <div class="row" style="justify-content:center;margin-top:12px"><button class="btn big" id="ago" disabled>배치</button></div>`, (box) => {
      box.querySelector("#aclose").onclick = close;
      const go = box.querySelector("#ago");
      box.querySelectorAll(".ael").forEach((b) => (b.onclick = () => { const e = b.dataset.el; pick.has(e) ? pick.delete(e) : pick.add(e); b.classList.toggle("on", pick.has(e)); go.disabled = !pick.size; }));
      go.onclick = () => { if (!pick.size) return; ST.autoLegion([...pick]); close(); render(); };
    });
  }
  // ---------- 자세히 보기 ----------
  //   앞면/뒷면(어디를 눌러도 뒤집힘) · 처음 ↔ 끝 넘기기 · opt.preview(도감에서만) = 레벨 1~30 · 등급 0~5 미리 보기(실제 값은 안 바뀜)
  //   opt.onClose = 닫을 때(도감에서 열면 도감으로), opt.onFac = 소속 문장 눌렀을 때, opt.noLegion = 군단 넣기·빼기 단추 숨김(출정 직전 창에서 열 때, 사용자 2026-12-03)
  let showBack = false; // 뒷면 보기 상태(옆 영웅으로 넘겨도 유지)
  let pv = null; // 미리 보기 { id, lv, grade }
  // 등급업 연출(사용자 2026-12-03): 카드에 빛이 훑고 지나감 + 무엇이 올랐는지 잠깐(등급 · 능력치 · 스킬 칸)
  const SKILL_UP = { 1: "패시브 Lv 1 열림", 2: "액티브 Lv 2", 3: "패시브 Lv 2", 4: "액티브 Lv 3", 5: "패시브 Lv 3" };
  function gradeFx(g) {
    const fl = V.$("modal").querySelector("#flip"); if (!fl) return;
    const gp = (window.HERO_SAVED && HERO_SAVED.std && HERO_SAVED.std.growth && HERO_SAVED.std.growth.gradePct) || 13;
    const n = document.createElement("div"); n.className = "gfx";
    n.innerHTML = `<i class="gsweep"></i><div class="gtxt"><b>${g - 1}등급 → ${g}등급</b><span>능력치 +${gp}%</span><span>${SKILL_UP[g] || ""}</span></div>`;
    fl.appendChild(n); setTimeout(() => n.remove(), 2300);
  }
  function detail(ids, i, opt = {}) {
    const id = ids[i], o = ST.S.heroes[id], need = R.GRADE_COPIES(o.grade), inL = ST.S.legion.ids.includes(id);
    if (!pv || pv.id !== id) pv = { id, lv: o.lv, grade: o.grade };
    const pgems = (g) => `<span class="gems">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= g ? "on" : ""}" data-g="${k}"></i>`).join("")}</span>`;
    const shut = () => { pv = null; document.onkeydown = null; (opt.onClose || close)(); };
    modal(`<div class="viewer">
      <button class="nav prev" ${ids.length > 1 ? "" : "disabled"}></button>
      <div class="flip${showBack ? " back" : ""}" id="flip"><div class="flip-in"></div></div>
      <button class="nav next" ${ids.length > 1 ? "" : "disabled"}></button></div>
      <div class="pvbar"${opt.preview ? "" : ' style="display:none"'}><span class="pvlv"></span><input type="range" min="1" max="30" step="1" id="pvlv"><span id="pvg"></span><button class="ibtn pvreset" id="pvreset" data-tip="지금 값">↺</button></div>
      <div class="vbar"><span class="sub">${i + 1} / ${ids.length}</span>
      <button class="btn flipbtn" id="flipbtn">${showBack ? "앞면 보기" : "뒷면 보기"}</button>
      ${opt.noLegion ? "" : `<button class="btn" id="inout">${ST.S.legion.name} ${inL ? "빼기" : "넣기"}</button>`}
      <button class="btn" id="gup" ${o.grade < 5 && o.copies >= need ? "" : "disabled"}><img src="${R.ui("button", "gradeup")}" alt=""></button>
      <button class="ibtn" id="vclose"><img src="${R.ui("button", "close")}" alt="" style="width:32px;height:32px"></button></div>`, (box) => {
      box.classList.add("vbox");
      const fl = box.querySelector("#flip"), fin = fl.querySelector(".flip-in"), fb = box.querySelector("#flipbtn"), rg = box.querySelector("#pvlv");
      const paint = () => { // 미리 보기 값으로 카드 다시 그리기
        const same = pv.lv === o.lv && pv.grade === o.grade, ov = same ? null : { lv: pv.lv, grade: pv.grade }, u = V.unitOf(id, ov);
        fin.innerHTML = V.front(id, u, ov) + V.back(id, u, ov);
        box.querySelector(".pvlv").textContent = "Lv " + pv.lv; rg.value = pv.lv;
        box.querySelector("#pvg").innerHTML = pgems(pv.grade);
        box.querySelector("#pvreset").classList.toggle("on", !same);
        box.querySelectorAll("#pvg [data-g]").forEach((g) => (g.onclick = () => { const k = +g.dataset.g; pv.grade = pv.grade === k ? k - 1 : k; paint(); }));
        if (!opt.preview) box.querySelectorAll("[data-eq]:not(.lock)").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); V.gearPick(id, b.dataset.eq, () => { detail(ids, i, opt); render(); }); })); // 장비 칸 → 고르기 창
        box.querySelector(".face-front .tr").onclick = (e) => { e.stopPropagation(); const fac = R.BYID[id].fac; pv = null; if (opt.onFac) opt.onFac(fac); else { view.f.fac = [fac]; close(); render(); toast(fac); } }; // 소속 모아보기
      };
      paint();
      rg.oninput = () => { pv.lv = +rg.value; paint(); };
      box.querySelector("#pvreset").onclick = () => { pv.lv = o.lv; pv.grade = o.grade; paint(); };
      const flip = () => { showBack = !showBack; fl.classList.toggle("back", showBack); fb.textContent = showBack ? "앞면 보기" : "뒷면 보기"; };
      fl.onclick = flip; fb.onclick = flip; // 어디를 눌러도 뒤집힘(글 내리기·꾹 누르기는 클릭이 안 생김)
      const go = (d) => { if (ids.length > 1) detail(ids, (i + d + ids.length) % ids.length, opt); }; // 처음 ↔ 끝 이어짐
      box.querySelector(".prev").onclick = () => go(-1); box.querySelector(".next").onclick = () => go(1);
      box.querySelector("#vclose").onclick = shut;
      const mo = V.$("modal"); mo.onclick = (e) => { if (e.target === mo) shut(); }; // 바깥을 눌러도 X와 같게(도감에서 열면 도감으로)
      const io = box.querySelector("#inout"); if (io) io.onclick = () => { if (inL) ST.removeFrom(id); else if (!ST.toggleLegion(id)) { toast("출정 인원이 꽉 찼어요"); return; } pv = null; detail(ids, i, opt); render(); };
      box.querySelector("#gup").onclick = () => { if (ST.gradeUp(id)) { pv = null; detail(ids, i, opt); render(); gradeFx(ST.S.heroes[id].grade); } };
      let sx = null; // 밀어서 넘기기
      fl.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
      fl.addEventListener("touchend", (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) { e.preventDefault(); go(dx < 0 ? 1 : -1); } });
      document.onkeydown = (e) => { if (e.target.tagName === "INPUT") return; if (!V.$("modal").classList.contains("hide")) { if (e.key === "ArrowLeft") go(-1); if (e.key === "ArrowRight") go(1); } };
    });
  }
  // 도감·다른 화면에서 여는 자세히 보기
  V.heroDetail = (ids, i, opt) => { showBack = false; pv = null; detail(ids.slice(), Math.max(0, i), opt); }; // 복사(군단 명단 배열을 그대로 받으면 '빼기' 뒤 넘길 때 칸이 어긋남)
  Object.assign(V, { filterHtml, bindFilter, matchF, nF });
  // 명단 아래 이어진 선 그래프(사용자: 누가 높고 낮은지 한눈에) — 선 하나 = 합계(컨디션 + 피로 + 별자리), 0 위 빨강 · 아래 파랑 면, 높이는 가장 큰 값에 맞춤
  //   원형: 기준 다각형(0%) 바깥 = 빨강, 안쪽 = 파랑. 칸 n개 각도 그대로(빈칸·잠긴 칸은 0으로 두지 않고 건너뜀)
  const RING_R = 41; // 토큰 원 반지름(%, 상자 = 정사각형)
  function drawGraph(v) {
    const ro = v.querySelector(".roster.ring"), svg = ro && ro.querySelector(".rgraph"); if (!svg) return;
    const els = [...ro.querySelectorAll(".rm")], n = els.length, R0 = 17, RMAX = 30; // 0선 반지름 · 가장 큰 값 반지름(%)
    const pts = els.map((el, i) => ({ a: -Math.PI / 2 + (i / n) * Math.PI * 2, v: el.dataset.row ? +el.dataset.td + +el.dataset.zd : null, tip: el.dataset.tip2 })).filter((p) => p.v != null);
    const TOP = 25, LOW = -30, RMIN = 3; // 눈금 고정(2026-12-03 사용자: 자리를 바꿔도 다른 영웅 그래프가 출렁이지 않게). +25% = 바깥 끝, −30% 아래는 안쪽 끝에 붙임
    const rad = (val) => val >= 0 ? R0 + Math.min(val, TOP) / TOP * (RMAX - R0) : R0 - Math.min(-val, -LOW) / -LOW * (R0 - RMIN);
    const xy = (a, r) => `${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`;
    const base = Array.from({ length: n }, (_, i) => xy(-Math.PI / 2 + (i / n) * Math.PI * 2, R0)).join(" ");
    let g = `<defs><mask id="rgOut"><rect x="0" y="0" width="100" height="100" fill="#fff"/><polygon points="${base}" fill="#000"/></mask></defs>`;
    g += Array.from({ length: n }, (_, i) => `<line class="sp" x1="50" y1="50" x2="${xy(-Math.PI / 2 + (i / n) * Math.PI * 2, RMAX + 2).split(",").join('" y2="')}"/>`).join("");
    g += `<polygon class="z0" points="${base}"/>`;
    if (pts.length > 2) {
      const line = pts.map((p) => xy(p.a, rad(p.v))).join(" ");
      // 빨강 = 값 선이 0선 밖으로 나간 부분, 파랑 = 0선 안에서 값 선이 못 미친 부분
      g += `<mask id="rgDn"><polygon points="${base}" fill="#fff"/><polygon points="${line}" fill="#000"/></mask>`;
      g += `<polygon class="aup" mask="url(#rgOut)" points="${line}"/><polygon class="adn" mask="url(#rgDn)" points="${base}"/><polygon class="ln" points="${line}"/>`;
    } else if (pts.length === 2) g += `<polyline class="ln" points="${pts.map((p) => xy(p.a, rad(p.v))).join(" ")}"/>`;
    g += pts.map((p) => { const [x, y] = xy(p.a, rad(p.v)).split(","); return `<circle class="${p.v >= 0 ? "up" : "dn"}" cx="${x}" cy="${y}" r="1.8" data-tip="${p.tip}"/>`; }).join("");
    svg.innerHTML = g;
  }
  function bind(v) {
    const S = ST.S, G = S.legion;
    requestAnimationFrame(() => drawGraph(v));
    // 군단 버튼: 누르면 고르기, 꾹 누르면(0.5초) 이름 바꾸기
    v.querySelectorAll("[data-lg]").forEach((b) => {
      const i = +b.dataset.lg; let t = null, long = false;
      const stop = () => clearTimeout(t);
      b.onpointerdown = () => { long = false; stop(); t = setTimeout(() => { long = true; const g = S.legions[i], nm = prompt("군단 이름", g.name); if (nm && nm.trim()) { g.name = nm.trim().slice(0, 8); ST.save(); render(); } }, 500); };
      b.onpointerup = b.onpointerleave = b.onpointercancel = stop;
      b.oncontextmenu = (e) => e.preventDefault();
      b.onclick = () => { if (long) { long = false; return; } S.cur = i; ST.save(); render(); };
    });
    v.querySelector("#formation").onclick = () => V.formation(render);
    v.querySelectorAll("[data-panel]").forEach((b) => (b.onclick = () => { view.panel = view.panel === b.dataset.panel ? null : b.dataset.panel; render(); }));
    v.querySelectorAll("[data-sort]").forEach((b) => (b.onclick = () => { if (view.sort === b.dataset.sort) view.desc = !view.desc; else { view.sort = b.dataset.sort; view.desc = b.dataset.sort !== "name"; } render(); }));
    bindFilter(v, view.f, render);
    v.querySelector("#codex").onclick = () => V.codex();
    // 이름 검색: 다시 그리지 않고 카드만 숨김(한글 입력이 끊기지 않게)
    const hq = v.querySelector("#hq"), all = Object.keys(S.heroes).length;
    hq.oninput = () => {
      view.q = hq.value; const q = view.q.trim(); let n = 0;
      v.querySelectorAll("#hgrid .card").forEach((c) => { const ok = !q || R.BYID[c.dataset.id].name.includes(q); c.style.display = ok ? "" : "none"; if (ok && S.heroes[c.dataset.id]) n++; });
      const shown = list().length; v.querySelector(".htool .cnt").textContent = shown + (shown !== all ? ` / ${all}` : "");
    };
    v.querySelector("#bag").onclick = () => V.bag();
    const ga = v.querySelector("#gall"); if (ga) ga.onclick = () => { const k = ST.gradeAll(); if (k) toast(`${k}명 등급업`); render(); };
    v.querySelector("#autob").onclick = () => autoWin();
    const zs = v.querySelector("#zsort"); if (zs) zs.onclick = () => { ST.zodiacSort(); render(); };
    v.querySelector("#bondbtn").onclick = () => bondPopup();
    const ids = list().filter((id) => S.heroes[id]);
    const open = (id) => { showBack = false; pv = null; const k = ids.indexOf(id); detail(k >= 0 ? ids : [id], Math.max(0, k)); };
    const drop = (p, t) => {
      const slot = t && t.closest("[data-drop=slot]"), out = t && t.closest("[data-drop=out]");
      if (slot) { if (!ST.placeAt(p.id, +slot.dataset.i)) toast("출정 인원이 꽉 찼어요"); }
      else if (out && p.from === "row") ST.removeFrom(p.id);
      render();
    };
    V.drag(v, "#hgrid .card:not(.unknown)", { payload: (el) => ({ id: el.dataset.id, from: "grid" }), ghost: (el) => `<span class="face" style="${B.heroFace(el.dataset.id)}"></span>`, drop, tap: (el) => open(el.dataset.id) });
    V.drag(v, ".roster [data-row]", { payload: (el) => ({ id: el.dataset.row, from: "row" }), ghost: (el) => `<span class="face" style="${B.heroFace(el.dataset.row)}"></span>`, drop, tap: (el) => open(el.dataset.row) });
  }
  return { html, bind };
})();
