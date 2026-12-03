// 화면: [진형] 창 — 군단 전투력 · 진형판(얼굴에 올리면 이름·전투력, 얼굴을 끌어 칸에 놓기, 다른 영웅 칸이면 서로 바꿈) · 행동 방식(프리셋 → 병종별 → 영웅 따로)
"use strict";
Object.assign(SMF_V, (() => {
  const R = SMF_R, ST = SMF_S, B = SMF_B, V = SMF_V, { T } = window.SMF;
  const MOVE = [["approach", "다가가기"], ["hold", "자리 지키기"], ["kite", "거리 두기"]];
  const TARGET = [["near", "가까운 적"], ["weak", "약한 적"], ["counter", "상성 유리"]];
  const DETAIL = { 방어: ["-", "후열 지키기"], 공격: ["쫓아감", "쫓지 않음"], 돌격: ["-", "후열 노리기"], 마법: ["약한 적", "가까운 적"], 원거리: ["약한 적", "가까운 적"], 치유: ["치유 우선", "공격 우선"] };
  const sel3 = (data, val, opts) => `<select class="btn sm" ${data}>${opts.map(([k, n]) => `<option value="${k}" ${String(val) === String(k) ? "selected" : ""}>${n}</option>`).join("")}</select>`;
  function formation(after, fo = {}) { // fo.noLegion = 출정 창에서 열었을 때(카드에 군단 빼기 단추 없음)
    const G = ST.S.legion, L = G.ids; ST.ensurePos();
    const beh = B.behOf(G), classes = [...new Set(L.map((id) => R.BYID[id].cls))];
    const A = B.teamUnits(G).A; // 전투력 = 레벨·등급·성급·결속·별자리·컨디션·피로가 모두 들어간 값
    let h = `<div class="row"><b class="grow">${G.name} 진형</b><span class="fpwr"><img src="${R.ui("stat", "atk")}" alt="" data-tip="전투력">${B.powerOf(A).toLocaleString()}</span><button class="ibtn" id="fclose"><img src="${R.ui("button", "close")}" alt="" style="width:30px;height:30px"></button></div>`;
    h += V.board(L.map((id, i) => ({ id, x: G.pos[id][0], y: G.pos[id][1] - 6, face: B.heroFace(id), cls: R.BYID[id].cls, el: R.BYID[id].el, tip: `${R.BYID[id].name}&#10;전투력 ${B.powerOf([A[i]])}` })), { drop: true });
    h += `<div class="row"><select id="preset" class="btn sm">${Object.keys(T.PRESETS).map((p) => `<option ${p === G.preset ? "selected" : ""}>${p}</option>`).join("")}</select></div>`;
    h += `<div class="behbox">${classes.map((c) => `<div class="behrow"><img src="${R.ui("class", R.CLS_KEY[c])}" alt="">${sel3(`data-bc="${c}" data-f="move"`, beh[c].move, MOVE)}${sel3(`data-bc="${c}" data-f="target"`, beh[c].target, TARGET)}${sel3(`data-bc="${c}" data-f="detail"`, beh[c].detail, DETAIL[c].map((t, i) => [i, t]))}</div>`).join("")}`;
    for (const [id, o] of Object.entries(G.behHero)) { if (!L.includes(id)) continue; const c = R.BYID[id].cls, b = { ...beh[c], ...o }; h += `<div class="behrow hero"><span class="face xs" style="${B.heroFace(id)}"></span>${sel3(`data-bh="${id}" data-f="move"`, b.move, MOVE)}${sel3(`data-bh="${id}" data-f="target"`, b.target, TARGET)}${sel3(`data-bh="${id}" data-f="detail"`, b.detail, DETAIL[c].map((t, i) => [i, t]))}<button class="ibtn" data-bhx="${id}">✕</button></div>`; }
    const free = L.filter((id) => !G.behHero[id]);
    if (free.length) h += `<div class="behrow"><select class="btn sm" id="bhadd"><option value="">+ 영웅 따로</option>${free.map((id) => `<option value="${id}">${R.BYID[id].name}</option>`).join("")}</select></div>`;
    h += `</div>`;
    V.modal(h, (box) => {
      const again = () => formation(after, fo);
      const done = () => { V.close(); if (after) after(); };
      box.querySelector("#fclose").onclick = done;
      const mo = V.$("modal"); let downMo = false; mo.onpointerdown = (e) => { downMo = e.target === mo; }; mo.onclick = (e) => { if (e.target === mo && downMo) done(); }; // 끌다가 창 밖에서 놓은 건 닫기 아님 // 바깥 누르기도 닫기와 같음(출정 창에서 열었으면 출정 창으로)
      const idOf = (el) => el.dataset.id || el.parentElement.querySelector(".face").dataset.id; // 얼굴 또는 병종 그림(말풍선은 그대로)을 잡아도 끌림
      V.drag(box, ".fboard .face[data-id], .fboard .cb", {
        payload: (el) => ({ id: idOf(el) }), ghost: (el) => `<span class="face" style="${B.heroFace(idOf(el))}"></span>`,
        drop: (p, t) => { const c = t && t.closest(".fc"); if (c) { ST.moveHero(p.id, +c.dataset.x, +c.dataset.y + 6); again(); } },
        tap: (el) => V.heroDetail(L, L.indexOf(idOf(el)), { onClose: again, noLegion: !!fo.noLegion }), // 짧게 누르기 = 카드, 닫으면 진형 창
      });
      box.querySelector("#preset").onchange = (e) => { G.preset = e.target.value; G.behCls = {}; ST.save(); again(); };
      box.querySelectorAll("[data-bc]").forEach((s) => (s.onchange = () => { ST.setBeh("cls", s.dataset.bc, s.dataset.f, s.dataset.f === "detail" ? +s.value : s.value); again(); }));
      box.querySelectorAll("[data-bh]").forEach((s) => (s.onchange = () => { ST.setBeh("hero", s.dataset.bh, s.dataset.f, s.dataset.f === "detail" ? +s.value : s.value); again(); }));
      box.querySelectorAll("[data-bhx]").forEach((b) => (b.onclick = () => { ST.clearBehHero(b.dataset.bhx); again(); }));
      const add = box.querySelector("#bhadd"); if (add) add.onchange = () => { if (add.value) { ST.setBeh("hero", add.value, "move", beh[R.BYID[add.value].cls].move); again(); } };
    });
  }
  return { formation };
})());
