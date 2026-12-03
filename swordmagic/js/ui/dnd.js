// 끌어다 놓기(마우스 · 터치 공통)
// SMF_V.drag(root, 고를 것 선택자, { payload(el) → 끌 정보 | null, ghost(el) → 끄는 동안 보일 html, drop(정보, 놓은 곳 요소), tap(el) })
//  - 마우스: 누르고 6px 넘게 움직이면 끌기, 그냥 떼면 tap
//  - 터치: 0.2초 누르고 있으면 끌기(그 전에 움직이면 화면 넘기기), 그냥 떼면 tap
"use strict";
Object.assign(SMF_V, (() => {
  let ghost = null;
  const mkGhost = (html, x, y) => { ghost = document.createElement("div"); ghost.className = "dnd-ghost"; ghost.innerHTML = html; document.body.appendChild(ghost); moveGhost(x, y); };
  const moveGhost = (x, y) => { if (ghost) { ghost.style.left = x + "px"; ghost.style.top = y + "px"; } };
  const under = (x, y) => { if (ghost) ghost.style.display = "none"; const e = document.elementFromPoint(x, y); if (ghost) ghost.style.display = ""; return e; };
  const hover = (el) => { document.querySelectorAll(".dnd-over").forEach((e) => e.classList.remove("dnd-over")); const t = el && el.closest("[data-drop]"); if (t) t.classList.add("dnd-over"); };
  const end = () => { if (ghost) ghost.remove(); ghost = null; hover(null); document.body.classList.remove("dragging"); };
  function drag(root, sel, h) {
    root.querySelectorAll(sel).forEach((el) => {
      let sx = 0, sy = 0, pay = null, on = false, timer = null, moved = false;
      const begin = (x, y) => { pay = h.payload(el); if (!pay) return false; on = true; document.body.classList.add("dragging"); mkGhost(h.ghost(el), x, y); return true; };
      const finish = (x, y) => { const tgt = under(x, y); end(); on = false; if (tgt) h.drop(pay, tgt.closest("[data-drop]") || tgt); };
      // 마우스
      el.addEventListener("mousedown", (e) => {
        if (e.button !== 0) return; sx = e.clientX; sy = e.clientY; moved = false; e.preventDefault();
        const mm = (ev) => { if (!on && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) { moved = true; begin(ev.clientX, ev.clientY); } if (on) { moveGhost(ev.clientX, ev.clientY); hover(under(ev.clientX, ev.clientY)); } };
        const mu = (ev) => { document.removeEventListener("mousemove", mm); document.removeEventListener("mouseup", mu); if (on) finish(ev.clientX, ev.clientY); else if (!moved && h.tap) h.tap(el); };
        document.addEventListener("mousemove", mm); document.addEventListener("mouseup", mu);
      });
      // 터치
      el.addEventListener("touchstart", (e) => {
        const t = e.touches[0]; sx = t.clientX; sy = t.clientY; moved = false; on = false;
        timer = setTimeout(() => { if (!moved) { if (begin(sx, sy) && navigator.vibrate) navigator.vibrate(15); } }, 200);
      }, { passive: true });
      el.addEventListener("touchmove", (e) => {
        const t = e.touches[0];
        if (on) { e.preventDefault(); moveGhost(t.clientX, t.clientY); hover(under(t.clientX, t.clientY)); return; }
        if (Math.hypot(t.clientX - sx, t.clientY - sy) > 10) { moved = true; clearTimeout(timer); }
      }, { passive: false });
      el.addEventListener("touchend", (e) => {
        clearTimeout(timer); const t = e.changedTouches[0];
        if (on) { e.preventDefault(); finish(t.clientX, t.clientY); } else if (!moved && h.tap) { e.preventDefault(); h.tap(el); }
      });
      el.addEventListener("click", (e) => { e.preventDefault(); if (e.detail === 0 && h.tap) h.tap(el); }); // 보통 클릭은 위에서 처리, 키보드·가짜 클릭(detail 0)만 여기서
    });
  }
  return { drag };
})());
