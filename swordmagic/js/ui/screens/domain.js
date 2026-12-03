// 화면: 영지 — 모두 받기 · 아이소 마을(건물을 누르면 건물 창, 그림·창 = ui/screens/village.js)
"use strict";
SMF_V.screens.domain = (() => {
  const R = SMF_R, ST = SMF_S, V = SMF_V;
  
  const render = () => V.render();
  function html() { // 마을 그림 + 아래 가운데(탭 바로 위) 모두 받기
    return `<div class="dwrap">${V.villageScene()}<div class="dfoot"><button class="btn big" id="collect"${ST.canCollect() ? "" : ' style="display:none"'}><img src="${R.ui("button", "collect")}" alt="">모두 받기</button></div></div>`;
  }
  function bind(v) {
    const cb = v.querySelector("#collect");
    cb.onclick = () => { ST.collectAll(); render(); };
    const tm = setInterval(() => { if (!document.body.contains(cb)) return clearInterval(tm); cb.style.display = ST.canCollect() ? "" : "none"; }, 3000); // 받을 것이 생기면 나타남
    v.querySelectorAll(".village .bld").forEach((g) => (g.onclick = () => V.villageOpen(g.dataset.b, render)));
    v.querySelectorAll(".village .bub").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); ST.collect(b.closest(".bld").dataset.b); V.bar(); render(); })); // 말풍선 = 그 건물 것만 받기
  }
  return { html, bind };
})();
