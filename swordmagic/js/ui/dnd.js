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
  // 가장자리 자동 스크롤(사용자 2026-12-03: 아래 영웅을 끌어 위 명단으로 쭉 올리기): 끄는 손가락이 스크롤 상자 위·아래 70px 안이면 그쪽으로 굴림
  let scroller = null, px = 0, py = 0, raf = 0;
  const scrollParent = (el) => { for (let e = el && el.parentElement; e && e !== document.body; e = e.parentElement) { const o = getComputedStyle(e).overflowY; if ((o === "auto" || o === "scroll") && e.scrollHeight > e.clientHeight) return e; } return null; };
  const auto = () => {
    raf = 0; if (!ghost || !scroller) return;
    const r = scroller.getBoundingClientRect(), top = Math.max(r.top, 0), bot = Math.min(r.bottom, innerHeight), Z = 70;
    let d = 0; if (py < top + Z) d = -Math.ceil((top + Z - py) / 4); else if (py > bot - Z) d = Math.ceil((py - (bot - Z)) / 4);
    if (d) { scroller.scrollTop += d; hover(under(px, py)); }
    raf = requestAnimationFrame(auto);
  };
  const track = (x, y) => { px = x; py = y; if (!raf) raf = requestAnimationFrame(auto); };
  const end = () => { if (ghost) ghost.remove(); ghost = null; hover(null); document.body.classList.remove("dragging"); if (raf) cancelAnimationFrame(raf); raf = 0; scroller = null; };
  // 잔상 막기: 손을 뗐는데 끌기가 남아 있으면(터치 취소·다시 그려 요소가 사라짐 등) 지움
  ["touchend", "touchcancel", "mouseup", "blur"].forEach((t) => window.addEventListener(t, () => setTimeout(() => { if (ghost && !document.body.classList.contains("dragging-live")) end(); }, 0), true));
  function drag(root, sel, h) {
    root.querySelectorAll(sel).forEach((el) => {
      let sx = 0, sy = 0, pay = null, on = false, timer = null, moved = false;
      const begin = (x, y) => { pay = h.payload(el); if (!pay) return false; on = true; document.body.classList.add("dragging", "dragging-live"); mkGhost(h.ghost(el), x, y); scroller = scrollParent(el); track(x, y); return true; };
      const finish = (x, y) => { const tgt = under(x, y); document.body.classList.remove("dragging-live"); end(); on = false; if (tgt) h.drop(pay, tgt.closest("[data-drop]") || tgt); };
      const cancel = () => { clearTimeout(timer); if (on) { document.body.classList.remove("dragging-live"); end(); on = false; } };
      el.addEventListener("touchcancel", cancel); // 꾹 누르기를 브라우저가 가로채면(폰) 끌기를 접음
      el.addEventListener("contextmenu", (e) => e.preventDefault()); // 꾹 누르기 메뉴 안 뜨게
      // 마우스
      el.addEventListener("mousedown", (e) => {
        if (e.button !== 0) return; sx = e.clientX; sy = e.clientY; moved = false; e.preventDefault();
        const mm = (ev) => { if (!on && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) { moved = true; begin(ev.clientX, ev.clientY); } if (on) { moveGhost(ev.clientX, ev.clientY); hover(under(ev.clientX, ev.clientY)); track(ev.clientX, ev.clientY); } };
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
        if (on) { e.preventDefault(); moveGhost(t.clientX, t.clientY); hover(under(t.clientX, t.clientY)); track(t.clientX, t.clientY); return; }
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
