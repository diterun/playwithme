// 튜토리얼 · 이야기 장면(사용자 2026-12-03) — 대사 = js/data/story.js(사용자가 고침)
//   처음 튜토리얼(S.tut 0 → 1 → 2): 할 일 순서(마을 앞 전투 → 주점 10번 → 군단에 넣기 → 1-1 → 영주성 올리기 → 모두 받기)
//     화면 상태를 보고 지금 누를 곳을 가리키고, 그 곳 말고는 막음(가리킬 곳이 화면에 없으면 막지 않음 = 길을 잃어도 갇히지 않음)
//   튜토리얼 뒤: 처음 만날 때 한 번씩 짧은 장면(c_…), 장 이야기(chN_in · chN_boss), 어려움(hN_in · hN_boss)
//   본 장면 = S.story[이름] = 1
"use strict";
Object.assign(SMF_V, (() => {
  const R = SMF_R, ST = SMF_S, B = SMF_B, V = SMF_V;
  const D = () => window.SMF_STORY || {};
  const q = (s) => document.querySelector(s);
  const modalOpen = () => !V.$("modal").classList.contains("hide");
  const mbox = (s) => (modalOpen() ? V.$("modal").querySelector(s) : null);
  const inBattle = () => !!document.getElementById("battle");
  const cleared = (ch, st) => ((ST.S.prog[ch] || {}).st || 0) >= st;
  const seen = (k) => !!ST.S.story[k];
  const lines = (k) => (Array.isArray(D()[k]) ? D()[k] : []);
  const TAB = (t) => `#tabs [data-t="${t}"]`;
  const CLOSE = ["#wclose", "#vclose", "#ok"]; // 엉뚱한 창이 열려 있으면 닫기 단추를 가리킴

  // ---------- 처음 튜토리얼: 지금 할 일 → { say: [장면…], point: 선택자, end } ----------
  function core() {
    const S = ST.S;
    if (inBattle()) return null;
    if (mbox(".pulls") || mbox("#pok") || mbox("#pall")) return null; // 뽑기 연출 중엔 그대로
    if (S.tut < 1) { // 마을 앞 전투
      if (mbox(".sortbox")) return { say: ["intro", "t_sortie"], point: "#go" };
      if (modalOpen()) return null;
      return { say: ["intro", "t_stage"], point: '[data-stage="0-0"]' };
    }
    const nHero = Object.keys(S.heroes).length;
    const other = () => { const c = CLOSE.find((s) => mbox(s)); return c ? { point: c } : null; };
    if (nHero <= 4) { // 주점 10번
      if (mbox('[data-pull="10"]')) return { say: ["t_win", "t_tavern", "t_pull"], point: '[data-pull="10"]' };
      if (modalOpen()) return other();
      return V.tab === "domain" ? { say: ["t_win", "t_tavern"], point: '[data-b="tavern"]' } : { say: ["t_win"], point: TAB("domain") };
    }
    const went11 = cleared(1, 1) || S.story.fought11; // 1-1을 한 번 싸웠으면 1군 채우기 단계는 끝(영주성을 올려 빈자리가 생겨도 되돌아가지 않게)
    if (!went11 && S.legions[0].ids.length < Math.min(R.party(S.b.castle), nHero)) { // 새 동료를 1군에(지금 고른 군단이 아니라 1군 기준 — 2군을 눌러도 앞 단계로 돌아가지 않게)
      if (S.cur !== 0) { if (modalOpen()) return other(); return V.tab === "hero" ? { say: ["t_pick1"], point: '[data-lg="0"]' } : { say: ["t_join"], point: TAB("hero") }; } // 다른 군단을 골랐으면 1군부터
      const io = mbox("#inout");
      if (io && io.textContent.includes("넣기")) return { say: ["t_join", "t_inout"], point: "#inout" };
      if (modalOpen()) return other();
      return V.tab === "hero" ? { say: ["t_join", "t_card"], point: "#hgrid .card:not(.in):not(.unknown)", free: true } : { say: ["t_join"], point: TAB("hero") };
    }
    const lost = !cleared(1, 1) && S.story.fought11; // 1-1에서 졌어도 다음으로(사용자 2026-12-03)
    if (!cleared(1, 1) && !lost) { // 1장 1전장
      if (mbox(".sortbox")) return S.cur === 0 && S.legion.ids.length ? { say: ["t_field", "t_sortie2"], point: "#go", free: true } : { say: ["t_field", "t_sortie2", "t_pick1"], point: '[data-slg="0"]', free: true }; // 빈 군단을 고르면 1군 단추를 가리킴 // free = 막지 않음(대사대로 얼굴 끌기·적 얼굴 누르기를 해 볼 수 있게)
      if (mbox("#mclose") || (mbox("#vclose") && !mbox("#inout"))) return null; // 출정 창에서 연 몬스터 창·카드(군단 단추 없음) = 그대로 두기(닫으면 출정 창으로)
      if (modalOpen()) return other();
      if (V.tab !== "hunt") return { say: ["t_field"], point: TAB("hunt") };
      if (!V.hunt.ch) return { say: ["t_field"], point: '.chbtn[data-ch="1"]' };
      return V.hunt.ch === 1 ? { say: ["t_field", "ch1_in"], point: '.hnode[data-st="1"]' } : { point: "#hback" };
    }
    if (S.b.castle < 2) { // 영주성 올리기(1-1에서 졌으면 한 마디 먼저)
      const c0 = lost ? ["t_lose", "t_castle"] : ["t_castle"];
      if (mbox('[data-upk="castle"]')) return { say: [...c0, "t_castle_up"], point: '[data-upk="castle"]' };
      if (modalOpen()) return other();
      return V.tab === "domain" ? { say: c0, point: '[data-b="castle"]' } : { say: c0, point: TAB("domain") };
    }
    if (!S.story.collected) { // 모두 받기
      if (modalOpen()) return other();
      return V.tab === "domain" ? { say: ["t_collect"], point: "#collect" } : { say: ["t_collect"], point: TAB("domain") };
    }
    if (modalOpen()) return null;
    return { say: ["t_end"], end: true };
  }

  // ---------- 튜토리얼 뒤: 처음 만날 때 한 번 [장면, 언제, 가리킬 곳] ----------
  const calm = () => !modalOpen() && !inBattle();
  const CTX = [
    ["c_brew", () => V.tab === "domain" && calm() && cleared(1, 2), '[data-b="brew"]'],
    ["c_ring", () => V.tab === "hero" && calm(), ".roster"],
    ["c_condition", () => V.tab === "hero" && calm() && ST.S.firstDay && ST.S.firstDay !== ST.dayKey(), null],
    ["c_formation", () => V.tab === "hero" && calm() && cleared(1, 3), "#formation"],
    ["c_smith", () => V.tab === "domain" && calm() && cleared(1, 4), '[data-b="smith"]'],
    ["c_bag", () => V.tab === "hero" && calm() && ST.S.inv.length > 0, "#bag"],
    ["c_sanct", () => V.tab === "domain" && calm() && cleared(1, 6), '[data-b="sanct"]'],
    ["c_store", () => V.tab === "domain" && calm() && ["빵", "철", "마나석"].some((r) => ST.S.res[r] >= R.storeCap(ST.S.b.store)), '[data-b="store"]'],
    ["c_exch", () => V.tab === "domain" && calm() && Object.values(ST.S.shards || {}).some((n) => n >= 1), '[data-b="exch"]'],
    ["c_grade", () => { const g = mbox("#gup"); return g && !g.disabled; }, "#gup"],
    ["c_fatigue", () => V.tab === "hunt" && calm() && Object.values((ST.S.fat || {}).n || {}).some((n) => n >= 10), null],
    ["c_quick", () => { const b = mbox("#quick"); return b && !b.disabled; }, "#quick"],
    ["c_hard", () => V.tab === "hunt" && calm() && !!q("#hardt"), "#hardt"],
    ["c_codex", () => V.tab === "hero" && calm() && Object.keys(ST.S.heroes).length >= 15, "#codex"],
  ];
  function story() { // 장 이야기: 지도에 처음 들어갈 때 · 우두머리를 처음 이긴 뒤(창이 다 닫히면)
    const S = ST.S;
    if (!calm()) return null;
    for (let c = 1; c <= 10; c++) {
      if (cleared(c, 10) && !seen(`ch${c}_boss`)) return `ch${c}_boss`;
      if (((S.hardProg[c] || {}).st || 0) >= 10 && !seen(`h${c}_boss`)) return `h${c}_boss`;
    }
    if (V.tab === "hunt" && V.hunt.ch && q(".hmap")) { const c = V.hunt.ch, k = q(".hmap.hardm") ? `h${c}_in` : `ch${c}_in`; if (!seen(k)) return k; }
    return null;
  }

  // ---------- 그리기: 가림막(가리키는 곳만 구멍) · 고리 · 대사 상자 ----------
  let root = null, talk = null; // talk = { list: [[누가, 말]…], i, keys, point, end, ctx }
  function el() {
    if (root) return root;
    root = document.createElement("div"); root.id = "tutor";
    root.innerHTML = `<div class="tsh"></div><div class="tsh"></div><div class="tsh"></div><div class="tsh"></div><div class="tring"></div><div class="tcatch"></div><div class="tbox"><span class="tface"></span><div class="tw"><b class="tname"></b><div class="ttext"></div></div><i class="tnext">▼</i><button class="tskip">건너뛰기</button></div>`;
    document.body.appendChild(root);
    root.querySelector(".tcatch").onclick = next;
    root.querySelector(".tbox").onclick = (e) => { if (talk) { e.stopPropagation(); next(); } };
    root.querySelector(".tskip").onclick = (e) => { e.stopPropagation(); askSkip(); }; // 프롤로그(처음 튜토리얼) 통째로 건너뛰기 — 묻고 나서(사용자 2026-12-03)
    return root;
  }
  const portrait = (name) => {
    if (!name) return "";
    const k = (D().KEEPERS || {})[name]; if (k) return `background-image:url(img/village/keeper_${k}.jpg);background-size:cover;background-position:50% 22%`;
    const id = R.heroByName(name); if (id) return B.heroFace(id);
    const m = ((window.SMF.M || {}).MONSTERS || []).find((x) => x.name === name); if (m) return B.monFace(m.id);
    return "";
  };
  function draw(rect, line, mode) { // mode: "talk"(어디를 눌러도 다음) | "point"(구멍만 눌림) | "hide"
    const r = el(), sh = r.querySelectorAll(".tsh"), ring = r.querySelector(".tring"), box = r.querySelector(".tbox"), ca = r.querySelector(".tcatch");
    if (mode === "hide") { r.classList.add("off"); return; }
    r.classList.remove("off");
    const W = innerWidth, H = innerHeight, p = 4;
    const [x0, y0, x1, y1] = rect ? [rect.left - p, rect.top - p, rect.right + p, rect.bottom + p] : [W / 2, H / 2, W / 2, H / 2];
    const set = (n, l, t, w, h) => (n.style.cssText = `left:${l}px;top:${t}px;width:${Math.max(0, w)}px;height:${Math.max(0, h)}px`);
    set(sh[0], 0, 0, W, y0); set(sh[1], 0, y1, W, H - y1); set(sh[2], 0, y0, x0, y1 - y0); set(sh[3], x1, y0, W - x1, y1 - y0);
    sh.forEach((n) => (n.style.display = (rect && mode !== "free") || mode === "talk" ? "" : "none")); // free = 고리만, 화면은 다 눌림
    ring.style.display = rect ? "" : "none"; if (rect) set(ring, x0, y0, x1 - x0, y1 - y0);
    ca.style.display = mode === "talk" ? "" : "none";
    if (!line) { box.style.display = "none"; return; }
    box.style.display = "";
    const pf = portrait(line[0]), f = box.querySelector(".tface");
    f.style.cssText = pf; f.style.display = pf ? "" : "none";
    box.querySelector(".tname").textContent = line[0] || ""; box.querySelector(".tname").style.display = line[0] ? "" : "none";
    box.querySelector(".ttext").textContent = line[1] || "";
    box.querySelector(".tnext").style.display = mode === "talk" ? "" : "none";
    box.querySelector(".tskip").style.display = ST.S.tut < 2 ? "" : "none"; // 처음 튜토리얼 동안만
    box.style.pointerEvents = mode === "free" ? "none" : ""; // free일 때 대사 상자 밑도 눌리게
    box.classList.toggle("top", !!rect && (y0 + y1) / 2 > H * 0.55); // 가리키는 곳이 아래면 대사는 위로
  }
  const vis = (s) => { // 가리킬 곳의 자리(화면 밖이면 그쪽으로 스크롤)
    const e = s && q(s); if (!e) return null;
    let r = e.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return null;
    if (r.top < 0 || r.bottom > innerHeight) { e.scrollIntoView({ block: "center" }); r = e.getBoundingClientRect(); }
    return r.bottom > 0 && r.top < innerHeight ? r : null;
  };

  // ---------- 프롤로그 건너뛰기: 묻기 → 처음 튜토리얼 끝(장면은 본 것으로, 주점 10번 등은 안 한 채 그대로) ----------
  function askSkip() {
    const r = el(); if (r.querySelector(".tconfirm")) return;
    const d = document.createElement("div"); d.className = "tconfirm";
    d.innerHTML = `<div class="qbox"><p>모든 프롤로그를 스킵하시겠습니까?</p><div class="qrow"><button class="btn" id="tsy">예</button><button class="btn" id="tsn">아니오</button></div></div>`;
    r.appendChild(d);
    d.onclick = (e) => e.stopPropagation();
    d.querySelector("#tsn").onclick = () => d.remove();
    d.querySelector("#tsy").onclick = () => {
      d.remove(); talk = null;
      const S = ST.S;
      for (const k of Object.keys(D())) if (k === "intro" || k.startsWith("t_")) S.story[k] = 1;
      S.story.collected = 1; S.tut = 2; S.firstDay = ST.dayKey();
      ST.save(); V.render(); tick();
    };
  }
  // ---------- 진행 ----------
  function next() {
    if (!talk) return;
    talk.i++;
    if (talk.i >= talk.list.length) {
      talk.keys.forEach((k) => (ST.S.story[k] = 1));
      const t = talk; talk = null;
      if (t.end) { ST.S.tut = 2; ST.S.firstDay = ST.dayKey(); }
      ST.save(); if (t.end) V.render();
    }
    tick();
  }
  function start(keys, extra) {
    const list = keys.flatMap((k) => lines(k));
    talk = { list, i: 0, keys, ...extra };
    if (!list.length) { talk.i = -1; next(); return true; }
    return false;
  }
  function tick() {
    const S = ST.S; if (!S || S.story.__off) return draw(null, null, "hide");
    if (!S.storyV) { if (S.tut >= 1 && cleared(1, 1)) { S.tut = 2; seeAll(S); } S.storyV = 1; ST.save(); } // 옛 저장·1년 계정 = 튜토리얼 끝, 장면은 본 것으로
    if (talk) { const r = vis(talk.point); return draw(r, talk.list[talk.i], "talk"); }
    // 처음 튜토리얼
    if (S.tut < 2) {
      const g = core();
      if (!g) return draw(null, null, "hide");
      const fresh = (g.say || []).filter((k) => !seen(k));
      if (fresh.length) { start(fresh, { point: g.point, end: g.end }); if (talk) return tick(); }
      else if (g.end) { start(["t_end"], { end: true }); if (talk) return tick(); }
      const r = vis(g.point); el().dataset.pt = g.point || ""; // dataset.pt = 시험용(지금 가리키는 곳)
      if (!r) return draw(null, null, "hide"); // 가리킬 곳이 없으면 막지 않음
      const last = (g.say || []).map((k) => lines(k)).filter((l) => l.length).pop();
      return draw(r, last ? last[last.length - 1] : null, g.free ? "free" : "point");
    }
    // 튜토리얼 뒤
    const sk = story(); if (sk) { start([sk], {}); if (talk) return tick(); }
    for (const [k, when, pt] of CTX) if (!seen(k) && when()) { start([k], { point: pt }); if (talk) return tick(); break; }
    draw(null, null, "hide");
  }
  // 모두 받기를 누른 것 = 튜토리얼 마지막 할 일
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("#collect") && ST.S.tut < 2) { ST.S.story.collected = 1; ST.save(); } setTimeout(tick, 80); }, true);
  setInterval(tick, 250);
  // 본 것으로 치기(시험 계정·옛 저장): 대사집의 모든 장면
  // 장 이야기는 이미 지나간 것만(들어간 장 = chN_in, 우두머리 이긴 장 = chN_boss, 어려움도 같음) — 앞으로 갈 장의 이야기는 그대로 남김
  const seeAll = (S) => {
    for (const k of Object.keys(D())) {
      if (!Array.isArray(D()[k])) continue;
      const m = k.match(/^(ch|h)(\d+)_(in|boss)$/);
      if (!m) { S.story[k] = 1; continue; }
      const P = m[1] === "ch" ? S.prog : S.hardProg, st = (P[+m[2]] || {}).st || 0;
      if (m[3] === "in" ? st >= 1 : st >= 10) S.story[k] = 1;
    }
    S.story.collected = 1;
  };
  return { tutor: { tick, seeAll } };
})());
