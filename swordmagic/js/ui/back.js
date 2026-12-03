// 화면: 폰 뒤로 가기(사용자 2026-12-03: 거의 모든 것을 뒤로 가기로 할 수 있게)
//   기록에 '지킴이' 한 칸을 늘 깔아 두고, 뒤로 가기가 오면 한 단계 물러난 뒤 다시 깖.
//   순서: 전투 중 = 무시 → 창이 떠 있으면 그 창의 닫기(X·취소·확인, 없으면 바깥 누르기) → 사냥터 장 지도 = 장 목록 → 영지가 아닌 탭 = 영지
//   → 영지(처음 화면)에서는 지킴이를 다시 안 깔아서 한 번 더 누르면 나감
"use strict";
(() => {
  const V = SMF_V, ST = SMF_S;
  const CLOSE = ["#mclose", "#iwclose", "#wclose", "#sclose", "#bclose", "#vclose", "#gclose", "#fclose", "#cclose", "#no", "#pok:not(.hide)", "#pall:not(.hide)", "#ok"];
  const arm = () => history.pushState({ smfGuard: 1 }, "");
  function step() {
    if (document.getElementById("battle")) return true; // 전투 재생 중
    const m = V.$("modal");
    if (m && !m.classList.contains("hide") && m.firstChild) {
      for (const s of CLOSE) { const b = m.querySelector(s); if (b && !b.disabled) { b.click(); return true; } }
      m.click(); // 바깥 누르기와 같음(창마다 정한 닫기)
      if (!m.classList.contains("hide")) V.close();
      return true;
    }
    if (ST.S.tut < 1) return false;
    if (V.tab === "hunt" && V.hunt.ch) { V.hunt.ch = 0; V.render(); return true; }
    if (V.tab !== "domain") { V.go("domain"); return true; }
    return false; // 영지 = 처음 화면
  }
  window.addEventListener("popstate", () => { if (step()) arm(); });
  arm();
})();
