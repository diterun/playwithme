// 시작
"use strict";
(() => {
  // 큰 글자 설정(기기마다, 두 시험 계정 공통): localStorage smf_bigtext = "1". 시험용 주소 #text=big / #text=normal
  const tm = location.hash.match(/text=(big|normal)/); if (tm) localStorage.setItem("smf_bigtext", tm[1] === "big" ? "1" : "0");
  SMF_V.setBigText(localStorage.getItem("smf_bigtext") === "1");
  SMF_S.load();
  SMF_V.render();
  setInterval(() => { SMF_V.bar(); SMF_S.save(); }, 5000);
  // 개발용: 주소 끝에 #reset 을 붙이면 처음부터
  if (location.hash === "#reset") { SMF_S.reset(); location.hash = ""; location.reload(); }
  // 개발용 화면 확인: #dev=탭이름 (튜토리얼을 넘기고 뽑기 10번)
  const m = location.hash.match(/^#dev=(\w+)/);
  // 개발용: &c=선택자 를 이어 붙이면 차례로 누름(예: #dev=hero&c=.cards .card&c=#flip)
  const clicks = decodeURIComponent(location.hash).split("&c=").slice(1);
  clicks.forEach((sel, i) => setTimeout(() => { const e = document.querySelector(sel); if (e) e.dispatchEvent(new MouseEvent("click", { bubbles: true })); }, 300 * (i + 1)));
  if (m) { const S = SMF_S.S; S.tut = 2; SMF_V.tutor.seeAll(S); if (Object.keys(S.heroes).length < 8) SMF_S.recruit(Math.min(10, S.res.wine)); SMF_V.go(m[1] === "battle" ? "hunt" : m[1] === "legion" ? "hero" : m[1]); document.getElementById("modal").classList.add("hide"); if (m[1] === "battle") { const b = SMF_B.run(SMF_B.stageInfo(1, 1, false)); if (b) SMF_B.play(b, () => {}); } }
})();
