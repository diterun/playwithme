// 화면: 영지 마을(아이소) — 비스듬히 내려다본 마을 한 장, 건물 8채(영주성·주점·양조장·생산 구역·창고·공명의 성소·대장간·교환소)
//   건물 그림 = 지금은 코드로 그린 임시 아이소 그림(나중에 제트 그림으로 바꿈: ART[key]에 그림 주소를 넣으면 그 그림을 씀)
//   건물 위: 레벨 배지 · 받을 것 말풍선 · 올릴 수 있으면 ↑. 누르면 건물 창
"use strict";
Object.assign(SMF_V, (() => {
  const R = SMF_R, ST = SMF_S, V = SMF_V, BT = SMF_B;
  // ---------- 아이소 좌표: 마을은 위(영주성)에서 아래(입구)로 긴 띠. u = x − y(가로), v = x + y(세로) ----------
  //   한 칸 = 가로 52 · 세로 26. 건물은 자기 바닥 (0,0)에서 그리고, 놓을 자리(DX, DY)만큼 옮김
  const S0 = 26, OX = 180, OY = 92, VMAX = 34, W = 360, H = OY + VMAX * S0 * 0.5 + 16;
  let DX = 0, DY = 0;
  const P = (x, y, z = 0) => [OX + (x + DX - y - DY) * S0, OY + (x + DX + y + DY) * S0 * 0.5 - z * S0];
  const pts = (...a) => a.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ");
  const poly = (fill, ...a) => `<polygon points="${pts(...a)}" fill="${fill}" stroke="#2a1c10" stroke-width=".8" stroke-linejoin="round"/>`;
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (c) => Math.max(0, Math.min(255, Math.round(c * k))); return "#" + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((c) => c.toString(16).padStart(2, "0")).join(""); };
  // 상자: 바닥 (x0,y0) 크기 w×d, 높이 h, 아래 z0
  function box(x0, y0, w, d, h, col, z0 = 0) {
    const t = z0 + h;
    return poly(shade(col, 0.78), P(x0, y0 + d, z0), P(x0 + w, y0 + d, z0), P(x0 + w, y0 + d, t), P(x0, y0 + d, t)) +
      poly(shade(col, 0.6), P(x0 + w, y0, z0), P(x0 + w, y0 + d, z0), P(x0 + w, y0 + d, t), P(x0 + w, y0, t)) +
      poly(col, P(x0, y0, t), P(x0 + w, y0, t), P(x0 + w, y0 + d, t), P(x0, y0 + d, t));
  }
  function gable(x0, y0, w, d, z, rh, col) { // 박공지붕(용마루가 x 방향)
    const ym = y0 + d / 2, t = z + rh;
    return poly(shade(col, 0.7), P(x0, y0, z), P(x0 + w, y0, z), P(x0 + w, ym, t), P(x0, ym, t)) +
      poly(col, P(x0, y0 + d, z), P(x0 + w, y0 + d, z), P(x0 + w, ym, t), P(x0, ym, t)) +
      poly(shade(col, 0.55), P(x0 + w, y0, z), P(x0 + w, y0 + d, z), P(x0 + w, ym, t));
  }
  function pyramid(x0, y0, w, d, z, rh, col) { // 뿔지붕
    const a = P(x0 + w / 2, y0 + d / 2, z + rh);
    return poly(col, P(x0, y0 + d, z), P(x0 + w, y0 + d, z), a) + poly(shade(col, 0.65), P(x0 + w, y0, z), P(x0 + w, y0 + d, z), a);
  }
  const door = (x0, y0, w, d, col = "#4a2c14") => poly(col, P(x0 + w * 0.42, y0 + d, 0), P(x0 + w * 0.58, y0 + d, 0), P(x0 + w * 0.58, y0 + d, 0.55), P(x0 + w * 0.42, y0 + d, 0.55));
  const win = (x, y, z, col = "#ffd98a") => { const [a, b] = P(x, y, z); return `<rect x="${(a - 3).toFixed(1)}" y="${(b - 4).toFixed(1)}" width="6" height="7" rx="1" fill="${col}" stroke="#2a1c10" stroke-width=".6"/>`; };
  const tower = (x, y, r, h, col, roof) => box(x - r, y - r, 2 * r, 2 * r, h, col) + pyramid(x - r - 0.08, y - r - 0.08, 2 * r + 0.16, 2 * r + 0.16, h, 1.1, roof);
  const at = (u, v, w, d) => [(u + v) / 2 - w / 2, (v - u) / 2 - d / 2, w, d]; // 가운데 (u, v) → 바닥 시작점
  // ---------- 건물 8채(임시 그림, 자기 바닥 기준) ----------
  const B = {
    castle: { at: at(0, 4.6, 3.2, 3.2), top: 4.2, draw: () => box(0.2, 0.2, 2.8, 2.8, 1.2, "#9a9284") + tower(0.2, 0.2, 0.45, 2, "#a29a8c", "#3e5e9a") + box(0.9, 0.9, 1.6, 1.6, 2.4, "#aaa294") + pyramid(0.8, 0.8, 1.8, 1.8, 2.4, 1.3, "#3e5e9a") + tower(3.0, 0.2, 0.45, 2, "#a29a8c", "#3e5e9a") + tower(0.2, 3.0, 0.45, 2, "#a29a8c", "#3e5e9a") + tower(3.0, 3.0, 0.45, 2, "#a29a8c", "#3e5e9a") + door(0.2, 0.2, 2.8, 2.8, "#3a2410") + win(1.0, 3.0, 0.8) + win(3.0, 1.0, 0.8) },
    tavern: { at: at(3.5, 11, 2.2, 1.7), top: 2.3, draw: () => box(0, 0, 2.2, 1.7, 1.2, "#c8a878") + gable(-0.1, -0.1, 2.4, 1.9, 1.2, 0.9, "#a0482c") + door(0, 0, 2.2, 1.7) + win(0.5, 1.7, 0.8) + win(1.7, 1.7, 0.8) + win(2.2, 0.8, 0.8) + (() => { const [a, b] = P(2.3, 1.5, 1.0); return `<rect x="${a - 1}" y="${b - 5}" width="11" height="8" rx="1.5" fill="#e0b040" stroke="#2a1c10" stroke-width=".6"/>`; })() },
    brew: { at: at(-3.5, 11, 1.5, 1.6), top: 2.0, draw: () => box(0, 0, 1.4, 1.6, 1.0, "#b08858") + pyramid(-0.1, -0.1, 1.6, 1.8, 1.0, 0.9, "#7a5a2a") + door(0, 0, 1.4, 1.6) + (() => { const [a, b] = P(0.4, 1.9, 0); return `<ellipse cx="${a}" cy="${b - 6}" rx="6" ry="7" fill="#8a5a2a" stroke="#2a1c10" stroke-width=".7"/><path d="M${a - 6} ${b - 9} H${a + 6} M${a - 6} ${b - 4} H${a + 6}" stroke="#3a2410" stroke-width="1"/>`; })() },
    smith: { at: at(3.5, 17, 1.5, 1.5), top: 2.3, draw: () => box(0, 0, 1.5, 1.5, 1.0, "#8a7a6a") + gable(-0.1, -0.1, 1.7, 1.7, 1.0, 0.7, "#5a4a3a") + box(0.2, 0.1, 0.35, 0.35, 2.1, "#6a5a4a") + door(0, 0, 1.5, 1.5, "#ff8a3a") + (() => { const [a, b] = P(0.37, 0.27, 2.3); return `<circle cx="${a}" cy="${b - 3}" r="4" fill="#bbb" opacity=".6"/><circle cx="${a + 4}" cy="${b - 10}" r="5" fill="#bbb" opacity=".4"/>`; })() },
    sanct: { at: at(-3.5, 17, 1.7, 1.7), top: 3.0, draw: () => box(0, 0, 1.7, 1.7, 1.3, "#d8d0c0") + pyramid(-0.1, -0.1, 1.9, 1.9, 1.3, 1.0, "#6a5aa8") + door(0, 0, 1.7, 1.7, "#3a3060") + (() => { const [a, b] = P(0.85, 0.85, 2.55); return `<circle cx="${a}" cy="${b - 3}" r="11" fill="#9ee8ff" opacity=".25"/><path d="M${a} ${b - 12} L${a + 5} ${b - 3} L${a} ${b + 4} L${a - 5} ${b - 3} Z" fill="#9ee8ff" stroke="#fff" stroke-width=".8"/>`; })() },
    store: { at: at(3.5, 23, 2.0, 1.5), top: 2.1, draw: () => box(0, 0, 2.0, 1.5, 1.1, "#a04a3a") + gable(-0.1, -0.1, 2.2, 1.7, 1.1, 0.8, "#5a3a2a") + door(0, 0, 2.0, 1.5, "#e8d8b0") + (() => { const [a, b] = P(2.3, 1.2, 0); return `<rect x="${a - 3}" y="${b - 8}" width="8" height="7" fill="#c89858" stroke="#2a1c10" stroke-width=".6"/>`; })() },
    prod: { at: at(-3.4, 23, 3.0, 1.6), top: 1.9, draw: () => poly("#c8b050", P(-0.1, 0), P(1.3, 0), P(1.3, 1.6), P(-0.1, 1.6)) + `<path d="M${pts(P(0.15, 0.2))} L${pts(P(0.15, 1.4))} M${pts(P(0.55, 0.2))} L${pts(P(0.55, 1.4))} M${pts(P(0.95, 0.2))} L${pts(P(0.95, 1.4))}" stroke="#8a7a30" stroke-width="1"/>` + box(1.5, 0.1, 1.3, 1.2, 0.9, "#b89868") + gable(1.4, 0, 1.5, 1.4, 0.9, 0.7, "#7a8a3a") + door(1.5, 0.1, 1.3, 1.2) + box(3.0, 0.5, 0.5, 0.5, 0.4, "#9a7a4a") + (() => { const [a, b] = P(2.3, 1.6, 0); return `<path d="M${a - 7} ${b} L${a} ${b - 11} L${a + 7} ${b} Z" fill="#7fd8ff" stroke="#2a1c10" stroke-width=".7"/>`; })() },
    exch: { at: at(3.2, 29, 1.6, 1.6), top: 2.0, draw: () => box(0, 0, 1.6, 1.6, 0.5, "#8a6a40") + pyramid(-0.2, -0.2, 2.0, 2.0, 0.9, 1.1, "#d84a4a") + (() => { const a = P(0, 1.6, 0.5), b = P(1.6, 1.6, 0.5), c = P(1.6, 0, 0.5); return `<path d="M${pts(a)} L${pts(P(0, 1.6, 0.9))} M${pts(b)} L${pts(P(1.6, 1.6, 0.9))} M${pts(c)} L${pts(P(1.6, 0, 0.9))}" stroke="#4a2c14" stroke-width="1.5"/>`; })() },
  };
  // 민가(꾸밈, 누를 수 없음)
  const HOUSES = [[-3.4, 29, "#c0a070", "#8a4a2a"], [-5.6, 26, "#b8a888", "#5a6a8a"], [5.7, 20, "#c8b090", "#7a3a2a"], [-5.7, 14, "#b09070", "#6a7a3a"], [5.7, 8, "#c0a888", "#5a4a8a"], [-1.8, 32, "#b8a078", "#8a5a2a"]];
  const house = (c1, c2) => box(0, 0, 1.1, 1.0, 0.8, c1) + gable(-0.08, -0.08, 1.26, 1.16, 0.8, 0.6, c2) + door(0, 0, 1.1, 1.0);
  const ORDER = Object.keys(B).sort((a, b) => (B[a].at[0] + B[a].at[1]) - (B[b].at[0] + B[b].at[1])); // 뒤에서 앞으로 그림
  const NAME = { castle: "영주성", tavern: "주점", brew: "양조장", sanct: "공명의 성소", prod: "생산 구역", smith: "대장간", store: "창고", exch: "교환소" };
  const ART = {}; // key → 그림 주소(제트), 있으면 코드 그림 대신
  // 마을 전체 바탕 그림(제트가 코드 그림을 바탕으로 다시 그린 한 장). 있으면 땅·건물을 이 그림으로, 위에는 누르는 영역·배지만
  //   V.villageBg = false 로 두면 코드 그림(비교용)
  const BG = "img/village/village.jpg";
  // 바탕 그림 속 건물 자리(장면 좌표 360×550, 사각형 x0,y0,x1,y1). 그림을 바꾸면 이것도 다시 잡음
  const BGPOS = { castle: [85, 45, 275, 190], tavern: [215, 165, 305, 250], brew: [45, 185, 135, 250], sanct: [45, 245, 125, 335], smith: [225, 250, 315, 330], prod: [50, 335, 150, 420], store: [220, 330, 320, 420], exch: [215, 420, 305, 505] };
  // ---------- 땅: 풀밭 띠 · 큰길 · 광장 · 뒤쪽 산맥 · 양옆 숲 ----------
  function ground() {
    DX = DY = 0;
    let g = `<path d="M0 74 L36 30 L66 56 L106 12 L146 52 L176 28 L206 60 L242 18 L282 56 L314 30 L360 70 L360 120 L0 120 Z" fill="#3a4250"/><path d="M106 12 L120 26 L94 30 Z M242 18 L256 32 L230 34 Z" fill="#e8eef4" opacity=".85"/>`;
    for (let x = -2; x < 22; x++) for (let y = -2; y < 22; y++) {
      const u = x + 0.5 - (y + 0.5), v = x + 0.5 + (y + 0.5);
      if (v < 0 || v > VMAX || Math.abs(u) > 7.5) continue;
      g += `<polygon points="${pts(P(x, y), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1))}" fill="${(x + y) % 2 ? "#5f8a3e" : "#679444"}"/>`;
    }
    const UV = (u, v) => P((u + v) / 2, (v - u) / 2);
    const road = (a, b, w = 11) => `<path d="M${pts(UV(...a))} L${pts(UV(...b))}" stroke="#b89a68" stroke-width="${w}" stroke-linecap="round"/>`;
    g += road([0, 5], [0, VMAX]); // 큰길: 영주성 → 입구
    for (const k of Object.keys(B)) if (k !== "castle") { const [x, y, w, d] = B[k].at; const u = x + w / 2 - (y + d / 2), v = x + w / 2 + y + d / 2; g += road([0, v], [u, v], 8); }
    const [px, py] = UV(0, 14);
    g += `<ellipse cx="${px}" cy="${py}" rx="34" ry="17" fill="#c8ae7c" stroke="#8a7048" stroke-width="1"/><ellipse cx="${px}" cy="${py - 2}" rx="14" ry="7" fill="#6ab8e0" stroke="#4a6a8a" stroke-width="1"/><rect x="${px - 2}" y="${py - 15}" width="4" height="12" fill="#9a9284"/>`;
    // 양옆 숲(엘프 숲 · 산맥 기슭)
    for (let i = 0; i < 16; i++) for (const s of [-1, 1]) { const [tx, ty] = UV(s * (6.6 + (i % 2) * 0.6), 2 + i * 2.1); g += `<path d="M${tx - 9} ${ty} l9 -24 l9 24 Z" fill="${s < 0 ? "#2e5a2e" : "#3a6a34"}" stroke="#1c3a1c" stroke-width=".7"/>`; }
    // 입구 문
    const [gx, gy] = UV(0, VMAX - 0.6);
    g += `<rect x="${gx - 22}" y="${gy - 26}" width="6" height="26" fill="#6a4a2a"/><rect x="${gx + 16}" y="${gy - 26}" width="6" height="26" fill="#6a4a2a"/><rect x="${gx - 24}" y="${gy - 30}" width="48" height="6" rx="2" fill="#8a5a2a" stroke="#2a1c10" stroke-width=".6"/>`;
    return g;
  }
  // ---------- 상태: 받을 것 · 올리기 ----------
  // 생산 칸 아이콘 = 작은 건물(박공지붕 집)
  const SLOT_ICON = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M5 15 L16 5 L27 15 Z" fill="#b8503a" stroke="#2a1c10" stroke-width="1.6" stroke-linejoin="round"/><rect x="8" y="15" width="16" height="12" fill="#d8b887" stroke="#2a1c10" stroke-width="1.6"/><rect x="14" y="19" width="5" height="8" fill="#5a3418"/><rect x="21" y="7" width="3" height="5" fill="#7a6a5a" stroke="#2a1c10" stroke-width="1"/></svg>`);
  const RES_URL = (k) => R.ui("resource", R.RES_ICON[k]);
  function state(k) {
    const S = ST.S, out = { lv: k === "tavern" ? null : k === "prod" ? Math.min(...S.prod.map((p) => p.lv)) : S.b[k], bubble: null, up: false }; // 생산 구역 = 칸 중 가장 낮은 레벨
    out.max = k === "tavern" || (out.lv != null && out.lv >= (k === "prod" ? 20 : R.BUILD[k].max)); // 주점 = 레벨 없음 → 늘 MAX(건물이 있다는 표시, 사용자)
    const canUp = (key) => { const u = ST.upInfo(key); return !u.max && !u.blocked && S.res.gold >= u.cost; };
    if (k === "castle") { out.up = canUp("castle"); if (S.castleHeld >= R.castleGoldH(S.b.castle)) out.bubble = "gold"; }
    else if (k === "brew") { out.up = canUp("brew"); if (S.brewTaken !== ST.dayKey()) out.bubble = "wine"; }
    else if (k === "prod") { out.up = S.prod.some((p, i) => canUp("prod" + i)); const full = S.prod.filter((p) => p.held >= R.prodRate(p.type, p.lv)); if (full.length) out.bubble = full.sort((a, b) => b.held - a.held)[0].type; }
    else if (k !== "tavern") out.up = canUp(k);
    return out;
  }
  function scene(opt = {}) {
    const bg = !opt.plain && V.villageBg !== false && BG;
    let g = bg ? `<image href="${BG}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none"/>` : ground();
    // 건물 + 민가를 뒤에서 앞으로
    const items = ORDER.map((k) => ({ k, s: B[k].at[0] + B[k].at[1] })).concat(HOUSES.map((h, i) => ({ h: i, s: h[1] })));
    items.sort((a, b) => a.s - b.s);
    for (const it of items) {
      if (bg && it.h != null) continue;
      if (it.h != null) { const [u, v, c1, c2] = HOUSES[it.h]; [DX, DY] = at(u, v, 1.1, 1.0); g += house(c1, c2); continue; }
      const k = it.k, b = B[k], [x, y, w, d] = b.at, st = opt.plain ? {} : state(k);
      DX = x; DY = y; const r = bg && BGPOS[k], body = r ? `<rect x="${r[0]}" y="${r[1]}" width="${r[2] - r[0]}" height="${r[3] - r[1]}" fill="#fff" opacity="0"/>` : ART[k] ? "" : b.draw();
      DX = DY = 0; const [ax, ay] = r ? [(r[0] + r[2]) / 2, r[1] + 20] : P(x + w / 2, y + d / 2, b.top);
      g += `<g class="bld" data-b="${k}" data-tip="${NAME[k]}${st.max ? " MAX" : st.lv ? " " + st.lv : ""}">`;
      g += ART[k] ? `<image href="${ART[k]}" x="${ax - 50}" y="${ay - 12}" width="100" height="100"/>` : body;
      if (st.max) g += `<g class="lvb"><rect x="${ax - 38}" y="${ay - 11}" width="34" height="18" rx="9" fill="#2a2016" stroke="#ffd040" stroke-width="1.4"/><text x="${ax - 21}" y="${ay + 2.5}" text-anchor="middle" font-size="11" font-weight="900" fill="#ffd040">MAX</text></g>`;
      else if (st.lv) g += `<g class="lvb"><circle cx="${ax - 20}" cy="${ay - 2}" r="10" fill="#2a2016" stroke="#d8b25a" stroke-width="1.4"/><text x="${ax - 20}" y="${ay + 2.5}" text-anchor="middle" font-size="12" font-weight="800" fill="#f0d890">${st.lv}</text></g>`;
      if (st.up) g += `<path d="M${ax + 20} ${ay - 11} l8 9 h-4.5 v7 h-7 v-7 h-4.5 Z" fill="#7ae07a" stroke="#1c3a1c" stroke-width=".9"/>`;
      if (st.bubble) g += `<g class="bub"><circle cx="${ax}" cy="${ay - 20}" r="13" fill="#fff8e6" stroke="#8a6a30" stroke-width="1.2"/><path d="M${ax - 4} ${ay - 9} L${ax} ${ay - 3} L${ax + 4} ${ay - 9} Z" fill="#fff8e6"/><image href="${RES_URL(st.bubble)}" x="${ax - 9}" y="${ay - 29}" width="18" height="18"/></g>`;
      g += `</g>`;
    }
    return `<svg class="village" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${g}</svg>`;
  }
  // ---------- 건물 창 ----------
  const bar = (v, max, cls = "") => `<span class="vbar2 ${cls}"><i style="width:${Math.min(100, (v / Math.max(1, max)) * 100)}%"></i></span>`;
  function upRow(key, after) {
    const S = ST.S, u = ST.upInfo(key);
    if (u.max) return `<div class="upr"><span class="sub">최대</span></div>`;
    return `<div class="upr">${u.blocked ? `<span class="need">영주성 ${(key === "castle" ? S.b.castle : key.startsWith("prod") ? S.prod[+key.slice(4)].lv : S.b[key]) + 1}</span>` : ""}<button class="btn" data-upk="${key}" ${S.res.gold < u.cost || u.blocked ? "disabled" : ""}><img src="${R.ui("button", "levelup")}" alt="">${V.resImg("gold")}${V.fmt(u.cost)}</button></div>`;
  }
  function bindUp(box, re) { box.querySelectorAll("[data-upk]").forEach((b) => (b.onclick = () => { if (ST.up(b.dataset.upk)) { V.bar(); re(); } })); }
  // 관리인 그림(일본풍, 건물 안쪽 배경): 있으면 창 위쪽 띠 그림 + 그 위에 이름·레벨·닫기
  const KEEPER = ["castle", "tavern", "brew", "prod", "store", "smith", "sanct", "exch"]; // 그림이 있는 건물 key → img/village/keeper_<key>.jpg
  function head(k, lv) {
    const lt = lv != null ? ` <span class="lvtag${lv >= (k === "prod" ? 20 : (R.BUILD[k] || {}).max || 99) ? " max" : ""}">${lv >= (k === "prod" ? 20 : (R.BUILD[k] || {}).max || 99) ? "MAX" : lv}</span>` : "";
    if (KEEPER.includes(k)) return `<div class="keeper" style="background-image:url(img/village/keeper_${k}.jpg)"><b class="bh">${NAME[k]}${lt}</b><button class="ibtn" id="wclose"><img src="${R.ui("button", "close")}" alt="" style="width:30px;height:30px"></button></div>`;
    return `<div class="row"><b class="grow bh">${NAME[k]}${lt}</b><button class="ibtn" id="wclose"><img src="${R.ui("button", "close")}" alt="" style="width:30px;height:30px"></button></div>`;
  }
  // 조각 = 성급 색 보석(안에 성급 숫자). 교환소 품목 그림은 임시(카드 = 뒷면 + 성급 색 테두리)
  const SCOL = ["", "#e8e8e8", "#5fe07a", "#4aa8ff", "#c070ff", "#ffd040"];
  const SHARD = (n) => `<img class="shard" alt="" src="data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M16 2 L28 12 L16 30 L4 12 Z" fill="${SCOL[n]}" stroke="#2a1c10" stroke-width="1.5"/><path d="M4 12 H28 M16 2 L11 12 L16 30 L21 12 Z" fill="none" stroke="#2a1c1066" stroke-width="1"/><text x="16" y="19" text-anchor="middle" font-size="10" font-weight="900" font-family="sans-serif" fill="#2a1c10">${n}</text></svg>`)}">`;
  // 지정 영입권 = 봉인된 카드팩(그림이 생기면 img/ui/exch/pick.png로 바꿈)
  const PACK = (window.SMF_PAINTED || []).includes("exch/pick") ? "img/ui/exch/pick.png" : "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a2a3a"/><stop offset=".5" stop-color="#c84a5a"/><stop offset="1" stop-color="#5a1a2a"/></linearGradient></defs><path d="M14 8 l3 -3 l3 3 l3 -3 l3 3 l3 -3 l3 3 l3 -3 l3 3 l3 -3 l3 3 l3 -3 l3 3 V56 l-3 3 l-3 -3 l-3 3 l-3 -3 l-3 3 l-3 -3 l-3 3 l-3 -3 l-3 3 l-3 -3 l-3 3 l-3 -3 Z" fill="url(#g)" stroke="#2a1010" stroke-width="1.5"/><rect x="14" y="13" width="36" height="3" fill="#e8c46a"/><rect x="14" y="48" width="36" height="3" fill="#e8c46a"/><path d="M14 22 L50 18 L50 26 L14 30 Z" fill="#ffffff22"/><circle cx="32" cy="32" r="10" fill="#2a1010" stroke="#e8c46a" stroke-width="2"/><path d="M32 24 l2.4 5.2 5.6 .6 -4.2 3.8 1.2 5.6 -5 -2.9 -5 2.9 1.2 -5.6 -4.2 -3.8 5.6 -.6 Z" fill="#ffd040"/></svg>`);
  const EXICON = (key) => {
    const c = { card2: 2, card3: 3, card4: 4, same4: 4, same5: 5 }[key];
    if (c) return `<span class="excard" style="border-color:${SCOL[c]}"><b>★${c}</b></span>`;
    if (key === "pick") return `<img src="${PACK}" alt="">`;
    return `<img src="${R.ui("button", { book: "codex", pack: "collect", moon4: "gradeup", moon5: "gradeup" }[key])}" alt="">`;
  };
  // 교환소 사기: 카드 = 뽑기 연출, 경험치 책 = 영웅 고르기(30레벨 빼고), 지정권 = 집단 고르기 창
  const short = () => V.toast("조각이 모자라요");
  const MULTI = new Set(["card2", "card3", "book"]); // 1개 / 10개 버튼
  function exch(key, back, cnt = 1) { // 경험치 책 10권 = 30레벨까지 10권을 다 못 받는 영웅은 목록에서 뺌
    if (key === "book") return sanctPick(back, (id) => { if (!ST.exchBuy("book", id, cnt)) short(); }, Object.keys(ST.S.heroes).filter((id) => ST.expLeft(id) < 1000 * cnt || ST.S.heroes[id].lv >= 30));
    if (key === "pick") return pickWin(back);
    const r = ST.exchBuy(key, null, cnt); if (!r) return short();
    V.bar(); if (r === true) back(); else V.showPulls(r, back);
  }
  let pkTab = "fac";
  function pickWin(back) {
    const sh = ST.S.shards || {}, G = Object.fromEntries(ST.pickGroups());
    const ico = (v) => (pkTab === "race" ? V.raceTag(v) : `<img src="${pkTab === "fac" ? R.ui("faction", R.FAC_KEY[v]) : R.ui("element", R.EL_KEY[v])}" alt="">`);
    const h = `<div class="row"><b class="grow bh">지정 영입권</b><span>${SHARD(2)}${V.fmt(sh[2] || 0)}</span><button class="ibtn" id="wclose"><img src="${R.ui("button", "close")}" alt="" style="width:30px;height:30px"></button></div>
      <div class="chips smtabs">${[["fac", "소속"], ["el", "속성"], ["race", "종족"]].map(([k, n]) => `<button class="chip${k === pkTab ? " on" : ""}" data-pt="${k}">${n}</button>`).join("")}</div>
      <div class="exlist">${G[pkTab].map((g) => `<div class="itrow${g.done ? " off" : ""}" data-pv="${g.v}">${pkTab === "race" ? `<div class="grow pkrace">${V.raceTag(g.v)}</div>` : `<span class="itimg pkic">${ico(g.v)}</span><div class="grow">${g.v}</div>`}<span class="excost${(sh[2] || 0) < g.cost ? " short" : ""}">${SHARD(2)}${g.cost}</span></div>`).join("")}</div>`;
    V.modal(h, (box) => {
      box.classList.add("wbox", "pkbox"); // 탭을 바꿔도 창 크기 그대로
      box.querySelector("#wclose").onclick = back;
      const mo = V.$("modal"); mo.onclick = (e) => { if (e.target === mo) back(); };
      box.querySelectorAll("[data-pt]").forEach((b) => (b.onclick = () => { pkTab = b.dataset.pt; pickWin(back); }));
      box.querySelectorAll("[data-pv]").forEach((r) => (r.onclick = () => { if (r.classList.contains("off")) return; const out = ST.exchBuy("pick", [pkTab, r.dataset.pv]); if (!out) return short(); V.bar(); V.showPulls(out, () => pickWin(back)); }));
    });
  }
  function open(k, back) {
    const S = ST.S, re = () => open(k, back), done = () => { V.close(); back(); };
    let h = "";
    if (k === "castle") {
      const cl = S.b.castle, cap = R.castleGoldH(cl) * R.holdH(cl);
      h = head(k, cl) + `<div class="wstats"><span data-tip="출정 인원"><img src="${R.ui("tab", "hero")}" alt="">${R.party(cl)}</span><span data-tip="생산 칸"><img src="${SLOT_ICON}" alt="">${R.slots(cl)}</span><span data-tip="시간당 금화"><img src="${RES_URL("gold")}" alt="">${Math.round(R.castleGoldH(cl))}</span></div>
        <div class="wbar" data-tip="${V.fmt(S.castleHeld)} / ${V.fmt(cap)}"><img src="${RES_URL("gold")}" alt="">${bar(S.castleHeld, cap)}</div>` + upRow("castle");
    } else if (k === "tavern") {
      h = head(k, Infinity) + `<div class="wstats"><span data-tip="술"><img src="${RES_URL("wine")}" alt="">${V.fmt(S.res.wine)}</span></div><div class="row" style="justify-content:center;gap:10px"><button class="btn big" data-pull="1"><img src="${R.ui("button", "recruit")}" alt="">1</button><button class="btn big" data-pull="10"><img src="${R.ui("button", "recruit")}" alt="">10</button></div>`;
    } else if (k === "brew") {
      h = head(k, S.b.brew) + `<div class="wstats"><span data-tip="하루 술"><img src="${RES_URL("wine")}" alt="">${R.brewDay(S.b.brew)}</span>${S.brewTaken === ST.dayKey() ? `<span class="ok" data-tip="오늘 받음">✔</span>` : ""}</div>` + upRow("brew");
    } else if (k === "store") {
      const cap = R.storeCap(S.b.store);
      h = head(k, S.b.store) + ["빵", "철", "마나석"].map((r) => `<div class="wbar" data-tip="${V.fmt(S.res[r])} / ${V.fmt(cap)}"><img src="${RES_URL(r)}" alt="">${bar(S.res[r], cap)}</div>`).join("") + upRow("store");
    } else if (k === "smith") {
      h = head(k, S.b.smith) + `<div class="row" style="justify-content:center"><button class="btn big" id="shop"><img src="${R.itemImg({ slot: "weapon", line: "phys", q: 0 })}" alt="">상점</button></div>` + upRow("smith");
    } else if (k === "prod") {
      h = head(k, Math.min(...S.prod.map((p) => p.lv))) + `<div class="ptiles">${S.prod.map((p, i) => `<div class="ptile${p.held >= R.prodRate(p.type, p.lv) ? " full" : ""}" data-pi="${i}" data-tip="${R.PROD[p.type]} ${p.lv}"><img src="${RES_URL(p.type)}" alt=""><span class="lvtag">${p.lv}</span>${bar(p.held, R.prodRate(p.type, p.lv) * R.holdH(p.lv))}</div>`).join("")}</div>`;
    } else if (k === "sanct") {
      const L = ST.sanctList(), n = R.sanctSlots(S.b.sanct);
      h = head(k, S.b.sanct) + `<div class="wstats"><span data-tip="훈련생"><img src="${R.ui("tab", "hero")}" alt="">${L.length} / ${n}</span><span data-tip="받는 경험치"><b class="ok">${Math.round(R.sanctPct() * 100)}%</b></span><span class="grow"></span><button class="btn sm" id="sauto" ${L.length < n ? "" : "disabled"}>자동 배치</button></div>
        <div class="sgrid">${Array.from({ length: n }, (_, i) => L[i] ? `<span class="sl" data-sd="${L[i]}" data-tip="${R.BYID[L[i]].name} Lv ${S.heroes[L[i]].lv}"><span class="face" style="${BT.heroFace(L[i])}"></span></span>` : `<span class="sl empty" data-sa="1"><span class="face"></span></span>`).join("")}</div>` + upRow("sanct");
    } else if (k === "exch") { // 교환소: 조각으로 사기. 한 달 제한(지정권 집단마다 · 이달의 영웅) = 산 달엔 회색
      const sh = S.shards || {}, L = S.b.exch, mo = ST.moon(), pg = ST.pickGroups().flatMap(([, g]) => g.map((x) => x.cost));
      h = head(k, L) + `<div class="wstats shrow">${[1, 2, 3, 4, 5].map((n) => `<span data-tip="★${n} 조각">${SHARD(n)}${V.fmt(Math.floor(sh[n] || 0))}</span>`).join("")}</div>
        <div class="exlist">${R.EXCH.map(([key, name, n, cost, need, tip]) => {
          const isMoon = key === "moon", c = isMoon ? mo.cost : cost, done = isMoon && mo.done, open = L >= need;
          const price = key === "pick" ? `${Math.min(...pg)}~${Math.max(...pg)}` : V.fmt(c), short = key !== "pick" && (sh[n] || 0) < c;
          const icon = isMoon ? `<span class="face sf" style="${BT.heroFace(mo.id)}"></span>` : EXICON(key);
          const label = isMoon ? `${name}<div class="sub"><span class="stars">${"★".repeat(mo.star)}</span> ${R.BYID[mo.id].name}</div>` : name;
          return `<div class="itrow${open && !done ? "" : " off"}" data-ex="${key}"${tip ? ` data-tip="${V.tipAttr(tip)}"` : ""}><span class="itimg">${icon}</span><div class="grow">${label}${open ? "" : `<div class="need">교환소 ${need}</div>`}</div>${MULTI.has(key) && open ? [1, 10].map((m) => `<button class="btn sm exb" data-exn="${key},${m}" ${(sh[n] || 0) >= c * m ? "" : "disabled"}><b>${m}</b>${SHARD(n)}${V.fmt(c * m)}</button>`).join("") : `<span class="excost${short ? " short" : ""}">${SHARD(n)}${price}</span>`}</div>`;
        }).join("")}</div>` + upRow(k);
    } else h = head(k, S.b[k]) + upRow(k);
    V.modal(h, (box) => {
      box.classList.add("wbox");
      box.querySelector("#wclose").onclick = done;
      const mo = V.$("modal"); mo.onclick = (e) => { if (e.target === mo) done(); };
      bindUp(box, re);
      box.querySelectorAll("[data-pull]").forEach((b) => (b.onclick = () => { const r = ST.recruit(+b.dataset.pull); if (!r) { V.toast("술이 모자라요"); return; } V.bar(); V.showPulls(r, re); }));
      const shop = box.querySelector("#shop"); if (shop) shop.onclick = () => V.smith(re);
      box.querySelectorAll("[data-pi]").forEach((t) => (t.onclick = () => slot(+t.dataset.pi, re)));
      box.querySelectorAll("[data-sd]").forEach((t) => (t.onclick = () => { ST.sanctDel(t.dataset.sd); re(); }));
      box.querySelectorAll("[data-sa]").forEach((t) => (t.onclick = () => sanctPick(re, (id) => ST.sanctAdd(id), ST.sanctList())));
      box.querySelectorAll("[data-ex]").forEach((r) => (r.onclick = () => { if (r.classList.contains("off") || MULTI.has(r.dataset.ex)) return; exch(r.dataset.ex, re); }));
      box.querySelectorAll("[data-exn]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const [key, m] = b.dataset.exn.split(","); exch(key, re, +m); }));
      const sa = box.querySelector("#sauto"); if (sa) sa.onclick = () => { ST.sanctAuto(); re(); };
    });
  }
  // 성소 훈련생 고르기: 이름 검색 + 정렬 · 모아보기(영웅 탭과 같은 칩). 가진 영웅 중 이미 훈련생인 영웅은 뺌
  const SORTS = [["star", "성급"], ["lv", "레벨"], ["grade", "등급"], ["got", "얻은 순"], ["name", "이름"]];
  const sv = { q: "", sort: "star", desc: true, panel: null, f: { cls: [], el: [], star: [], race: [], fac: [] } };
  function sanctPick(back, onPick, L) { // 성소 훈련생 · 경험치 책 대상 고르기(L = 뺄 영웅)
    const S = ST.S, H = S.heroes;
    const h = `<div class="row"><input id="sq" class="grow sq" type="search" autocomplete="off" value="${sv.q.replace(/"/g, "&quot;")}"><button class="ibtn" id="wclose"><img src="${R.ui("button", "close")}" alt="" style="width:30px;height:30px"></button></div><div class="sbody"></div>`;
    V.modal(h, (box) => {
      box.classList.add("wbox", "fixh"); // 검색·정렬·모아보기를 바꿔도 창 크기 그대로
      const body = box.querySelector(".sbody"), inp = box.querySelector("#sq");
      const draw = () => {
        const q = sv.q.trim(), nf = V.nF(sv.f);
        const key = { star: (id) => R.BYID[id].star * 1000 + H[id].lv, lv: (id) => H[id].lv * 10 + H[id].grade, grade: (id) => H[id].grade * 100 + H[id].lv, got: (id) => H[id].got || 0, name: null }[sv.sort];
        const ids = Object.keys(H).filter((id) => !L.includes(id) && (!q || R.BYID[id].name.includes(q)) && V.matchF(sv.f, R.BYID[id]));
        ids.sort(key ? (a, b) => (key(a) - key(b)) * (sv.desc ? -1 : 1) || R.BYID[a].name.localeCompare(R.BYID[b].name, "ko") : (a, b) => R.BYID[a].name.localeCompare(R.BYID[b].name, "ko") * (sv.desc ? -1 : 1));
        let t = `<div class="htool"><button class="ibtn tbtn${sv.panel === "sort" ? " on" : ""}" data-sp="sort"><img src="${R.ui("button", "sort")}" alt=""></button><button class="ibtn tbtn${sv.panel === "filter" || nf ? " on" : ""}" data-sp="filter"><img src="${R.ui("button", "filter")}" alt="">${nf ? `<b class="dot">${nf}</b>` : ""}</button><span class="grow cnt">${ids.length}</span></div>`;
        if (sv.panel === "sort") t += `<div class="hpanel chips">${SORTS.map(([k, n]) => `<button class="chip${sv.sort === k ? " on" : ""}" data-sort="${k}">${n}${sv.sort === k ? (sv.desc ? " ▼" : " ▲") : ""}</button>`).join("")}</div>`;
        if (sv.panel === "filter") t += V.filterHtml(sv.f);
        t += `<div class="slist">${ids.map((id) => `<div class="itrow" data-pk="${id}"><span class="face sf" style="${BT.heroFace(id)}"></span><div class="grow"><span class="stars">${"★".repeat(R.BYID[id].star)}</span> <b>${R.BYID[id].name}</b></div><span class="lv"><small>Lv</small>${H[id].lv}</span></div>`).join("") || `<div class="sub" style="padding:10px">-</div>`}</div>`;
        body.innerHTML = t;
        body.querySelectorAll("[data-sp]").forEach((b) => (b.onclick = () => { sv.panel = sv.panel === b.dataset.sp ? null : b.dataset.sp; draw(); }));
        body.querySelectorAll("[data-sort]").forEach((b) => (b.onclick = () => { if (sv.sort === b.dataset.sort) sv.desc = !sv.desc; else { sv.sort = b.dataset.sort; sv.desc = b.dataset.sort !== "name"; } draw(); }));
        V.bindFilter(body, sv.f, draw);
        body.querySelectorAll("[data-pk]").forEach((r) => (r.onclick = () => { onPick(r.dataset.pk); back(); }));
      };
      inp.oninput = () => { sv.q = inp.value; draw(); };
      draw(); inp.focus();
      box.querySelector("#wclose").onclick = back;
      const mo = V.$("modal"); mo.onclick = (e) => { if (e.target === mo) back(); };
    });
  }
  // 생산 칸 하나: 쌓인 양 · 올리기 · 종류 바꾸기(25%)
  function slot(i, back) {
    const S = ST.S, p = S.prod[i], cap = R.prodRate(p.type, p.lv) * R.holdH(p.lv), re = () => slot(i, back), c = ST.changeCost(i);
    let h = `<div class="row"><img class="bigres" src="${RES_URL(p.type)}" alt=""><b class="grow bh">${R.PROD[p.type]} <span class="lvtag">${p.lv}</span></b><button class="ibtn" id="wclose"><img src="${R.ui("button", "close")}" alt="" style="width:30px;height:30px"></button></div>
      <div class="wstats"><span data-tip="시간당"><img src="${RES_URL(p.type)}" alt="">${Math.round(R.prodRate(p.type, p.lv))}</span></div>
      <div class="wbar" data-tip="${V.fmt(p.held)} / ${V.fmt(cap)}"><img src="${RES_URL(p.type)}" alt="">${bar(p.held, cap)}</div>` + upRow("prod" + i);
    h += `<div class="chg">${["빵", "철", "마나석"].filter((r) => r !== p.type).map((r) => `<button class="btn" data-chg="${r}" ${S.res.gold < c ? "disabled" : ""} data-tip="${R.PROD[r]}"><img src="${RES_URL(p.type)}" alt="">→<img src="${RES_URL(r)}" alt="">${c ? `${V.resImg("gold")}${V.fmt(c)}` : ""}</button>`).join("")}</div>`;
    V.modal(h, (box) => {
      box.classList.add("wbox");
      box.querySelector("#wclose").onclick = back;
      const mo = V.$("modal"); mo.onclick = (e) => { if (e.target === mo) back(); };
      bindUp(box, re);
      box.querySelectorAll("[data-chg]").forEach((b) => (b.onclick = () => { if (ST.changeProd(i, b.dataset.chg)) { V.bar(); re(); } }));
    });
  }
  return { villageScene: scene, villageOpen: open, shardImg: SHARD, heroPick: sanctPick };
})());
