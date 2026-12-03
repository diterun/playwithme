// 전투: 재생 — 판 그리기 · 행동마다 위치·체력·숫자 · 배속·일시정지·건너뛰기
//   연출(사용자 2026-12-03): 배경 = 그 장 사냥터 그림 · 근접 = 대상 쪽으로 튀어나감 / 원거리 = 화살 · 마법·치유 = 빛 구슬이 날아감
//   · 맞으면 흔들림·빨간 번쩍 + 속성 색 터짐 · 치명 = 숫자 크게 튐 · 쓰러짐 = 잿빛으로 작아짐(우두머리는 크게 터짐)
//   · 스킬 = 우리 편 왼쪽 아래(얼굴 띠 + 스킬 이름, 새 것이 아래에서 나오고 먼저 것은 위로), 적 오른쪽 위(스킬 이름 + 얼굴 띠), 몇 초 뒤 사라짐
//   · 범위 공격 = 맞은 칸 번쩍 · 회복 = 초록 빛이 피어오름 · 격전(15라운드~) = 판 가장자리 붉은 기운 + '격전' 표시
"use strict";
Object.assign(SMF_B, (() => {
  const R = SMF_R, B = SMF_B;
  const heroFace = (id) => B.heroFace(id), monFace = (id) => B.monFace(id);
  // ---------- 효과 그림: 제트 그림(img/fx/<이름>.png)이 있으면 그것, 없으면 코드 그림 ----------
  const FX_PNG = new Set(["arrow", "orb", "burst", "slash", "heal"]); // 제트 그림 있음(아이콘/fx_finish.py)
  const svg = (w, h, body) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`);
  const FX_SVG = {
    arrow: svg(64, 16, '<path d="M2 8 H50" stroke="#e8d2a0" stroke-width="3"/><path d="M48 2 L62 8 L48 14 Z" fill="#f4f4f4"/><path d="M2 8 L10 2 M2 8 L10 14 M6 8 L14 2 M6 8 L14 14" stroke="#d04a3a" stroke-width="2"/>'),
    orb: svg(32, 32, '<defs><radialGradient id="g"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><circle cx="16" cy="16" r="15" fill="url(#g)"/>'),
    burst: svg(64, 64, '<g fill="#fff">' + Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, b = a + 0.18, c = a - 0.18; return `<path d="M32 32 L${(32 + 30 * Math.cos(a)).toFixed(1)} ${(32 + 30 * Math.sin(a)).toFixed(1)} L${(32 + 12 * Math.cos(b)).toFixed(1)} ${(32 + 12 * Math.sin(b)).toFixed(1)} Z M32 32 L${(32 + 12 * Math.cos(c)).toFixed(1)} ${(32 + 12 * Math.sin(c)).toFixed(1)} L${(32 + 30 * Math.cos(a)).toFixed(1)} ${(32 + 30 * Math.sin(a)).toFixed(1)} Z"/>`; }).join("") + '</g><circle cx="32" cy="32" r="9" fill="#fff"/>'),
    slash: svg(64, 64, '<path d="M8 56 Q30 30 58 6" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M14 58 Q36 34 60 14" stroke="#fff" stroke-opacity=".5" stroke-width="3" fill="none" stroke-linecap="round"/>'),
    heal: svg(32, 32, '<path d="M16 4 V28 M4 16 H28" stroke="#9cff9c" stroke-width="7" stroke-linecap="round"/><path d="M16 4 V28 M4 16 H28" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'),
  };
  const fxImg = (k) => (FX_PNG.has(k) ? `img/fx/${k}.png` : FX_SVG[k]);
  const EL_FX = { 화염: "#ff7a2a", 냉기: "#7ad8ff", 바람: "#7aeb8a", 대지: "#d8aa60", 빛: "#fff0a0", 어둠: "#b070ff" };
  const elCol = (e) => EL_FX[e] || "#ffffff";
  const MELEE = new Set(["방어", "공격", "돌격"]);
  // 얼굴 띠(평행사변형, 눈 근처): 원형 토큰의 얼굴 위치(face = [x%, y%, 확대])에서 눈 줄을 띠 가운데로
  const CARD_R = 608 / 416;
  function bandStyle(card, face, W, H) {
    const [x, y, z] = face || [50, 18, 1];
    const cx = ((z - 1) * x / 100 + 0.5) / z, cy = ((z * CARD_R - 1) * y / 100 + 0.5) / (z * CARD_R), ey = cy; // 눈 ≈ 토큰 얼굴 중심 높이
    const iw = z * W * 1.4, ih = iw * CARD_R; // 1.4배 = 눈 줄이 띠에 꽉 차게(2026-12-03 비교로 정함)
    return `background-image:url('${card}');background-size:${iw.toFixed(1)}px auto;background-position:${(W / 2 - cx * iw).toFixed(1)}px ${(H / 2 - ey * ih).toFixed(1)}px`;
  }
  const bandOf = (ru, W, H) => { const c = ru.side === "A" ? R.BASE[ru.hid] : R.MONCARD[ru.mon || ru.hid]; return bandStyle((c && c.card) || "", c && c.face, W, H); };
  // ---------- 재생 ----------
  let timer = null, speed = 1, paused = false;
  const PAUSE_IMG = `<img src="${SMF_R.ui("button", "pause")}" alt="">`;
  const PLAY_IMG = `<svg viewBox="0 0 24 24"><path d="M7 4 L20 12 L7 20 Z" fill="#e8c46a"/></svg>`;
  const BACK_IMG = `<svg viewBox="0 0 24 24"><path d="M11.5 6 L4 12 L11.5 18 Z M20.5 6 L13 12 L20.5 18 Z" fill="#e8c46a"/></svg>`;
  const FWD_IMG = `<svg viewBox="0 0 24 24"><path d="M12.5 6 L20 12 L12.5 18 Z M3.5 6 L11 12 L3.5 18 Z" fill="#e8c46a"/></svg>`;
  const BAR_H = 44, CTL_H = 96; // 위 줄 · 아래 단추 묶음(배속 위 + 뒤로·멈춤·앞으로) 높이
  function play(b, onDone) {
    const app = document.getElementById("app");
    const wrap = document.createElement("div"); wrap.id = "battle"; app.appendChild(wrap);
    const AH = app.clientHeight, W = Math.min(app.clientWidth - 12, 460), CELL = Math.floor(Math.min(W / 8, (AH - BAR_H - CTL_H - 8) / 12));
    // 아래 가운데(사용자 2026-12-03): [⏪ 라운드 뒤로] [멈춤↔재생] [⏩ 라운드 앞으로], 배속(글자 ×1 → ×2 → ×4 → ×1)은 멈춤 단추 위
    wrap.innerHTML = `<div class="bar"><span id="bround" class="grow sub"></span>
      <button class="ibtn" id="bskip"><img src="${R.ui("button", "close")}" alt=""></button></div>
      <div id="board" style="width:${CELL * 8}px;height:${CELL * 12}px"><div class="skA"></div><div class="skB"></div></div>
      <div class="bctl"><button class="btn bspd" id="bspd">×${speed}</button><div class="brow"><button class="btn bpz" id="bback">${BACK_IMG}</button><button class="btn bpz" id="bpause">${PAUSE_IMG}</button><button class="btn bpz" id="bfwd">${FWD_IMG}</button></div></div>`;
    const board = wrap.querySelector("#board"), skA = board.querySelector(".skA"), skB = board.querySelector(".skB");
    board.style.marginTop = Math.max(BAR_H, Math.min((AH - CELL * 12) / 2, AH - CTL_H - CELL * 12)) + "px"; // 화면 세로 가운데(단추와 겹치면 그만큼 위로)
    const ch = (b.info && b.info.ch) || 1;
    board.style.background = `linear-gradient(rgba(10,8,6,.5), rgba(10,8,6,.62)), url('img/hunt/bg_${ch}.jpg') center/cover`; // 1. 그 장 사냥터 그림(어둡게)
    for (let y = 0; y < 12; y++) for (let x = 0; x < 8; x++) { const c = document.createElement("div"); c.className = "cell"; c.style.cssText = `left:${x * CELL}px;top:${y * CELL}px;width:${CELL}px;height:${CELL}px;${y === 6 ? "border-top:1px solid #e8c46a55" : ""}`; board.appendChild(c); }
    const map = {}, ids = [], U = {};
    b.res.units.forEach((ru, i) => {
      const u = b.shown[i], el = document.createElement("div");
      el.className = "tok " + ru.side; el.style.cssText = `left:${u.x * CELL + 2}px;top:${u.y * CELL + 2}px;width:${CELL - 4}px;height:${CELL - 4}px`;
      el.innerHTML = `<div class="face" style="${ru.side === "A" ? heroFace(ru.hid) : monFace(ru.mon || ru.hid)}"></div><div class="hp"><i style="width:100%"></i><b></b></div>`;
      board.appendChild(el); map[ru.id] = { el, maxHp: u.maxHp, dead: false }; ids.push(ru.id); U[ru.id] = ru;
    });
    const M = window.SMF.M, isBoss = (ru) => ru.side === "B" && M.BYID[ru.mon] && M.BYID[ru.mon].boss;
    const dur = (ms) => ms / speed;
    let gen = 0; // 라운드 옮기기 = gen +1 → 그 전에 걸어 둔 연출(맞음·쓰러짐 등)은 안 함
    const after = (ms, fn) => { const g = gen; return setTimeout(() => g === gen && fn(), ms); };
    const later = (ms, fn) => after(dur(ms), fn);
    const center = (id) => { const t = map[id]; return [parseFloat(t.el.style.left) + (CELL - 4) / 2, parseFloat(t.el.style.top) + (CELL - 4) / 2]; };
    const add = (cls, css, html = "") => { const n = document.createElement("div"); n.className = cls; n.style.cssText = css; n.innerHTML = html; board.appendChild(n); return n; };
    const pop = (id, text, cls) => { const t = map[id]; if (!t) return; const n = document.createElement("div"); n.className = cls; n.textContent = text; n.style.left = parseFloat(t.el.style.left) + CELL / 2 + "px"; n.style.top = parseFloat(t.el.style.top) - 4 + "px"; board.appendChild(n); setTimeout(() => n.remove(), 1300); };
    // 맞음: 흔들림 + 빨간 번쩍 + 속성 색 터짐(근접은 베기 자국)
    const hit = (id, col, melee) => {
      const t = map[id]; if (!t) return; const [x, y] = center(id), s = CELL * 1.3;
      t.el.animate([{ transform: "translateX(0)" }, { transform: "translateX(-3px)" }, { transform: "translateX(3px)" }, { transform: "translateX(0)" }], { duration: dur(220) });
      t.el.querySelector(".face").style.animationDuration = dur(280) + "ms"; t.el.classList.remove("hitf"); void t.el.offsetWidth; t.el.classList.add("hitf");
      const n = add("fx fxburst", `left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px;--c:${col};animation-duration:${dur(420)}ms`, `<img src="${fxImg(melee ? "slash" : "burst")}" alt="">`);
      setTimeout(() => n.remove(), dur(450));
    };
    // 날아가는 것: 원거리 = 화살(대상 쪽으로 돌림), 마법·치유 = 빛 구슬(속성 색)
    const shoot = (from, to, kind, col, onHit) => {
      const [x0, y0] = center(from), [x1, y1] = center(to), ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
      const w = kind === "arrow" ? CELL * 0.9 : CELL * 0.55, h = kind === "arrow" ? w / 4 : w;
      const n = add("fx fxproj" + (kind === "arrow" ? "" : " orb"), `left:${x0 - w / 2}px;top:${y0 - h / 2}px;width:${w}px;height:${h}px;--c:${col}`, `<img src="${fxImg(kind)}" alt="">`);
      const tm = dur(Math.min(260, 90 + Math.hypot(x1 - x0, y1 - y0) * 0.9));
      n.animate([{ transform: `translate(0,0) rotate(${ang}deg)` }, { transform: `translate(${x1 - x0}px,${y1 - y0}px) rotate(${ang}deg)` }], { duration: tm, easing: "ease-in" });
      setTimeout(() => n.remove(), tm); after(tm, onHit);
    };
    // 근접: 대상 쪽으로 튀어나갔다 돌아옴
    const lunge = (from, to) => {
      const [x0, y0] = center(from), [x1, y1] = center(to), d = Math.hypot(x1 - x0, y1 - y0) || 1, k = Math.min(CELL * 0.45, d * 0.45);
      map[from].el.animate([{ transform: "translate(0,0)" }, { transform: `translate(${((x1 - x0) / d) * k}px,${((y1 - y0) / d) * k}px)`, offset: 0.45 }, { transform: "translate(0,0)" }], { duration: dur(260), easing: "ease-out" });
    };
    // 7. 범위 공격: 맞은 칸 번쩍
    const cellFlash = (id, col) => { const t = map[id]; if (!t) return; const n = add("fx fxcell", `left:${parseFloat(t.el.style.left) - 2}px;top:${parseFloat(t.el.style.top) - 2}px;width:${CELL}px;height:${CELL}px;--c:${col};animation-duration:${dur(480)}ms`); setTimeout(() => n.remove(), dur(500)); };
    // 8. 회복: 초록 빛이 피어오름
    const healFx = (id) => { const [x, y] = center(id), s = CELL * 0.5; for (let k = 0; k < 3; k++) { const n = add("fx fxheal", `left:${x - s / 2 + (k - 1) * CELL * 0.25}px;top:${y - s / 2}px;width:${s}px;height:${s}px;animation-delay:${dur(k * 90)}ms;animation-duration:${dur(700)}ms`, `<img src="${fxImg("heal")}" alt="">`); setTimeout(() => n.remove(), dur(900)); } };
    // 5. 쓰러짐: 잿빛으로 작아지며 흐려짐, 우두머리는 크게 터짐
    const die = (id) => {
      const t = map[id], ru = U[id]; t.el.style.animationDuration = dur(600) + "ms"; t.el.classList.add("dying"); after(dur(650), () => (t.el.style.display = "none")); // 쓰러진 자리는 비움(사용자: 남아 있으면 겹쳐 보임)
      if (isBoss(ru)) { const [x, y] = center(id), s = CELL * 3.2; const n = add("fx fxboom", `left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px;animation-duration:${dur(900)}ms`, `<img src="${fxImg("burst")}" alt="">`); setTimeout(() => n.remove(), dur(950)); }
    };
    // 6. 스킬 띠: 우리 편 = 왼쪽 아래(얼굴 띠 + 이름, 새 것이 아래), 적 = 오른쪽 위(이름 + 얼굴 띠, 새 것이 위), 2.4초 뒤 사라짐, 각 3개까지
    const BW = Math.round(CELL * 1.55), BH = Math.round(CELL * 0.5); // 작게(사용자: 판을 가림)
    const skillBand = (ru, name) => {
      const A = ru.side === "A", box = A ? skA : skB, n = document.createElement("div");
      const face = `<span class="band" style="width:${BW}px;height:${BH}px"><i style="${bandOf(ru, BW, BH)}"></i></span>`, nm = `<b>${name}</b>`;
      n.className = "skb" + (A ? " a" : " b"); n.innerHTML = A ? face + nm : nm + face;
      if (A) box.appendChild(n); else box.prepend(n);
      while (box.children.length > 3) (A ? box.firstChild : box.lastChild).remove();
      setTimeout(() => { n.classList.add("out"); setTimeout(() => n.remove(), 400); }, 2400);
    };
    let fi = 0, maxFi = 0, fierce = false; const rec = b.res.rec; paused = false;
    const frame = (f) => {
      // 9. 격전: 판 가장자리 붉은 기운 + 처음 한 번 가운데 큰 글자
      if (f.sd && !fierce) { fierce = true; wrap.classList.add("fierce"); const n = add("fx fxfierce", "", "격전"); setTimeout(() => n.remove(), 1600); }
      wrap.querySelector("#bround").textContent = `${f.r + 1}라운드${fierce ? " · 격전" : ""}`;
      board.querySelectorAll(".tok.acting").forEach((x) => x.classList.remove("acting"));
      if (map[f.a]) map[f.a].el.classList.add("acting");
      if (f.skill && U[f.a]) skillBand(U[f.a], f.skill);
      board.style.setProperty("--mv", dur(250) + "ms"); // 움직임도 배속 따라
      f.pos.forEach(([x, y, hp, dead, sh], i) => { const t = map[ids[i]]; if (t.dead) return; t.el.style.left = x * CELL + 2 + "px"; t.el.style.top = y * CELL + 2 + "px"; t.el.querySelector(".hp i").style.width = Math.max(0, hp / t.maxHp * 100) + "%"; t.el.querySelector(".hp b").style.width = Math.min(100, sh / t.maxHp * 100) + "%"; });
      const actor = U[f.a], dmg = f.ev.filter((e) => e.k === "d" || e.k === "m"), area = f.skill && new Set(dmg.map((e) => e.t)).size >= 2;
      const melee = actor && MELEE.has(actor.cls), kind = actor && actor.cls === "원거리" ? "arrow" : "orb";
      const deaths = f.pos.map((p, i) => (p[3] && !map[ids[i]].dead ? ids[i] : null)).filter(Boolean);
      deaths.forEach((id) => (map[id].dead = true));
      const show = (e) => { // 숫자 + 맞음
        if (e.k === "d") { pop(e.t, e.v, e.c ? "num crit" : "num"); hit(e.t, elCol(e.el), melee); if (area) cellFlash(e.t, elCol(e.el)); }
        else if (e.k === "m") pop(e.t, "빗나감", "num miss");
      };
      const firstTgt = dmg.length ? dmg[0].t : null;
      later(200, () => { // 움직임(0.25초)이 끝날 무렵 공격
        if (actor && firstTgt != null && map[firstTgt] && (dmg[0].by == null || dmg[0].by === f.a)) {
          if (melee) { lunge(f.a, firstTgt); later(110, () => dmg.forEach(show)); }
          else { const done = new Set(); dmg.forEach((e) => { if (done.has(e.t)) return show(e); done.add(e.t); shoot(f.a, e.t, kind, elCol(e.el || (actor.el || [])[0]), () => dmg.filter((x) => x.t === e.t).forEach(show)); }); }
        } else dmg.forEach(show);
        f.ev.forEach((e) => { if (e.k === "h") { pop(e.t, "+" + e.v, "num heal"); healFx(e.t); } });
        later(150, () => deaths.forEach(die));
      });
    };
    const end = () => { clearTimeout(timer); wrap.remove(); onDone(); };
    // ---------- 라운드 뒤로 · 앞으로(사용자 2026-12-03): 전투는 이미 끝까지 계산된 기록 → 그 라운드 처음 장면으로 판을 맞추고 거기서 다시 재생(무작위 없음)
    //   뒤로 = 지금 라운드 처음(이미 처음이면 앞 라운드 처음), 앞으로 = 다음 라운드 처음, 단 본 곳(maxFi)까지만
    const lastR = rec.length ? rec[rec.length - 1].r : 0, curR = () => (fi < rec.length ? rec[fi].r : lastR);
    const startOf = (r) => { const i = rec.findIndex((f) => f.r >= r); return i < 0 ? rec.length : i; };
    const roundTxt = () => `${curR() + 1}라운드${fierce ? " · 격전" : ""}`;
    const bb = wrap.querySelector("#bback"), bf = wrap.querySelector("#bfwd");
    const navUi = () => { bb.disabled = fi <= 0; bf.disabled = fi >= maxFi; };
    const seek = (k) => {
      gen++; clearTimeout(timer);
      board.querySelectorAll(".fx, .num").forEach((n) => n.remove()); skA.innerHTML = ""; skB.innerHTML = "";
      board.classList.add("seek"); // 옮길 때는 미끄러지지 않게
      const st = k > 0 ? rec[k - 1].pos : null;
      ids.forEach((id, i) => {
        const t = map[id], u = b.shown[i], [x, y, hp, dead, sh] = st ? st[i] : [u.x, u.y, t.maxHp, 0, 0];
        t.el.getAnimations().forEach((a) => a.cancel()); t.el.classList.remove("dying", "hitf", "acting");
        t.dead = !!dead; t.el.style.display = dead ? "none" : "";
        t.el.style.left = x * CELL + 2 + "px"; t.el.style.top = y * CELL + 2 + "px";
        t.el.querySelector(".hp i").style.width = Math.max(0, hp / t.maxHp * 100) + "%"; t.el.querySelector(".hp b").style.width = Math.min(100, sh / t.maxHp * 100) + "%";
      });
      void board.offsetWidth; board.classList.remove("seek");
      fi = k; fierce = k > 0 && !!rec[k - 1].sd; wrap.classList.toggle("fierce", fierce);
      wrap.querySelector("#bround").textContent = roundTxt(); navUi();
      if (!paused) timer = setTimeout(tick, 500 / speed);
    };
    bb.onclick = () => { const r = curR(), s0 = startOf(r); seek(fi > s0 ? s0 : startOf(Math.max(0, r - 1))); };
    bf.onclick = () => { const n = Math.min(startOf(curR() + 1), maxFi); if (n > fi) seek(n); };
    const tick = () => { clearTimeout(timer); if (paused) return; if (fi >= rec.length) { timer = setTimeout(end, 700); return; } frame(rec[fi++]); maxFi = Math.max(maxFi, fi); navUi(); timer = setTimeout(tick, 560 / speed); };
    const sb = wrap.querySelector("#bspd"), pb = wrap.querySelector("#bpause");
    sb.onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; sb.textContent = "×" + speed; if (!paused) tick(); };
    pb.onclick = () => { paused = !paused; pb.innerHTML = paused ? PLAY_IMG : PAUSE_IMG; pb.classList.toggle("on", paused); if (!paused) tick(); };
    // X = 포기(사용자 2026-12-03: 건너뛰기처럼 승리가 나오면 안 됨) → 묻는 창, 예 = 패배로 끝, 아니오 = 이어서
    wrap.querySelector("#bskip").onclick = () => {
      if (wrap.querySelector(".bquit")) return;
      const was = paused; paused = true; clearTimeout(timer);
      const d = document.createElement("div"); d.className = "bquit";
      d.innerHTML = `<div class="qbox"><p>포기하시겠습니까?</p><div class="qrow"><button class="btn" id="bqy">예</button><button class="btn" id="bqn">아니오</button></div></div>`;
      wrap.appendChild(d);
      d.querySelector("#bqy").onclick = () => { b.res.winner = "B"; b.quit = true; end(); };
      d.querySelector("#bqn").onclick = () => { d.remove(); paused = was; if (!paused) tick(); };
    };
    navUi();
    timer = setTimeout(tick, 900); // 시작 자리를 잠깐 보여 준 뒤 움직임(사용자)
  }
  return { play };
})());
