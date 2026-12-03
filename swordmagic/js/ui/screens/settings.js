// 화면: 설정 창(자원 줄 오른쪽 톱니바퀴) — 글자 크기 · 앱으로 설치 · 저장 파일 내려받기/불러오기 · 처음부터
//   앱 설치 = 웹(http/https)에 올렸을 때만(브라우저가 설치 가능하다고 알려 줘야 버튼이 켜짐). 파일(file://)로 열면 꺼져 있음
"use strict";
Object.assign(SMF_V, (() => {
  const R = SMF_R, ST = SMF_S, V = SMF_V;
  const GEAR = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><g fill="#e8c46a" stroke="#2a1c10" stroke-width="1.2"><path d="M14 3h4l.8 3.6 2.6 1.1 3.1-2 2.8 2.8-2 3.1 1.1 2.6L30 14v4l-3.6.8-1.1 2.6 2 3.1-2.8 2.8-3.1-2-2.6 1.1L18 30h-4l-.8-3.6-2.6-1.1-3.1 2-2.8-2.8 2-3.1-1.1-2.6L2 18v-4l3.6-.8 1.1-2.6-2-3.1 2.8-2.8 3.1 2 2.6-1.1z"/><circle cx="16" cy="16" r="4.5" fill="#2a1c10"/></g></svg>`);
  // 앱 설치: 브라우저가 설치 가능하다고 알려 주면 그 신호를 들고 있다가 버튼으로 띄움
  let installEv = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEv = e; });
  window.addEventListener("appinstalled", () => { installEv = null; });
  // 안드로이드 앱(APK, smf_app) 안이면 window.SMFApp이 있음: 서비스워커 안 씀 · 설치됨 · 저장 파일은 앱이 다운로드 폴더에 씀
  const APP = window.SMFApp;
  if (!APP && "serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
  const standalone = () => !!APP || window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("#setbtn")) settings(); });

  function settings() {
    const big = document.documentElement.classList.contains("bigtext");
    const h = `<div class="row"><b class="grow bh">설정</b><button class="ibtn" id="wclose"><img src="${R.ui("button", "close")}" alt="" style="width:30px;height:30px"></button></div>
      <div class="setrow"><span class="grow">글자 크기</span><div class="chips"><button class="chip${big ? "" : " on"}" data-fs="0">보통</button><button class="chip${big ? " on" : ""}" data-fs="1">크게</button></div></div>
      <div class="setrow"><span class="grow">앱으로 설치</span><button class="btn" id="install" ${installEv && !standalone() ? "" : "disabled"}>${standalone() ? "설치됨" : "설치"}</button></div>
      <div class="setrow"><span class="grow">저장 파일</span><button class="btn" id="exp">내려받기</button><button class="btn" id="imp">불러오기</button><input type="file" id="impf" accept=".json,application/json" hidden></div>
      <div class="setrow"><span class="grow">처음부터</span><button class="btn danger" id="reset">처음부터</button></div>`;
    V.modal(h, (box) => {
      box.classList.add("wbox");
      box.querySelector("#wclose").onclick = V.close;
      box.querySelectorAll("[data-fs]").forEach((b) => (b.onclick = () => { V.setBigText(b.dataset.fs === "1"); settings(); }));
      box.querySelector("#install").onclick = async () => { if (!installEv) return; installEv.prompt(); await installEv.userChoice.catch(() => {}); installEv = null; settings(); };
      box.querySelector("#exp").onclick = () => {
        const d = new Date(), name = `소드앤매직_저장_${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}.json`;
        if (APP) { APP.saveFile(name, ST.exportSave()); return; }
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([ST.exportSave()], { type: "application/json" })); a.download = name;
        document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      };
      const f = box.querySelector("#impf");
      box.querySelector("#imp").onclick = () => f.click();
      f.onchange = () => {
        const file = f.files[0]; if (!file) return;
        file.text().then((t) => confirm("불러오기", () => { if (ST.importSave(t)) location.reload(); else V.toast("저장 파일이 아니에요"); }));
      };
      box.querySelector("#reset").onclick = () => confirm("처음부터", () => { ST.reset(); location.reload(); });
    });
  }
  // 한 번 더 묻기(되돌릴 수 없는 것)
  function confirm(what, yes) {
    V.modal(`<div class="row"><b class="grow bh">${what}</b></div><div class="sub" style="margin:6px 0 12px">지금 진행이 사라져요.</div>
      <div class="row" style="justify-content:flex-end;gap:8px"><button class="btn" id="no">취소</button><button class="btn danger" id="yes">${what}</button></div>`, (box) => {
      box.classList.add("wbox");
      box.querySelector("#no").onclick = settings;
      box.querySelector("#yes").onclick = yes;
    });
  }
  return { settings, GEAR };
})());
