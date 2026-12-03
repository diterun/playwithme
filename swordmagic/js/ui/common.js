// 화면 공통: 글자·숫자 · 자원 그림 · 알림 · 창 · 자원 줄 · 영웅 카드 · 이야기 장면
"use strict";
window.SMF_V = (() => {
  const R = SMF_R, ST = SMF_S;
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Math.floor(n).toLocaleString();
  const resImg = (k) => `<img class="ri" src="${R.ui("resource", R.RES_ICON[k])}" alt="">`;
  const costHtml = (c) => Object.entries(c).map(([k, v]) => `<span class="cost${ST.S.res[k] < v ? " no" : ""}">${resImg(k)}${fmt(v)}</span>`).join(" ");
  function toast(t) { const e = $("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), 1600); }
  let tipOff = () => {}; // 말풍선 닫기(아래 말풍선 코드가 채움)
  function modal(html, onMount) { tipOff(); const m = $("modal"); m.innerHTML = `<div class="box">${html}</div>`; m.classList.remove("hide"); m.onclick = (e) => { if (e.target === m) close(); }; if (onMount) onMount(m.firstChild); }
  const tipAttr = (t) => String(t).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/\n/g, "&#10;"); // 말풍선 글을 속성 값으로
  function close() { tipOff(); $("modal").classList.add("hide"); $("modal").innerHTML = ""; }
  function bar() { ST.accrue(); $("res").innerHTML = R.RES.map((k) => `<span class="r">${resImg(k)}${fmt(ST.S.res[k])}</span>`).join("") + (SMF_V.GEAR ? `<button class="ibtn" id="setbtn"><img src="${SMF_V.GEAR}" alt=""></button>` : ""); }
  function story(key, lines, after) {
    if (ST.S.story[key]) { if (after) after(); return; }
    modal(`<div class="story">${lines.join("<br>")}</div><div style="text-align:right;margin-top:10px"><button class="btn" id="ok">확인</button></div>`, (box) => (box.querySelector("#ok").onclick = () => { ST.S.story[key] = 1; ST.save(); close(); if (after) after(); }));
  }
  // 종족 명패(사용자 2026-12-02: 그림 말고 글자, 약간 꾸며서)
  const RACE_CLS = { 인간: "human", 엘프: "elf", 드워프: "dwarf" };
  const raceTag = (r) => `<span class="race-tag ${RACE_CLS[r] || "human"}">${r}</span>`;
  // 8×6 판: toks = [{ x, y(0~5, 0 = 앞줄), face, id, sel }], front = 앞줄을 위에(true)/아래에
  function board(toks, opt = {}) {
    let h = `<div class="fboard${opt.cls ? " " + opt.cls : ""}">`;
    for (let r = 0; r < 6; r++) for (let x = 0; x < 8; x++) {
      const y = opt.front === "down" ? 5 - r : r, t = toks.find((k) => k.x === x && k.y === y);
      h += `<div class="fc" data-x="${x}" data-y="${y}">${t ? `<span class="face${t.sel ? " sel" : ""}" data-id="${t.id || ""}" style="${t.face}"${t.tip ? ` data-tip="${t.tip}"` : ""}></span>${t.cls ? `<img class="cb" src="${R.ui("class", R.CLS_KEY[t.cls])}" alt="">` : ""}${(t.el || []).slice(0, 2).map((e, k) => `<img class="eb eb${k}" src="${R.ui("element", R.EL_KEY[e])}" alt="">`).join("")}` : ""}</div>`; // tip = 말풍선(진형 창: 이름·전투력)
    }
    return h + "</div>";
  }
  // 아이콘 이름 말풍선: 컴퓨터 = 마우스를 올리면, 폰 = 꾹 누르면(0.4초, 손을 떼도 버튼은 안 눌림)
  const tipEl = document.createElement("div"); tipEl.id = "tip"; document.body.appendChild(tipEl);
  const tipTarget = (el) => (el && el.closest ? el.closest("[data-tip]") || (el.tagName === "IMG" ? el : null) : null);
  const nameOf = (el) => { const t = tipTarget(el); return t ? t.dataset.tip || (t.tagName === "IMG" ? R.iconName(t.getAttribute("src")) : null) : null; };
  function showTip(el) { // 대상 위 가운데. 화면 밖으로 나가면 안쪽으로 당기고, 위에 자리가 없으면 아래로
    const n = nameOf(el); if (!n) return; el = tipTarget(el); tipEl.textContent = n;
    const r = el.getBoundingClientRect(), W = document.documentElement.clientWidth, m = 4;
    tipEl.style.transform = "none"; const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    const x = Math.max(m, Math.min(W - w - m, r.left + r.width / 2 - w / 2)), y = r.top - h - 4 >= m ? r.top - h - 4 : r.bottom + 4;
    tipEl.style.left = x + "px"; tipEl.style.top = y + "px"; tipEl.classList.add("on");
  }
  const hideTip = () => tipEl.classList.remove("on");
  tipOff = hideTip;
  // 누르면 말풍선 닫기(사용자 2026-12-03: 호버 중 눌러 창이 바뀌면 그 요소가 사라져 mouseout이 안 와서 말풍선이 남았음)
  document.addEventListener("mouseover", (e) => { if (nameOf(e.target)) showTip(e.target); else hideTip(); });
  document.addEventListener("mousedown", hideTip, true);
  document.addEventListener("mouseout", (e) => { if (tipTarget(e.target)) hideTip(); });
  let lp = null, lpShown = false;
  document.addEventListener("touchstart", (e) => { const t = e.target; lpShown = false; clearTimeout(lp); if (!nameOf(t)) return; lp = setTimeout(() => { showTip(t); lpShown = true; }, 400); }, { passive: true });
  document.addEventListener("touchmove", () => clearTimeout(lp), { passive: true });
  document.addEventListener("touchend", () => { clearTimeout(lp); if (lpShown) setTimeout(hideTip, 1200); }, { passive: true });
  document.addEventListener("click", (e) => { if (lpShown) { e.stopPropagation(); e.preventDefault(); lpShown = false; } }, true);
  document.addEventListener("touchcancel", () => { clearTimeout(lp); lpShown = false; hideTip(); }, { passive: true }); // 폰이 꾹 누르기를 가로채면 말풍선이 남던 것(2026-12-03)
  document.addEventListener("scroll", hideTip, true);
  document.addEventListener("contextmenu", (e) => { if (!e.target.closest || !e.target.closest("input, textarea")) e.preventDefault(); }); // 게임 전체: 꾹 누르기 브라우저 메뉴 안 뜨게
  // 화면들이 여기에 붙음: screens[이름] = { html(), bind(view) }
  const setBigText = (on) => { document.documentElement.classList.toggle("bigtext", !!on); localStorage.setItem("smf_bigtext", on ? "1" : "0"); };
  return { setBigText, $, fmt, resImg, costHtml, toast, modal, close, bar, story, board, raceTag, tipAttr, screens: {}, tab: "domain", hunt: { ch: 0, hard: false } };
})();
