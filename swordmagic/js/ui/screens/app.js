// 화면: 그리기 — 아래 탭 · 지금 탭 화면 · 탭 바꾸기
"use strict";
Object.assign(SMF_V, (() => {
  const R = SMF_R, ST = SMF_S, V = SMF_V;
  const TABS = [["hero", "영웅"], ["domain", "영지"], ["hunt", "사냥터"]]; // 2026-12-02 군단을 영웅 탭에 합침
  function tabs() {
    const el = V.$("tabs");
    el.innerHTML = TABS.map(([k, n]) => `<button data-t="${k}" class="${V.tab === k ? "on" : ""}${ST.S.tut < 1 && k !== "hunt" ? " lock" : ""}"><img src="${R.ui("tab", k)}" alt="">${n}</button>`).join("");
    el.querySelectorAll("button").forEach((b) => (b.onclick = () => { if (b.dataset.t === "hunt" && V.tab === "hunt" && V.hunt.ch) return V.screens.hunt.toList(); go(b.dataset.t); })); // 사냥터 탭을 또 누르면 장 목록
  }
  function render() {
    if (ST.S.tut < 1) V.tab = "hunt"; // 튜토리얼 전투 전에는 사냥터만
    V.bar(); tabs();
    if (!V.screens[V.tab]) V.tab = "hero";
    const sc = V.screens[V.tab], v = V.$("view");
    v.className = ""; v.innerHTML = sc.html(); sc.bind(v);
  }
  function go(t) { V.tab = t; render(); }
  return { render, go };
})());
