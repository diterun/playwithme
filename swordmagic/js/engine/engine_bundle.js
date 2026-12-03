// 자동 생성: 도구/전투/엔진/build_web.py (직접 고치지 말 것)
(function () {
const __mods = {}, __cache = {};
function __req(n) { n = n.replace(/^\.\//, ''); if (n in __cache) return __cache[n].exports; const m = { exports: {} }; __cache[n] = m; __mods[n](m, m.exports, __req); return m.exports; }
__mods['fs'] = (m) => { m.exports = { existsSync: () => true }; };
__mods['path'] = (m) => { m.exports = { join: (...a) => a.join('/') }; };
const __dirname = '.';
__mods['data'] = function (module, exports, require) {

const BASE = window.HERO_BASE;
let SAVED = window.HERO_SAVED;
if (false) try {
  const ls = JSON.parse(localStorage.getItem("smf_hero_edit_v1") || "null");
  if (ls && (ls.savedAt || 0) > (SAVED.savedAt || 0)) {
    const std = (SAVED.stdVersion || 0) > (ls.stdVersion || 0) ? SAVED.std : ls.std;
    SAVED = { ...SAVED, ...ls, std, heroes: { ...SAVED.heroes, ...ls.heroes } };
    window.__dataSource = "편집 화면 보관본";
  } else window.__dataSource = "hero_saved.js";
} catch (e) { window.__dataSource = "hero_saved.js"; }
const STD = SAVED.std;
const FACTIONS = Object.fromEntries((SAVED.factions || []).map((f) => [f.id, f.name]));
const ELEMS = ["화염", "냉기", "바람", "대지", "빛", "어둠"];
const HEROES = BASE.map((b) => {
  const h = SAVED.heroes[b.id];
  return { id: b.id, name: b.name, race: b.race, sex: b.sex, cls: h.cls, star: h.star, el: [h.el1, h.el2].filter(Boolean),
    unique: !!h.unique, note: h.note || "", fac: FACTIONS[h.fac] || "무소속", adj: h.adj || {}, y: b.y, m: b.m, card: b.card, face: b.face };
});
module.exports = { HEROES, STD, ELEMS };

};
__mods['engine2'] = function (module, exports, require) {
// 소드앤매직판타지 전투 엔진 v2 (시뮬레이션용, node)
// 규칙: ../../../문서/전투규칙.md · 스킬: ../../../문서/스킬.md, ../../../문서/스킬_고유.md
// 판 8×12. A팀 = 아래(y 6~11, 앞 = 위쪽 y-1), B팀 = 위(y 0~5, 앞 = 아래쪽 y+1).
"use strict";

const W = 8, H = 12, HALF = 6;
const CLASS_ADV = { 방어: ["돌격"], 공격: ["방어", "돌격"], 돌격: ["마법", "원거리", "치유"], 마법: ["방어", "공격"], 원거리: ["마법", "공격"], 치유: [] };
const BACKLINE = new Set(["마법", "원거리", "치유"]);
const MAGIC_CLS = new Set(["마법", "치유"]);
// 격전(교착 방지): 라운드 = (전체 행동 수) ÷ (전투 시작 때 유닛 수). start 라운드부터 라운드마다 피해 ×dmg, 회복 ×heal (곱으로 누적)
// draw 라운드가 되면 강제 무승부(치유사끼리만 남는 경우 대비)
const SUDDEN = { start: 15, dmg: 1.15, heal: 0.85, draw: 40 };

function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// ---------- 유닛 만들기 ----------
// growth = { lvPct: 레벨당 %, gradePct: 등급당 % }, lv 1~30, grade 0~5
function buildUnit(h, std, side, opt) {
  const { lv = 30, grade = 5, growth = std.growth || { lvPct: 3, gradePct: 14 } } = opt;
  const base = std.stars[h.star][h.cls], back = std.back[h.cls], a = h.adj;
  const mul = (1 + growth.lvPct / 100 * (lv - 1)) * (1 + growth.gradePct / 100 * grade);
  const st = (k) => base[k] * (1 + (a[k] || 0) / 100) * mul;
  const pure = (h.el[0] === "빛" || h.el[0] === "어둠") && h.el.length === 1;
  const ownRes = std.res[h.star] * (pure ? std.pureMul || 2 : 1);
  const res = {}; for (const e of ["화염", "냉기", "바람", "대지", "빛", "어둠"]) res[e] = h.el.includes(e) ? ownRes : 0;
  const skillLv = { active: [1, 1, 2, 2, 3, 3][grade], passive: [0, 1, 1, 2, 2, 3][grade] };
  const u = {
    id: h.id + ":" + side, hid: h.id, name: h.name, side, cls: h.cls, star: h.star, el: h.el, unique: h.unique,
    maxHp: st("hp"), atk: st("atk"), def: st("def"), mat: st("mat"), mdf: st("mdf"),
    spd: base.spd + (a.spd || 0), mov: back.mov + (a.mov || 0), rng: Math.max(1, back.rng + (a.rng || 0)),
    crit: back.crit + (a.crit || 0), eva: back.eva + (a.eva || 0), res,
    skillLv, gauge: 0, acts: 0, buffs: [], shield: 0, dots: [], marks: [], taunt: null, flags: {}, x: 0, y: 0,
    stats: { dmg: 0, heal: 0, kills: 0, taken: 0, skillUses: 0, acts: 0 },
  };
  u.skMul = [0, 0.85, 0.92, 1][skillLv.active];
  u.hp = u.maxHp;
  return u;
}

// ---------- 전투 ----------
// setup = { A: [unit...], B: [unit...], behA, behB }  (유닛은 x,y가 정해져 있어야 함)
// beh = { 병종: { move: "approach"|"hold"|"kite", target: "near"|"weak"|"counter", detail: 0|1 } }
// skills = { active: {hid: fn|def}, passive: {hid: def}, commonActive: {병종: [..]}, ... } → unit.active / unit.passive 로 미리 붙여 둠
function simulate(setup, seed = 1, maxActions = 100000) {
  const rng = makeRng(seed);
  const units = [...setup.A, ...setup.B];
  const beh = { A: setup.behA, B: setup.behB };
  const log = [];
  const rec = setup.record ? [] : null; // 화면 재생용 기록: 행동마다 { a: 행동한 유닛, skill, ev: [...], pos }
  let cur = null;
  const ev = (o) => { if (rec && cur) cur.ev.push(o); };
  const nStart = setup.A.length + setup.B.length;
  let round = 0;
  const sudden = () => { const k = Math.max(0, round - SUDDEN.start); return { dmg: Math.pow(SUDDEN.dmg, k), heal: Math.pow(SUDDEN.heal, k) }; };
  const alive = () => units.filter((u) => !u.dead);
  const foes = (u) => units.filter((v) => !v.dead && v.side !== u.side);
  const friends = (u) => units.filter((v) => !v.dead && v.side === u.side);
  const at = (x, y) => units.find((v) => !v.dead && v.x === x && v.y === y);
  const inBoard = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const fwd = (u) => (u.side === "A" ? -1 : 1);
  const ownHalf = (u, y) => (u.side === "A" ? y >= HALF : y < HALF);

  // 버프 합(%) — stat: atk/def/mat/mdf/dmgTaken/dmgDealt/crit/eva/spd
  const buf = (u, stat) => u.buffs.reduce((t, b) => t + (b.stat === stat ? b.pct : 0), 0);
  const eff = (u, k) => u[k] * (1 + buf(u, k) / 100);
  const P = (u) => u.passive || {};

  const ctx = {
    getRound: () => round,
    rng, W, H, HALF, units, dist, at, inBoard, fwd, ownHalf, foes, friends, log,
    // 피해: mul = 배율, opt = { magic, active(속성 효과), noEva, noCounter, flat }
    hit(att, tgt, mul, opt = {}) {
      if (!tgt || tgt.dead || att.dead) return 0;
      const magic = opt.magic ?? MAGIC_CLS.has(att.cls);
      if (!opt.noEva && rng() * 100 < eff(tgt, "eva") + buf(tgt, "evaFlat")) { ctx.emit("miss", att, tgt); if (P(tgt).onDodge) P(tgt).onDodge(tgt, att, ctx); return 0; }
      const A = magic ? eff(att, "mat") : eff(att, "atk"), D = magic ? eff(tgt, "mdf") : eff(tgt, "def");
      let dmg = (A * A) / (A + D) * mul;
      if (CLASS_ADV[att.cls].includes(tgt.cls)) dmg *= 1.25;
      else if (CLASS_ADV[tgt.cls].includes(att.cls)) dmg *= 0.8;
      // 속성: 대상이 덜 막는 속성으로
      const el = att.el.slice().sort((p, q) => (tgt.res[p] + buf(tgt, "res")) - (tgt.res[q] + buf(tgt, "res")))[0];
      const res = Math.min(75, (tgt.res[el] || 0) + buf(tgt, "res"));
      dmg *= 1 - res / 100;
      let crit = false;
      if (rng() * 100 < eff(att, "crit") + buf(att, "critFlat") + (opt.critBonus || 0)) { dmg *= 1.5; crit = true; }
      dmg *= 1 + buf(att, "dmgDealt") / 100;
      dmg *= 1 + buf(tgt, "dmgTaken") / 100;
      for (const m of tgt.marks) dmg *= 1 + m.pct / 100;
      if (P(att).dealMul) dmg *= P(att).dealMul(att, tgt, ctx, opt) || 1;
      if (P(tgt).takeMul) dmg *= P(tgt).takeMul(tgt, att, ctx, opt) || 1;
      dmg *= 0.9 + rng() * 0.2;
      dmg = Math.max(1, dmg);
      // 옆 칸 수호(패시브 guard: 비율)
      for (const g of friends(tgt)) {
        if (g !== tgt && dist(g, tgt) === 1 && P(g).guard) {
          const part = dmg * P(g).guard.share;
          dmg -= part;
          ctx.damage(att, g, part * (1 - (P(g).guard.reduce || 0)), { guard: true });
          break;
        }
      }
      ctx.damage(att, tgt, dmg, { crit, el, active: opt.active });
      if (P(att).onDealt) P(att).onDealt(att, tgt, dmg, ctx, opt); // 장비 훅: 피해를 준 뒤
      if (opt.active) ctx.elemRider(att, tgt, dmg, el);
      if (!tgt.dead && P(tgt).onHit) P(tgt).onHit(tgt, att, dmg, ctx, opt);
      if (!opt.noCounter && !tgt.dead && dist(att, tgt) === 1 && P(tgt).counter && rng() < P(tgt).counter.chance) {
        ctx.hit(tgt, att, P(tgt).counter.mul, { noCounter: true, critBonus: P(tgt).counter.critBonus || 0 });
      } else if (!opt.noCounter && !tgt.dead && dist(att, tgt) === 1 && tgt.flags.counterUntil >= tgt.acts) {
        ctx.hit(tgt, att, 0.5, { noCounter: true }); // 반격 자세
      }
      if (tgt.flags.holyMark && tgt.flags.holyMark.until > 0 && att.side !== tgt.side) ctx.heal(tgt.flags.holyMark.by, att, dmg * 0.2);
      return dmg;
    },
    damage(att, tgt, dmg, info = {}) {
      if (tgt.dead) return;
      dmg *= sudden().dmg;
      if (tgt.shield > 0) { const s = Math.min(tgt.shield, dmg); tgt.shield -= s; dmg -= s; }
      tgt.hp -= dmg; tgt.stats.taken += dmg; if (att) att.stats.dmg += dmg;
      ev({ k: "d", t: tgt.id, by: att && att.id, v: Math.round(dmg), c: !!info.crit, el: info.el, g: !!info.guard });
      if (att && P(att).lifesteal) ctx.heal(att, att, dmg * P(att).lifesteal);
      if (tgt.hp <= 0 && tgt.flags.undyingLeft > 0) { tgt.hp = 1; return; } // 버티는 중(장비: 3행동 버티기)
      if (tgt.hp <= 0) {
        if (P(tgt).undying && !tgt.flags.undyingUsed) { tgt.flags.undyingUsed = 1; tgt.flags.lastStand = 1; tgt.flags.undyingLeft = P(tgt).undying; tgt.hp = 1; return; }
        if (P(tgt).lastStand && !tgt.flags.lastStand) { tgt.flags.lastStand = 1; tgt.hp = 1; return; }
        const saver = friends(tgt).find((f) => f !== tgt && P(f).saveAlly && !f.flags.saved);
        if (saver) { saver.flags.saved = 1; tgt.hp = tgt.maxHp * P(saver).saveAlly; return; }
        tgt.dead = true; tgt.hp = 0; ev({ k: "x", t: tgt.id });
        if (P(tgt).onDeath) P(tgt).onDeath(tgt, att, ctx);
        if (att) { att.stats.kills++; if (P(att).onKill) P(att).onKill(att, tgt, ctx); }
      }
    },
    heal(src, tgt, amt) {
      if (!tgt || tgt.dead) return 0;
      amt *= (1 + (P(src).healMul || 0)) * (1 + (P(tgt).healRecv || 0)) * sudden().heal;
      const real = Math.min(amt, tgt.maxHp - tgt.hp);
      tgt.hp += real; src.stats.heal += real; if (real >= 1) ev({ k: "h", t: tgt.id, v: Math.round(real) }); return real;
    },
    // 스킬 피해: 스킬 레벨 배율(1 → 0.85, 2 → 0.92, 3 → 1.0) + 속성 부가 효과
    hitS(att, tgt, mul, opt = {}) { return ctx.hit(att, tgt, mul * att.skMul, { ...opt, active: true }); },
    inRange: (u, t, bonus = 0) => t && !t.dead && dist(u, t) <= u.rng + bonus,
    healPower: (u, mul) => eff(u, "mat") * mul * (u.skMul || 1),
    shieldOn(src, tgt, amt) { if (tgt && !tgt.dead) tgt.shield = Math.max(tgt.shield, amt * (1 + (P(src).healMul || 0)) * sudden().heal); },
    buff(u, stat, pct, turns) { if (!u.dead) u.buffs.push({ stat, pct, turns }); },
    mark(u, pct, turns) { if (!u.dead) u.marks.push({ pct, turns }); },
    gaugeAdd(u, v) { if (!u.dead) u.gauge = Math.max(-500, u.gauge + v); },
    taunt(src, radius, turns = 1) { for (const f of foes(src)) if (dist(f, src) <= radius) f.taunt = { by: src, turns }; },
    // 밀기: from 쪽에서 멀어지는 방향으로 n칸, 막히면 멈춤. 반환 = 실제로 밀린 칸 수, 부딪힌 유닛
    push(from, tgt, n = 1) {
      if (tgt.dead || P(tgt).unpushable) return { moved: 0 };
      let dx = Math.sign(tgt.x - from.x), dy = Math.sign(tgt.y - from.y);
      if (dx && dy) { if (Math.abs(tgt.x - from.x) >= Math.abs(tgt.y - from.y)) dy = 0; else dx = 0; }
      if (!dx && !dy) dy = fwd(from);
      let moved = 0, bump = null;
      for (let i = 0; i < n; i++) {
        const nx = tgt.x + dx, ny = tgt.y + dy;
        if (!inBoard(nx, ny)) break;
        const o = at(nx, ny); if (o) { bump = o; break; }
        tgt.x = nx; tgt.y = ny; moved++;
      }
      return { moved, bump };
    },
    // 속성 부가 효과 (액티브가 맞았을 때)
    elemRider(att, tgt, dmg, el) {
      const k = P(att).riderMul || 1;
      if (el === "화염") tgt.dots.push({ dmg: dmg * 0.15 * k, turns: 2, by: att });
      else if (el === "냉기") ctx.gaugeAdd(tgt, -150 * k);
      else if (el === "바람") { if (!tgt.dead) ctx.push(att, tgt, 1); }
      else if (el === "대지") ctx.buff(tgt, "def", -15 * k, 2);
      else if (el === "빛") { ctx.heal(att, att, dmg * 0.15 * k); const lo = ctx.lowestAlly(att); if (lo) ctx.heal(att, lo, dmg * 0.15 * k); }
      else if (el === "어둠") ctx.heal(att, att, dmg * 0.15 * k);
    },
    lowestAlly: (u) => friends(u).filter((f) => f.hp < f.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0],
    // 범위 도우미: 칸 목록 → 그 칸의 적
    foesAt(u, cells) { const s = new Set(cells.map((c) => c.x + "," + c.y)); return foes(u).filter((f) => s.has(f.x + "," + f.y)); },
    alliesAt(u, cells) { const s = new Set(cells.map((c) => c.x + "," + c.y)); return friends(u).filter((f) => s.has(f.x + "," + f.y)); },
    cross: (c) => [c, { x: c.x + 1, y: c.y }, { x: c.x - 1, y: c.y }, { x: c.x, y: c.y + 1 }, { x: c.x, y: c.y - 1 }],
    around4: (c) => [{ x: c.x + 1, y: c.y }, { x: c.x - 1, y: c.y }, { x: c.x, y: c.y + 1 }, { x: c.x, y: c.y - 1 }],
    around8: (c) => { const r = []; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (dx || dy) r.push({ x: c.x + dx, y: c.y + dy }); return r; },
    square: (c, r = 1) => { const o = []; for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) o.push({ x: c.x + dx, y: c.y + dy }); return o; },
    row: (c, half) => { const o = []; for (let dx = -half; dx <= half; dx++) o.push({ x: c.x + dx, y: c.y }); return o; },
    // 나→대상 방향으로 대상부터 n칸 (가로·세로 중 차이가 큰 쪽)
    line(u, t, n) {
      let dx = Math.sign(t.x - u.x), dy = Math.sign(t.y - u.y);
      if (dx && dy) { if (Math.abs(t.x - u.x) >= Math.abs(t.y - u.y)) dy = 0; else dx = 0; }
      const o = []; let x = t.x, y = t.y;
      for (let i = 0; i < n; i++) { o.push({ x, y }); x += dx; y += dy; }
      return o;
    },
    // 내 앞 줄들: rows줄 × 가로 (2*half+1)칸
    front(u, rows, half) { const o = []; for (let r = 1; r <= rows; r++) for (let dx = -half; dx <= half; dx++) o.push({ x: u.x + dx, y: u.y + fwd(u) * r }); return o; },
    // 돌진: 대상 쪽 일직선으로 최대 n칸(빈칸만), 지나간 칸 목록 반환, 유닛은 이동됨
    dash(u, t, n) {
      let dx = Math.sign(t.x - u.x), dy = Math.sign(t.y - u.y);
      if (dx && dy) { if (Math.abs(t.x - u.x) >= Math.abs(t.y - u.y)) dy = 0; else dx = 0; }
      const path = [];
      for (let i = 0; i < n; i++) {
        const nx = u.x + dx, ny = u.y + dy;
        if (!inBoard(nx, ny) || at(nx, ny)) break;
        u.x = nx; u.y = ny; path.push({ x: nx, y: ny });
      }
      return { path, dir: { dx, dy } };
    },
    // 지나간 칸 양옆(진행 방향의 좌우)
    pathSides(path, dir) { const o = []; for (const p of path) { if (dir.dx) o.push({ x: p.x, y: p.y - 1 }, { x: p.x, y: p.y + 1 }); else o.push({ x: p.x - 1, y: p.y }, { x: p.x + 1, y: p.y }); } return o; },
    // 이동 가능한 칸(BFS)
    reach, moveTo(u, c) { u.x = c.x; u.y = c.y; },
    emit(t, a, b) { if (t === "miss") ev({ k: "m", t: b.id, by: a.id }); if (log.length < 4000) log.push([t, a && a.id, b && b.id]); },
    nearestFoe: (u) => foes(u).sort((a, b) => dist(u, a) - dist(u, b))[0],
  };

  function reach(u, mov) {
    const key = (x, y) => y * W + x, seen = new Map([[key(u.x, u.y), 0]]), q = [[u.x, u.y]], out = [{ x: u.x, y: u.y, d: 0 }];
    while (q.length) {
      const [x, y] = q.shift(), d = seen.get(key(x, y));
      if (d >= mov) continue;
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const nx = x + dx, ny = y + dy;
        if (!inBoard(nx, ny) || seen.has(key(nx, ny)) || at(nx, ny)) continue;
        seen.set(key(nx, ny), d + 1); q.push([nx, ny]); out.push({ x: nx, y: ny, d: d + 1 });
      }
    }
    return out;
  }

  // ---------- 목표 고르기 (공통 '누구를' + 병종 세부; 공통 우선, 세부는 같은 조건끼리 가를 때) ----------
  function chooseTarget(u, only) {
    const b = (u.beh || beh[u.side][u.cls]), fs = only ? foes(u).filter(only) : foes(u);
    if (!fs.length) return null;
    if (u.taunt && !u.taunt.by.dead) return u.taunt.by;
    let pool = fs;
    // 방어 세부 1 = 후열 지키기: 우리 후열 2칸 안에 들어온 적을 먼저
    if (u.cls === "방어" && b.detail === 1) {
      const backs = friends(u).filter((f) => BACKLINE.has(f.cls));
      const near = fs.filter((f) => backs.some((k) => dist(k, f) <= 2));
      if (near.length) pool = near;
    }
    // 돌격 세부 1 = 후열 노리기
    if (u.cls === "돌격" && b.detail === 1) { const bl = fs.filter((f) => BACKLINE.has(f.cls)); if (bl.length) pool = bl; }
    const tie = (u.cls === "마법" || u.cls === "원거리") ? (b.detail === 0 ? "weak" : "near") : "near";
    const score = {
      near: (f) => dist(u, f), weak: (f) => f.hp,
      // 상성: 유리 0 · 보통 1 · 불리 2, 다만 한 번 행동 + 2칸보다 먼 적은 +3 (판을 가로질러 쫓지 않게)
      counter: (f) => (CLASS_ADV[u.cls].includes(f.cls) ? 0 : CLASS_ADV[f.cls].includes(u.cls) ? 2 : 1) + (dist(u, f) > u.mov + u.rng + 2 ? 3 : 0),
    };
    const s1 = score[b.target], s2 = score[tie === b.target ? "near" : tie];
    return pool.slice().sort((p, q) => s1(p) - s1(q) || s2(p) - s2(q) || dist(u, p) - dist(u, q))[0];
  }

  // 고른 적이 막혀서 이번 행동에 못 때리면, 이번에 때릴 수 있는 다른 적으로 바꿈(사용자 2026-12-03: 옆으로 한 칸만 가도 때릴 수 있는데 그냥 넘기는 일)
  // 근접(방어·공격·돌격)만. 도발 중·'쫓아가지 않기'와 자리 지키기 규칙은 그대로(지키기 = 아군 진영 칸에서 닿는 적만)
  function hitNow(u, t) {
    if (BACKLINE.has(u.cls) || (u.taunt && !u.taunt.by.dead)) return t;
    const b = (u.beh || beh[u.side][u.cls]), hold = b.move === "hold" && round < SUDDEN.start;
    const cells = reach(u, u.mov + (u.flags.movBonus || 0)).filter((c) => !hold || ownHalf(u, c.y));
    const can = (f) => cells.some((c) => Math.abs(c.x - f.x) + Math.abs(c.y - f.y) <= u.rng);
    if (can(t)) return t;
    return chooseTarget(u, can) || t;
  }

  // ---------- 움직이기 ----------
  function threatened(u) { return foes(u).some((f) => !BACKLINE.has(f.cls) && dist(u, f) <= f.mov + f.rng); }
  function moveUnit(u, t) {
    const b = (u.beh || beh[u.side][u.cls]), cells = reach(u, u.mov + (u.flags.movBonus || 0));
    u.flags.movBonus = 0;
    const ranged = BACKLINE.has(u.cls);
    let mode = b.move;
    if (mode === "hold" && round >= SUDDEN.start) mode = "approach"; // 격전: 자리 지키기도 앞으로(서로 지키기만 하는 교착 방지)
    // 공격 세부 1 = 쫓아가지 않기: 한 번 행동으로 닿지 않으면 그대로
    if (u.cls === "공격" && b.detail === 1 && dist(u, t) > u.mov + u.rng) mode = "hold";
    const minFoeDist = (c) => Math.min(...foes(u).map((f) => Math.abs(f.x - c.x) + Math.abs(f.y - c.y)));
    let best = null, bestS = -Infinity;
    for (const c of cells) {
      const dT = Math.abs(c.x - t.x) + Math.abs(c.y - t.y);
      const inR = dT <= u.rng;
      let s;
      if (mode === "hold") {
        // 적 진영에 안 들어감. 아군 진영에 넘어온 적은 쫓음
        if (!ownHalf(u, c.y)) continue;
        const intruder = ownHalf(u, t.y);
        // 앞줄 = 아군 진영에서 적과 가장 가까운 줄(근접은 그 줄, 원거리는 2~3줄 뒤)
        const frontY = u.side === "A" ? HALF : HALF - 1, back = u.side === "A" ? 1 : -1;
        const lineY = ranged ? frontY + back * 2 : frontY;
        if (ranged && threatened(u)) s = (inR ? 1000 : 0) + minFoeDist(c) * 20 - c.d;
        else if (ranged) s = inR ? 1000 + dT * 10 - c.d : -dT * 10 - Math.abs(c.y - lineY) * 3 - c.d; // 진영 안에서 사거리 맞추기
        else if (intruder || dist(u, t) <= u.mov + u.rng) s = inR ? 1000 - c.d : -dT * 10 - c.d;
        else s = -Math.abs(c.y - lineY) * 8 - Math.abs(c.x - u.home.x) * 2 - c.d; // 앞줄에 벽 세우기
      } else if (mode === "kite") {
        if (threatened(u) || dist(u, t) < u.rng) s = (inR ? 1000 : 0) + minFoeDist(c) * 20 + dT * 3 - c.d;
        else s = inR ? 1000 + dT * 10 - c.d : -dT * 10 - c.d;
      } else { // approach
        s = inR ? 1000 + (ranged ? dT * 10 : 0) - c.d : -dT * 10 - c.d;
      }
      if (s > bestS) { bestS = s; best = c; }
    }
    if (best && (best.x !== u.x || best.y !== u.y)) { const moved = best.d; u.x = best.x; u.y = best.y; return moved; }
    return 0;
  }

  // ---------- 한 번의 행동 ----------
  function act(u) {
    u.acts++; u.stats.acts++;
    // 지속 피해
    for (const d of u.dots) { ctx.damage(d.by, u, d.dmg); d.turns--; }
    u.dots = u.dots.filter((d) => d.turns > 0);
    if (u.dead) return;
    if (P(u).onTurn) P(u).onTurn(u, ctx);
    // 치유 세부: 0 = 치유 우선, 1 = 공격 우선
    let t = chooseTarget(u);
    if (!t) return;
    t = hitNow(u, t);
    const sk = u.active;
    const N = sk ? Math.max(2, (sk.n || 4) - (P(u).cdr || 0)) : 0;
    const ready = sk && u.acts % N === 0;
    let used = false;
    if (ready && sk.moves) { used = sk.run(u, t, ctx) !== false; if (used) { u.stats.skillUses++; if (cur) cur.skill = sk.name; } }
    const moved = used ? 0 : moveUnit(u, t);
    u.flags.moved = moved;
    if (!used && ready) { used = sk.run(u, t, ctx) !== false; if (used) { u.stats.skillUses++; if (cur) cur.skill = sk.name; } }
    if (!used) {
      // 치유형 평소 행동: 치유 우선이면 다친 아군 회복(사거리 안), 아니면 공격
      if (u.cls === "치유") {
        const hurt = friends(u).filter((f) => f.hp < f.maxHp * 0.8 && dist(u, f) <= u.rng).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (hurt && (u.beh || beh[u.side].치유).detail === 0) { ctx.heal(u, hurt, ctx.healPower(u, 1.0)); return; }
      }
      const tt = dist(u, t) <= u.rng ? t : foes(u).filter((f) => dist(u, f) <= u.rng).sort((a, b) => a.hp - b.hp)[0];
      if (tt) {
        ctx.hit(u, tt, 1);
        if (P(u).afterAttack) P(u).afterAttack(u, tt, ctx);
      }
    }
  }

  // ---------- 전투 진행 ----------
  for (const u of units) { u.home = { x: u.x, y: u.y }; if (P(u).onStart) P(u).onStart(u, ctx); }
  let actions = 0, winner = null;
  while (actions < maxActions) {
    const A = alive();
    if (!A.some((u) => u.side === "A")) { winner = "B"; break; }
    if (!A.some((u) => u.side === "B")) { winner = "A"; break; }
    round = actions / nStart;
    if (round >= SUDDEN.draw) { winner = "draw"; break; }
    let next = null, need = Infinity;
    for (const u of A) {
      const sp = Math.max(1, eff(u, "spd"));
      const t = Math.max(0, (1000 - u.gauge) / sp);
      if (t < need || (t === need && sp > eff(next, "spd"))) { need = t; next = u; }
    }
    for (const u of A) u.gauge += Math.max(1, eff(u, "spd")) * need;
    next.gauge -= 1000;
    if (rec) { const sd = sudden(); cur = { a: next.id, skill: null, ev: [], r: Math.floor(round), sd: sd.dmg > 1 ? [sd.dmg, sd.heal] : null }; }
    act(next);
    // 버티기(장비) 행동 세기: N번째 행동이 끝날 때 체력이 1 이하면 쓰러짐, 그 사이 회복받았으면 삶
    if (next.flags.undyingLeft > 0 && !next.dead && --next.flags.undyingLeft === 0 && next.hp <= Math.max(1, next.maxHp * (P(next).undyingSave || 0))) { next.dead = true; next.hp = 0; if (rec) cur.ev.push({ k: "x", t: next.id }); }
    // 행동한 유닛의 지속 효과 줄이기
    for (const b of next.buffs) b.turns--;
    next.buffs = next.buffs.filter((b) => b.turns > 0);
    for (const m of next.marks) m.turns--;
    next.marks = next.marks.filter((m) => m.turns > 0);
    if (next.taunt && --next.taunt.turns <= 0) next.taunt = null;
    if (next.flags.holyMark) next.flags.holyMark.until--;
    if (rec) { cur.pos = units.map((u) => [u.x, u.y, Math.max(0, Math.round(u.hp)), u.dead ? 1 : 0, Math.round(u.shield)]); rec.push(cur); }
    actions++;
  }
  if (!winner) { // (안전장치) maxActions에 걸렸을 때만
    const hpA = units.filter((u) => u.side === "A").reduce((t, u) => t + Math.max(0, u.hp) / u.maxHp, 0);
    const hpB = units.filter((u) => u.side === "B").reduce((t, u) => t + Math.max(0, u.hp) / u.maxHp, 0);
    winner = hpA > hpB ? "A" : hpB > hpA ? "B" : "draw";
  }
  return { winner, actions, units, rec };
}

module.exports = { SUDDEN, W, H, HALF, CLASS_ADV, BACKLINE, buildUnit, simulate, makeRng, dist };

};
__mods['skills_common'] = function (module, exports, require) {
// 공용 스킬 54개 (../../../문서/스킬.md). 숫자는 임시.
// 액티브: { name, n(행동 N번마다), moves(이동 스킬이면 true: 평소 이동 대신), run(u, t, ctx) → false면 못 씀(평소 공격) }
// 패시브: 훅 묶음 { name, ... } — 엔진이 읽는 훅: dealMul takeMul onHit counter guard lifesteal lastStand saveAlly onKill onTurn onStart afterAttack healMul cdr riderMul unpushable stat(시작 시 능력치 변경)
"use strict";

const A = {
  방어: [
    { name: "방패 돌진", n: 4, moves: true, run(u, t, c) {
      if (c.dist(u, t) > 3) return false;
      c.dash(u, t, 2);
      if (c.dist(u, t) > 1) return false;
      c.hitS(u, t, 1.3); c.push(u, t, 1);
    } },
    { name: "도발 강타", n: 3, run(u, t, c) { if (!c.inRange(u, t)) return false; c.hitS(u, t, 1.0); c.taunt(u, 2, 1); } },
    { name: "대지 휘두르기", n: 4, run(u, t, c) { const f = c.foesAt(u, c.around4(u)); if (!f.length) return false; for (const e of f) c.hitS(u, e, 0.8); } },
    { name: "반격 자세", n: 3, run(u, t, c) {
      if (!c.inRange(u, t)) return false; c.hitS(u, t, 1.0); c.buff(u, "dmgTaken", -30, 1); u.flags.counterUntil = u.acts + 1;
    } },
    { name: "철벽 가르기", n: 4, run(u, t, c) { const f = c.foesAt(u, c.front(u, 1, 1)); if (!f.length) return false; for (const e of f) c.hitS(u, e, 0.9); } },
  ],
  공격: [
    { name: "강타", n: 3, run(u, t, c) { if (!c.inRange(u, t)) return false; c.hitS(u, t, 1.6); } },
    { name: "회전 베기", n: 4, run(u, t, c) { const f = c.foesAt(u, c.around4(u)); if (!f.length) return false; for (const e of f) c.hitS(u, e, 0.9); } },
    { name: "연속 베기", n: 3, run(u, t, c) { if (!c.inRange(u, t)) return false; c.hitS(u, t, 0.8); c.hitS(u, t, 0.8); } },
    { name: "꿰뚫기", n: 4, run(u, t, c) { if (!c.inRange(u, t)) return false; for (const e of c.foesAt(u, c.line(u, t, 2))) c.hitS(u, e, 1.2); } },
    { name: "처형", n: 4, run(u, t, c) { if (!c.inRange(u, t)) return false; c.hitS(u, t, t.hp / t.maxHp <= 0.3 ? 2.5 : 1.0); } },
  ],
  돌격: [
    { name: "돌파", n: 4, moves: true, run(u, t, c) {
      if (c.dist(u, t) > 4) return false;
      const { path, dir } = c.dash(u, t, 3);
      for (const e of c.foesAt(u, c.pathSides(path, dir))) c.hitS(u, e, 0.7);
      if (c.dist(u, t) === 1) c.hitS(u, t, 1.3); else { const n = c.foesAt(u, c.around4(u))[0]; if (n) c.hitS(u, n, 1.3); }
    } },
    // 변형(2026-11-29): N 5 → 4, 후열이 닿지 않으면 가장 가까운 적의 옆으로라도 파고듦
    { name: "측면 습격", n: 4, moves: true, run(u, t, c) {
      const backs = c.foes(u).filter((f) => ["마법", "원거리", "치유"].includes(f.cls));
      const cells = c.reach(u, u.mov + 2);
      const near = (f) => cells.filter((p) => Math.abs(p.x - f.x) + Math.abs(p.y - f.y) === 1);
      let back = backs.filter((f) => near(f).length).sort((a, b) => c.dist(u, a) - c.dist(u, b))[0];
      if (!back) back = c.foes(u).filter((f) => near(f).length).sort((a, b) => c.dist(u, a) - c.dist(u, b))[0];
      if (!back) return false;
      const dest = near(back).sort((a, b) => a.d - b.d)[0];
      const sx = u.x, sy = u.y;
      c.moveTo(u, dest);
      const side = c.foes(u).filter((f) => f !== back && Math.min(Math.abs(f.x - sx) + Math.abs(f.y - sy), Math.abs(f.x - dest.x) + Math.abs(f.y - dest.y)) <= 1);
      for (const e of side.slice(0, 2)) c.hitS(u, e, 0.6);
      c.hitS(u, back, 1.25);
    } },
    { name: "창 관통", n: 3, run(u, t, c) { if (!c.inRange(u, t)) return false; for (const e of c.foesAt(u, c.line(u, t, 3))) c.hitS(u, e, 1.0); } },
    { name: "짓밟기", n: 4, run(u, t, c) {
      if (!c.inRange(u, t)) return false; c.hitS(u, t, 1.2);
      const r = c.push(u, t, 1); if (r.bump && r.bump.side === t.side) { c.hitS(u, t, 0.5); c.hitS(u, r.bump, 0.5); }
    } },
    { name: "돌격의 함성", n: 4, run(u, t, c) {
      if (!c.inRange(u, t)) return false; c.hitS(u, t, 1.0);
      for (const f of c.friends(u)) if (f.cls === "돌격" && c.dist(u, f) <= 2) f.flags.movBonus = 1;
    } },
  ],
  마법: [
    { name: "속성 구", n: 3, run(u, t, c) { if (!c.inRange(u, t)) return false; c.hitS(u, t, 1.5); } },
    { name: "폭발", n: 4, run(u, t, c) { if (!c.inRange(u, t)) return false; c.hitS(u, t, 1.0); for (const e of c.foesAt(u, c.around4(t))) c.hitS(u, e, 0.6); } },
    { name: "관통 광선", n: 5, run(u, t, c) { if (!c.inRange(u, t)) return false; for (const e of c.foesAt(u, c.line(u, t, 12))) c.hitS(u, e, 0.9); } },
    { name: "속성 사슬", n: 4, run(u, t, c) {
      if (!c.inRange(u, t)) return false; const hit = [t]; c.hitS(u, t, 0.9);
      for (const m of [0.6, 0.4]) { const last = hit[hit.length - 1]; const n = c.foes(u).filter((f) => !hit.includes(f)).sort((a, b) => c.dist(last, a) - c.dist(last, b))[0]; if (!n || c.dist(last, n) > 3) break; hit.push(n); c.hitS(u, n, m); }
    } },
    { name: "집중 영창", n: 4, run(u, t, c) { if (!c.inRange(u, t)) return false; c.hitS(u, t, 1.0); c.buff(u, "dmgDealt", 80, 2); } },
  ],
  원거리: [
    { name: "저격", n: 4, run(u, t, c) { if (!c.inRange(u, t, 1)) return false; c.hitS(u, t, 1.8); } },
    { name: "연발", n: 3, run(u, t, c) { if (!c.inRange(u, t)) return false; c.hitS(u, t, 0.7); c.hitS(u, t, 0.7); } },
    { name: "화살비", n: 4, run(u, t, c) { if (!c.inRange(u, t)) return false; c.hitS(u, t, 0.9); for (const e of c.foesAt(u, c.around4(t))) c.hitS(u, e, 0.5); } },
    { name: "견제 사격", n: 3, run(u, t, c) { if (!c.inRange(u, t)) return false; c.hitS(u, t, 1.0); c.gaugeAdd(t, -200); } },
    { name: "꿰뚫는 화살", n: 4, run(u, t, c) { if (!c.inRange(u, t)) return false; for (const e of c.foesAt(u, c.line(u, t, 2))) c.hitS(u, e, 1.1); } },
  ],
  치유: [
    { name: "빛의 일격", n: 3, run(u, t, c) { if (!c.inRange(u, t)) return false; c.hitS(u, t, 1.0); const lo = c.lowestAlly(u); if (lo) c.heal(u, lo, c.healPower(u, 1.2)); } },
    // 변형(2026-11-29): 내 주변 → 대상 주변. 대상과 그 상하좌우 적 ×0.7, 내 주변 아군 회복
    { name: "정화의 파동", n: 4, run(u, t, c) {
      if (!c.inRange(u, t)) return false;
      for (const e of c.foesAt(u, c.cross(t))) c.hitS(u, e, 0.7);
      for (const a of [u, ...c.alliesAt(u, c.around4(u))]) c.heal(u, a, c.healPower(u, 0.5));
    } },
    { name: "생명 흡수", n: 4, run(u, t, c) { if (!c.inRange(u, t)) return false; const d = c.hitS(u, t, 1.0); const lo = c.lowestAlly(u); if (lo) c.heal(u, lo, d); } },
    { name: "수호의 일격", n: 4, run(u, t, c) { if (!c.inRange(u, t)) return false; c.hitS(u, t, 0.8); const lo = c.lowestAlly(u) || u; c.shieldOn(u, lo, c.healPower(u, 1.0)); } },
    { name: "신성한 표식", n: 4, run(u, t, c) { if (!c.inRange(u, t)) return false; c.hitS(u, t, 0.8); c.mark(t, 0, 2); t.flags.holyMark = { by: u, until: 4 }; } },
  ],
};

const Pv = {
  방어: [
    { name: "방패 벽", takeMul: (u, a, c) => (c.rng() < 0.35 ? 0.5 : 1) }, // 30% → 35%
    { name: "수호", guard: { share: 0.25, reduce: 0.2 } }, // 20% → 25%, 대신 받는 피해 −20%
    { name: "굳건함", takeMul: (u) => (u.hp < u.maxHp * 0.5 ? 0.75 : 1) }, // 받는 피해 −17% → −25%
    { name: "불굴", lastStand: true },
  ],
  공격: [
    { name: "광폭", dealMul: (u) => (u.hp < u.maxHp * 0.5 ? 1.3 : 1) },
    { name: "추격", onKill: (u, v, c) => c.gaugeAdd(u, 300) },
    { name: "약점 노리기", stat: { crit: 10 } },
    { name: "피의 갈증", lifesteal: 0.15 },
  ],
  돌격: [
    { name: "돌진", dealMul: (u) => ((u.flags.moved || 0) >= 2 ? 1.4 : 1) },
    { name: "기동", onStart: (u) => { u.flags.movBonus = 1; } },
    { name: "사냥꾼", dealMul: (u, t) => (["마법", "원거리", "치유"].includes(t.cls) ? 1.15 : 1) },
    { name: "날쌘 몸", stat: { eva: 8 } },
  ],
  마법: [
    { name: "마력 흐름", cdr: 1 },
    { name: "속성 심화", riderMul: 1.5 },
    { name: "마력 방벽", stat: { mdfPct: 15 } },
    { name: "원소 숙련", dealMul: (u, t) => { const r = Math.min(...u.el.map((e) => t.res[e] || 0)); return r > 0 ? (1 - Math.max(0, r - 10) / 100) / (1 - r / 100) : 1; } },
  ],
  원거리: [
    { name: "바람 화살", afterAttack: (u, t, c) => { if (c.rng() < 0.3 && !t.dead) c.hit(u, t, 1); } },
    { name: "매의 눈", stat: { crit: 10 } },
    { name: "거리 유지", dealMul: (u) => ((u.flags.moved || 0) > 0 ? 1.15 : 1) },
    { name: "약점 사격", dealMul: (u, t) => (t.hp < t.maxHp * 0.5 ? 1.2 : 1) },
  ],
  치유: [
    { name: "상시 회복", onTurn: (u, c) => { for (const a of c.alliesAt(u, c.around4(u))) c.heal(u, a, c.healPower(u, 0.25)); } },
    { name: "축복", healMul: 0.2 },
    { name: "은총", saveAlly: 0.2 },
    { name: "정화", onTurn: (u, c) => { for (const a of c.alliesAt(u, c.around4(u))) { a.dots = []; a.buffs = a.buffs.filter((b) => b.pct >= 0); } } },
  ],
};

// 신성한 표식: 표식 붙은 적을 친 아군 회복 — 엔진 훅이 없어서 공용 처리(모든 유닛 dealMul 앞에서는 못 함) → 간단히 무시하지 않고 afterAttack 대신 처리
module.exports = { ACTIVE: A, PASSIVE: Pv };

};
__mods['skills_unique'] = function (module, exports, require) {
// 유니크 고유 스킬 (../../../문서/스킬_고유.md). 고유 액티브 78개 + 특수 유니크(✦) 고유 패시브 22개. 숫자는 임시.
// 형식은 skills_common.js 와 같다. 키 = 영웅 id (이름 → id 는 data.js 로 바꿈).
// 엔진(engine2.js)에 없는 기능은 여기서 처리한다:
//  - patch(c): ctx.damage / ctx.emit 를 감싸 치명(onCrit)·회피(onEvade)·쓰러짐(flags.onDeath) 알림을 만든다.
//  - own(u) / addX(u, e): 유닛마다 패시브를 감싼 객체를 만들어 기간 한정 훅(takeMul·dealMul·onHit·unpushable)을 붙인다.
"use strict";
const { HEROES } = require("./data");

// ---------- 공통 도우미 ----------
const MAGIC = new Set(["마법", "치유"]);
const isMagic = (att, opt) => (opt && opt.magic != null ? opt.magic : MAGIC.has(att.cls));
const bsum = (u, k) => u.buffs.reduce((t, b) => t + (b.stat === k ? b.pct : 0), 0);
// 스킬 수치용 능력치: 버프 반영 × 배율 × 스킬 레벨 배율
const sv = (u, k, mul) => u[k] * (1 + bsum(u, k) / 100) * mul * (u.skMul || 1);
const hasP = (u, name) => !!(u.passive && u.passive.name === name);

function patch(c) {
  if (c.__uq) return;
  c.__uq = true;
  const od = c.damage, oe = c.emit;
  c.damage = function (att, tgt, dmg, info = {}) {
    const was = tgt.dead;
    od(att, tgt, dmg, info);
    if (info.crit && att) {
      att.flags.critSeen = 1;
      const p = att.passive;
      if (p && p.onCrit && !att.dead) p.onCrit(att, tgt, c);
    }
    if (!was && tgt.dead && tgt.flags.onDeath) for (const f of tgt.flags.onDeath) f(c, att);
  };
  c.emit = function (t, a, b) {
    if (t === "miss" && b) {
      b.flags.evadeActs = b.acts;
      const p = b.passive;
      if (p && p.onEvade && !b.dead) p.onEvade(b, a, c);
    }
    return oe(t, a, b);
  };
}

// 유닛 전용 패시브 감싸개: 기간(until = 그 유닛의 acts 기준) 한정 훅을 덧붙인다
function own(u) {
  if (u.flags.own && u.passive === u.flags.own) return u.flags.own;
  const base = u.passive || {};
  const o = Object.create(base);
  const xs = [];
  const live = () => xs.filter((e) => e.until >= u.acts);
  o.__xs = xs;
  o.takeMul = (uu, att, c, opt) => {
    let m = base.takeMul ? base.takeMul(uu, att, c, opt) || 1 : 1;
    for (const e of live()) if (e.takeMul) m *= e.takeMul(uu, att, c, opt) || 1;
    return m;
  };
  o.dealMul = (uu, t, c, opt) => {
    let m = base.dealMul ? base.dealMul(uu, t, c, opt) || 1 : 1;
    for (const e of live()) if (e.dealMul) m *= e.dealMul(uu, t, c, opt) || 1;
    return m;
  };
  o.onHit = (uu, att, d, c, opt) => {
    if (base.onHit) base.onHit(uu, att, d, c, opt);
    for (const e of live()) if (e.onHit && !uu.dead) e.onHit(uu, att, d, c, opt);
  };
  Object.defineProperty(o, "unpushable", {
    get: () => !!base.unpushable || live().some((e) => (typeof e.unpushable === "function" ? e.unpushable(u) : e.unpushable)),
  });
  u.passive = o; u.flags.own = o;
  return o;
}
const addX = (u, e) => own(u).__xs.push(e);

// 근접 반격(기간 한정): 나를 근접으로 친 적에게 반드시 반격
function counterX(u, mul, until, critBonus = 0) {
  addX(u, {
    until,
    onHit(uu, att, d, c, opt) {
      if (opt && opt.noCounter) return;
      if (att.dead || att.side === uu.side || c.dist(uu, att) !== 1) return;
      c.hit(uu, att, mul, { noCounter: true, critBonus });
    },
  });
}

// 치명 여부를 알 수 있는 스킬 피해
function hitC(u, t, mul, c, opt) {
  patch(c);
  u.flags.critSeen = 0;
  const d = c.hitS(u, t, mul, opt);
  return { d, crit: !!u.flags.critSeen };
}

const hitAll = (u, list, mul, c, opt) => { let n = 0; for (const e of list) if (c.hitS(u, e, mul, opt) > 0) n++; return n; };
const sideDir = (u, t) => {
  let dx = Math.sign(t.x - u.x), dy = Math.sign(t.y - u.y);
  if (dx && dy) { if (Math.abs(t.x - u.x) >= Math.abs(t.y - u.y)) dy = 0; else dx = 0; }
  return { dx, dy };
};
// 돌진 계획(움직이지 않음): c.dash 와 같은 규칙
function planDash(u, t, n, c) {
  const dir = sideDir(u, t);
  let x = u.x, y = u.y; const path = [];
  if (!dir.dx && !dir.dy) return { end: { x, y, side: u.side }, path, dir };
  for (let i = 0; i < n; i++) {
    const nx = x + dir.dx, ny = y + dir.dy;
    if (!c.inBoard(nx, ny) || c.at(nx, ny)) break;
    x = nx; y = ny; path.push({ x, y });
  }
  return { end: { x, y, side: u.side }, path, dir };
}
// 도착 칸 앞 적(없으면 대상이 붙어 있으면 대상, 아니면 붙은 적 아무나)
function aheadFoe(p, dir, t, c) {
  const o = c.at(p.x + dir.dx, p.y + dir.dy);
  if (o && o.side !== p.side) return o;
  if (t && !t.dead && c.dist(p, t) === 1) return t;
  return c.foesAt(p, c.around4(p))[0] || null;
}
// 돌진 스킬 공통: len 칸 돌진, sideMul 이면 지나간 칸 양옆 적 피해, check(끝 자리) 통과해야 실행
function dashRun(u, t, c, len, sideMul, check, after) {
  patch(c);
  if (c.dist(u, t) > len + 3) return false;
  const pl = planDash(u, t, len, c);
  if (!check(pl.end, pl.dir)) return false;
  const { path, dir } = c.dash(u, t, len);
  u.flags.moved = path.length;
  if (sideMul) hitAll(u, c.foesAt(u, c.pathSides(path, dir)), sideMul, c);
  after(path, dir);
}
// 연쇄: 대상 → 마지막 맞은 적에서 3칸 안 가장 가까운 다른 적
function chain(u, t, c, muls, onBounce) {
  const hit = [t]; c.hitS(u, t, muls[0]);
  for (let i = 1; i < muls.length; i++) {
    const last = hit[hit.length - 1];
    const n = c.foes(u).filter((f) => !hit.includes(f)).sort((a, b) => c.dist(last, a) - c.dist(last, b))[0];
    if (!n || c.dist(last, n) > 3) break;
    hit.push(n); c.hitS(u, n, muls[i]);
    if (onBounce) onBounce(n);
  }
}
const sideCells = (p) => [{ x: p.x - 1, y: p.y }, { x: p.x + 1, y: p.y }];
const frontCell = (u, c) => ({ x: u.x, y: u.y + c.fwd(u) });
const tauntMe = (u, e) => { if (!e.dead) e.taunt = { by: u, turns: 1 }; };

// ---------- 고유 액티브 (이름 → 정의) ----------
const ACT = {
  // ★5
  레오: { name: "몰락의 대참", n: 5, run(u, t, c) {
    const f = c.foesAt(u, c.front(u, 2, 1)); if (!f.length) return false;
    for (const e of f) c.hitS(u, e, Math.abs(e.y - u.y) === 2 ? 1.2 : 0.9); // 조정: 1.4/1.0 → 1.2/0.9
  } },
  알릭: { name: "백은의 창기병", n: 4, moves: true, run(u, t, c) {
    return dashRun(u, t, c, 4, 0.8, (p, d) => !!aheadFoe(p, d, t, c), (path, dir) => {
      for (const a of c.alliesAt(u, c.pathSides(path, dir))) c.shieldOn(u, a, sv(u, "atk", 0.3));
      const e = aheadFoe(u, dir, t, c); if (e) { c.hitS(u, e, 1.5); c.push(u, e, 2); }
    });
  } },
  기디언: { name: "모루 깨기", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    const r = hitC(u, t, 1.3, c);
    if (r.crit) hitAll(u, c.foesAt(u, c.around4(t)), 0.6, c);
    counterX(u, 0.6, u.acts, hasP(u, "노련한 반격") ? u.crit : 0);
  } },
  사일러스: { name: "검은 서리관", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    for (const e of c.foesAt(u, c.row(t, 1))) { c.hitS(u, e, 1.1); c.gaugeAdd(e, -100); }
    if (t.dead) u.acts++; // 쿨다운 1 줄어듦
  } },
  로자: { name: "사자의 이빨", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    let n = 0; for (let i = 0; i < 3; i++) if (!t.dead && c.hitS(u, t, 0.85) > 0) n++; // 조정: 0.7 → 0.85
    if (n === 3) c.mark(t, 15, 2);
  } },
  소피아: { name: "왕녀의 서약", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, 1.0); c.taunt(u, 2, 1);
    for (const a of [u, ...c.alliesAt(u, c.around4(u))]) c.shieldOn(u, a, sv(u, "def", 0.5));
  } },
  엘라: { name: "밤서리 찌르기", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    for (const e of c.foesAt(u, c.line(u, t, 2))) c.hitS(u, e, 1.6); // 조정: 1.1 → 1.6
    c.gaugeAdd(t, -200); c.gaugeAdd(u, 200);
  } },
  케일런: { name: "달빛 회전날", n: 4, moves: true, run(u, t, c) {
    return dashRun(u, t, c, 2, 0.6, (p) => c.foesAt(p, c.front(p, 2, 1)).length > 0, () => {
      hitAll(u, c.foesAt(u, c.front(u, 2, 1)), 0.85, c); // 조정: 1.0 → 0.85
    });
  } },
  벨로르: { name: "황금 성벽", n: 4, run(u, t, c) {
    const f = c.foesAt(u, c.front(u, 1, 2)); if (!f.length) return false;
    for (const e of f) { c.hitS(u, e, 0.9); c.push(u, e, 1); }
    for (const a of c.alliesAt(u, sideCells(u))) c.shieldOn(u, a, sv(u, "def", 0.6));
  } },
  라이라: { name: "빙풍 활강", n: 4, moves: true, run(u, t, c) {
    patch(c);
    // 직선으로 0~2칸 활강해 대상이 사거리 안에 드는 자리 중 적과 가장 먼 곳
    const minFoe = (p) => Math.min(...c.foes(u).map((f) => c.dist(p, f)));
    const cands = [{ path: [], dir: { dx: 0, dy: 0 }, x: u.x, y: u.y }];
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const path = []; let x = u.x, y = u.y;
      for (let k = 0; k < 2; k++) {
        x += dx; y += dy; if (!c.inBoard(x, y) || c.at(x, y)) break;
        path.push({ x, y }); cands.push({ path: path.slice(), dir: { dx, dy }, x, y });
      }
    }
    let best = null, bs = -Infinity;
    for (const k of cands) {
      if (c.dist(k, t) > u.rng) continue;
      const s = minFoe(k) * 10 - k.path.length;
      if (s > bs) { bs = s; best = k; }
    }
    if (!best) return false;
    c.moveTo(u, best); u.flags.moved = best.path.length;
    if (best.path.length) hitAll(u, c.foesAt(u, c.pathSides(best.path, best.dir)), 0.6, c);
    if (t.dead) return;
    c.hitS(u, t, 1.3);
    hitAll(u, c.foesAt(u, c.around4(t)), 0.7, c);
  } },
  미리엘: { name: "성천의 물결", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    hitAll(u, c.foesAt(u, c.line(u, t, 3)), 0.6, c); // 조정: 0.7 → 0.6, 회복 셋 ×0.8 → 둘 ×0.7
    const al = c.friends(u).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, 2);
    for (const a of al) c.heal(u, a, c.healPower(u, 0.7));
  } },
  탈리아: { name: "그림자 볼트", n: 5, run(u, t, c) {
    if (!c.inRange(u, t, 1)) return false;
    c.hitS(u, t, c.dist(u, t) >= 4 ? 1.8 : 1.55, { critBonus: 15 }); // 조정: 2.4/2.0 치명+30 → 1.8/1.55 치명+15
  } },
  리아나: { name: "새벽 화살비", n: 5, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    let n = 0;
    for (const e of c.foesAt(u, c.square(t, 1))) if (c.hitS(u, e, e === t ? 1.0 : 0.4) > 0) n++; // 조정: 1.2/0.6 → 1.0/0.4
    for (let i = 0; i < Math.min(5, n); i++) { const lo = c.lowestAlly(u); if (!lo) break; c.heal(u, lo, sv(u, "atk", 0.1)); }
  } },
  토르바: { name: "피의 쌍도끼", n: 4, run(u, t, c) {
    const f = c.foesAt(u, c.around4(u)); if (!f.length) return false;
    for (let i = 0; i < 2; i++) for (const e of f) if (!e.dead) c.hitS(u, e, 0.95); // 조정: 1.1 → 0.95
    c.buff(u, "atk", 20, 2); c.buff(u, "def", -20, 2);
  } },
  브루니: { name: "수정 기둥", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    const side = c.foesAt(u, c.around4(t));
    c.hitS(u, t, 1.35); hitAll(u, side, 0.8, c); // 조정: 1.2/0.7 → 1.35/0.8
    if (!t.dead) c.push(u, t, 1);
    for (const e of [t, ...side]) c.gaugeAdd(e, -100);
  } },
  에바: { name: "천익 강림", n: 5, moves: true, run(u, t, c) {
    patch(c);
    // 4방향 1~3칸 앞 빈 칸 중 착지 주변 4칸 적이 가장 많은 곳(같으면 대상과 가까운 곳)
    let best = null, bs = -Infinity;
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const over = [];
      for (let k = 1; k <= 3; k++) {
        const x = u.x + dx * k, y = u.y + dy * k;
        if (!c.inBoard(x, y)) break;
        const o = c.at(x, y);
        if (o) { over.push(o); continue; }
        const p = { x, y, side: u.side };
        const nf = c.foesAt(p, c.around4(p)).length;
        if (!nf) continue;
        const s = nf * 100 - c.dist(p, t) * 5 + over.length;
        if (s > bs) { bs = s; best = { p, over: over.slice() }; }
      }
    }
    if (!best) return false;
    const k = c.dist(u, best.p); c.moveTo(u, best.p); u.flags.moved = k;
    hitAll(u, c.foesAt(u, c.around4(u)), 1.0, c);
    for (const a of best.over) if (a.side === u.side) c.heal(u, a, sv(u, "atk", 0.3));
  } },
  시엘라: { name: "뿌리 묶기", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    for (const e of c.foesAt(u, c.cross(t))) { c.hitS(u, e, 0.9); c.gaugeAdd(e, -150); } // 조정: 0.8 → 0.9, 회복 대상 = 나와 주변 → 가장 다친 아군 둘 추가
    for (const a of [u, ...c.alliesAt(u, c.around4(u))]) c.heal(u, a, c.healPower(u, 0.7));
    for (const a of c.friends(u).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp).slice(0, 2)) c.heal(u, a, c.healPower(u, 0.5));
  } },

  // ★4
  가론: { name: "성문 걸쇠", n: 4, run(u, t, c) {
    const fc = frontCell(u, c), o = c.at(fc.x, fc.y);
    const e = o && o.side !== u.side ? o : c.inRange(u, t) ? t : null;
    if (!e) return false;
    c.hitS(u, e, 1.2);
    if (!e.dead) {
      const r = c.push(u, e, 2);
      if (r.bump) { c.hitS(u, e, 0.5); if (r.bump.side !== u.side) c.hitS(u, r.bump, 0.5); }
    }
    c.buff(u, "def", 20, 2);
  } },
  빈센트: { name: "흉터 긋기", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, 1.0);
    if (t.dead) return;
    const d = sideDir(u, t), bx = t.x + d.dx, by = t.y + d.dy;
    if ((d.dx || d.dy) && c.inBoard(bx, by) && !c.at(bx, by)) { c.moveTo(u, { x: bx, y: by }); c.hitS(u, t, 0.8); }
  } },
  오스윈: { name: "외눈 관통탄", n: 5, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    for (const e of c.foesAt(u, c.line(u, t, 3))) if (hitC(u, e, 1.3, c).crit) c.buff(e, "def", -20, 2);
  } },
  아리아: { name: "은빛 창돌격", n: 4, moves: true, run(u, t, c) {
    return dashRun(u, t, c, 3, 0.6, (p, d) => !!aheadFoe(p, d, t, c), (path, dir) => {
      const e = aheadFoe(u, dir, t, c); if (e) c.hitS(u, e, 1.2 + 0.1 * path.length);
    });
  } },
  클라라: { name: "순찰대의 표식", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    patch(c);
    c.hitS(u, t, 1.0); // 조정: 1.2 → 1.0, N 3 → 4
    if (t.dead) return;
    c.mark(t, 15, 2);
    const m = t.marks[t.marks.length - 1];
    (t.flags.onDeath = t.flags.onDeath || []).push(() => { if (t.marks.includes(m)) c.gaugeAdd(u, 300); });
  } },
  니나: { name: "광장의 첫 칼", n: 3, run(u, t, c) {
    const f = c.foes(u).filter((e) => c.dist(u, e) <= u.rng).sort((a, b) => c.dist(u, a) - c.dist(u, b)).slice(0, 2);
    if (!f.length) return false;
    const list = f.length === 1 ? [f[0], f[0]] : f;
    const got = new Set();
    for (const e of list) if (!e.dead && c.hitS(u, e, 1.0) > 0) got.add(e);
    c.gaugeAdd(u, 100 * got.size);
  } },
  실반: { name: "잎새 방벽", n: 4, run(u, t, c) {
    const f = c.foesAt(u, c.around4(u)); if (!f.length) return false;
    for (const e of f) { c.hitS(u, e, 0.8); c.push(u, e, 1); }
    addX(u, { until: u.acts + 1, takeMul: (uu, att, cc, opt) => (isMagic(att, opt) || cc.dist(uu, att) > 1 ? 0.7 : 1) });
  } },
  네리스: { name: "그림자 가르기", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    if (hitC(u, t, 1.3, c).crit) c.gaugeAdd(u, 300);
  } },
  비그디스: { name: "만년설 사태", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    const [l, r] = t.x + 2 >= c.W ? [2, 1] : [1, 2];
    const cells = []; for (let x = t.x - l; x <= t.x + r; x++) cells.push({ x, y: t.y });
    for (const e of c.foesAt(u, cells)) { c.hitS(u, e, 0.9); c.gaugeAdd(e, -100); }
  } },
  드레이크: { name: "엄정한 일격", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, 1.1); c.buff(t, "atk", -20, 2); c.taunt(u, 2, 1);
  } },
  이지도르: { name: "주저 없는 창", n: 4, moves: true, run(u, t, c) {
    const ln = (p, d) => [{ x: p.x + d.dx, y: p.y + d.dy }, { x: p.x + 2 * d.dx, y: p.y + 2 * d.dy }];
    return dashRun(u, t, c, 2, 0.5, (p, d) => c.foesAt(p, ln(p, d)).length > 0, (path, dir) => {
      hitAll(u, c.foesAt(u, ln(u, dir)), 1.1, c);
    });
  } },
  플로라: { name: "노기사의 성벽", n: 4, run(u, t, c) {
    const f = c.foesAt(u, c.front(u, 1, 1)); if (!f.length) return false;
    hitAll(u, f, 1.0, c);
    for (const a of c.alliesAt(u, c.around4(u))) c.buff(a, "mdf", 20, 3);
  } },
  아엘라: { name: "달빛 쌍검무", n: 4, run(u, t, c) {
    const f = c.foesAt(u, c.around4(u)); if (!f.length) return false;
    for (let i = 0; i < 2; i++) for (const e of f) if (!e.dead) c.hitS(u, e, 0.7);
  } },
  다넬라: { name: "폭포 가르기", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    const f = c.foesAt(u, c.line(u, t, 2));
    hitAll(u, f, 1.1, c);
    for (const e of f.sort((a, b) => c.dist(u, b) - c.dist(u, a))) if (!e.dead) c.push(u, e, 1);
  } },
  타리엘: { name: "서리 망치", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, 1.2);
    for (const e of c.foesAt(u, c.around4(t))) c.gaugeAdd(e, -100);
    c.taunt(u, 2, 1);
  } },
  나르비: { name: "산길 휩쓸기", n: 4, run(u, t, c) {
    const f = c.foesAt(u, c.front(u, 1, 1)); if (!f.length) return false;
    hitAll(u, f, 1.1, c);
    const fc = frontCell(u, c), mid = c.at(fc.x, fc.y);
    if (mid && mid.side !== u.side) c.push(u, mid, 1);
  } },
  브락: { name: "용광로 방패", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, 1.0);
    counterX(u, 0.4, u.acts + 2);
  } },
  바르그: { name: "서리 기병 질주", n: 4, moves: true, run(u, t, c) {
    patch(c);
    if (c.dist(u, t) > 6) return false;
    // 한 번 꺾을 수 있는 5칸 돌진: 대상 옆 칸에 닿는 가장 짧은 길
    const sx = Math.sign(t.x - u.x), sy = Math.sign(t.y - u.y);
    const dirs = []; if (sx) dirs.push({ dx: sx, dy: 0 }); if (sy) dirs.push({ dx: 0, dy: sy });
    let best = null;
    const walk = (x, y, d, k) => { const o = []; for (let i = 0; i < k; i++) { x += d.dx; y += d.dy; if (!c.inBoard(x, y) || c.at(x, y)) return null; o.push({ x, y }); } return o; };
    for (const d1 of dirs) {
      const d2 = dirs.find((d) => d !== d1);
      for (let k1 = 0; k1 <= 5; k1++) {
        const p1 = walk(u.x, u.y, d1, k1); if (!p1) break;
        const e1 = p1.length ? p1[p1.length - 1] : { x: u.x, y: u.y };
        for (let k2 = 0; k2 <= (d2 ? 5 - k1 : 0); k2++) {
          const p2 = d2 ? walk(e1.x, e1.y, d2, k2) : []; if (!p2) break;
          const end = p2.length ? p2[p2.length - 1] : e1;
          if (c.dist(end, t) === 1 && (!best || k1 + k2 < best.len)) best = { len: k1 + k2, p1, p2, d1, d2, end };
        }
      }
    }
    if (!best) return false;
    c.moveTo(u, best.end); u.flags.moved = best.len;
    const sides = [...c.pathSides(best.p1, best.d1), ...(best.d2 ? c.pathSides(best.p2, best.d2) : [])];
    hitAll(u, c.foesAt(u, sides).filter((e) => e !== t), 0.6, c);
    if (!t.dead) c.hitS(u, t, 1.2);
    if (best.len >= 3 && hasP(u, "늙은 경기병")) c.gaugeAdd(u, 100);
  } },
  군힐드: { name: "용병의 기도", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, 1.0);
    const al = c.friends(u).filter((f) => f.hp < f.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, 2);
    for (const a of al) { c.heal(u, a, c.healPower(u, 0.8)); c.buff(a, "def", 15, 2); }
  } },

  // ★3
  하겐: { name: "트리아의 벽", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, 1.0); c.taunt(u, 2, 1); c.buff(u, "dmgTaken", -25, 2);
  } },
  카이: { name: "칼바람 질주", n: 4, moves: true, run(u, t, c) {
    return dashRun(u, t, c, 3, 0.7, (p, d) => !!aheadFoe(p, d, t, c), (path, dir) => {
      const e = aheadFoe(u, dir, t, c); if (e) c.hitS(u, e, 1.0);
      c.gaugeAdd(u, 200);
    });
  } },
  엘레나: { name: "눈송이 결정", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    chain(u, t, c, [1.0, 0.7, 0.5], (e) => c.gaugeAdd(e, -50));
  } },
  발고: { name: "룬 담금질", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.shieldOn(u, u, c.healPower(u, 0.6));
    c.hitS(u, t, 1.0); hitAll(u, c.foesAt(u, c.around4(t)), 0.6, c);
  } },
  펜크: { name: "갱도 뚫기", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    const f = c.foesAt(u, c.line(u, t, 2)).sort((a, b) => c.dist(u, a) - c.dist(u, b));
    f.forEach((e, i) => c.hitS(u, e, i === 0 ? 1.3 : 0.8));
  } },
  칼렙: { name: "항구의 망치", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, 1.2); if (!t.dead) { c.push(u, t, 1); tauntMe(u, t); }
  } },
  자라: { name: "서리 경전", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, 1.3);
    c.shieldOn(u, c.lowestAlly(u) || u, c.healPower(u, 0.5));
  } },
  베아트리체: { name: "도리깨 회전", n: 4, run(u, t, c) {
    const f = c.foesAt(u, c.around4(u)); if (!f.length) return false;
    for (const e of f) { c.hitS(u, e, 0.9); c.push(u, e, 1); }
  } },
  아그네스: { name: "향로의 불씨", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    hitAll(u, c.foesAt(u, c.cross(t)), 0.7, c);
    for (const a of c.alliesAt(u, c.around4(u))) c.heal(u, a, c.healPower(u, 0.6));
  } },
  브리아나: { name: "성벽 고정", n: 4, run(u, t, c) {
    const f = c.foesAt(u, c.front(u, 1, 1)); if (!f.length) return false;
    hitAll(u, f, 0.8, c);
    c.buff(u, "def", 20, 3); addX(u, { until: u.acts + 2, unpushable: true });
  } },
  다엘린: { name: "나무꾼의 일격", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, t.hp > u.hp ? 1.8 : 1.5);
  } },
  레반: { name: "천 년의 방패", n: 4, run(u, t, c) {
    const f = c.foesAt(u, c.front(u, 1, 1)); if (!f.length) return false;
    hitAll(u, f, 0.9, c);
    for (const a of c.alliesAt(u, c.around4(u))) addX(a, { until: a.acts + 2, takeMul: (uu, att, cc, opt) => (isMagic(att, opt) ? 0.8 : 1) });
  } },
  소렐: { name: "흉터의 투창", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    const m = c.dist(u, t) >= 4 ? 1.05 : 0.9; // 조정: 1.5/1.2 → 1.05/0.9
    hitAll(u, c.foesAt(u, c.line(u, t, 2)), m, c);
  } },
  렐리아: { name: "유적 가르기", n: 4, moves: true, run(u, t, c) {
    return dashRun(u, t, c, 2, 0.5, (p) => c.foesAt(p, c.front(p, 1, 1)).length > 0, () => {
      hitAll(u, c.foesAt(u, c.front(u, 1, 1)), 1.0, c);
    });
  } },
  울라: { name: "주점의 촛불", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    chain(u, t, c, [1.2, 0.8]);
  } },
  이르마: { name: "수정굴 메아리", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, 0.8);
    const o = c.foes(u).filter((e) => e !== t && c.dist(u, e) <= u.rng).sort((a, b) => c.dist(t, a) - c.dist(t, b))[0];
    const e2 = o || t; if (!e2.dead) c.hitS(u, e2, 0.8);
  } },

  // ★2
  울릭: { name: "거인의 내려찍기", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    const side = c.foesAt(u, c.around4(t));
    c.hitS(u, t, 1.0 + 0.6 * (u.hp / u.maxHp));
    hitAll(u, side, 0.4, c);
  } },
  세드릭: { name: "결투의 찌르기", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, c.foesAt(u, c.around4(t)).length ? 1.3 : 1.7);
  } },
  피어스: { name: "성문 창벽", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    for (const e of c.foesAt(u, c.line(u, t, 2))) if (c.hitS(u, e, 0.9) > 0) tauntMe(u, e);
  } },
  세린: { name: "트리아의 등불", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    const side = c.foesAt(u, sideCells(t));
    c.hitS(u, t, 1.2); hitAll(u, side, 0.6, c);
  } },
  테사: { name: "뒷골목 한 방", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    patch(c); c.hitS(u, t, 1.1, { critBonus: 40 });
  } },
  케일라: { name: "평원 질주창", n: 4, moves: true, run(u, t, c) {
    const ln = (p, d) => [{ x: p.x + d.dx, y: p.y + d.dy }, { x: p.x + 2 * d.dx, y: p.y + 2 * d.dy }];
    return dashRun(u, t, c, 3, 0, (p, d) => c.foesAt(p, ln(p, d)).length > 0, (path, dir) => {
      hitAll(u, c.foesAt(u, ln(u, dir)), 1.0, c);
    });
  } },
  힐데: { name: "모루 두드림", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, 1.1);
    for (const a of c.alliesAt(u, c.around4(u))) c.buff(a, "atk", 10, 2);
  } },
  라이너: { name: "회오리 투창", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    hitAll(u, c.foesAt(u, c.line(u, t, 3)), 0.9, c);
  } },
  엘리엇: { name: "낫 휩쓸기", n: 4, moves: true, run(u, t, c) {
    return dashRun(u, t, c, 2, 0, (p) => c.foesAt(p, c.around4(p)).length > 0, () => {
      hitAll(u, c.foesAt(u, c.around4(u)), 0.8, c);
    });
  } },
  이고르: { name: "신동의 돌풍", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    const f = c.foesAt(u, c.line(u, t, 3));
    hitAll(u, f, 1.0, c);
    for (const e of f.sort((a, b) => c.dist(u, b) - c.dist(u, a))) if (!e.dead) c.push(u, e, 1);
  } },
  비앙카: { name: "재의 낙인", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, t.dots.length ? 1.6 : 1.2);
  } },
  다프네: { name: "어린 창날 돌격", n: 4, moves: true, run(u, t, c) {
    return dashRun(u, t, c, 3, 0.5, (p) => c.foesAt(p, c.front(p, 1, 1)).length > 0, () => {
      hitAll(u, c.foesAt(u, c.front(u, 1, 1)), 0.8, c);
    });
  } },
  앨리스: { name: "단검 부채", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    hitAll(u, c.foesAt(u, c.row(t, 1)), 0.8, c);
  } },
  셀리안: { name: "돌팔매 튕기기", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    chain(u, t, c, [1.0, 0.6]);
  } },
  엘다린: { name: "곡도 반달", n: 4, run(u, t, c) {
    const f = c.foesAt(u, c.front(u, 1, 1)); if (!f.length) return false;
    hitAll(u, f, 0.9, c);
  } },
  세라핀: { name: "잠결의 도끼", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    patch(c);
    c.hitS(u, t, u.flags.evadeActs === u.acts - 1 ? 2.0 : 1.2);
  } },
  프리다: { name: "약초 연기", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, 0.8);
    const lo = c.lowestAlly(u) || u;
    c.heal(u, lo, c.healPower(u, 1.0)); c.buff(lo, "def", 10, 2);
  } },

  // ★1
  미르: { name: "첫 화살", n: 3, moves: true, run(u, t, c) {
    patch(c);
    // 이동 전 한 번 불려 자리를 기억하고(false), 평소 이동 뒤 다시 불릴 때 쏜다
    if (u.flags.mirPre !== u.acts) { u.flags.mirPre = u.acts; u.flags.mirPos = { x: u.x, y: u.y }; return false; }
    if (!c.inRange(u, t)) return false;
    const p = u.flags.mirPos;
    const back = u.flags.retreatAct === u.acts || (p && c.dist(u, t) > c.dist(p, t));
    c.hitS(u, t, back ? 1.5 : 1.2);
  } },
  아이비: { name: "잎새 회오리", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, 1.0); if (!t.dead) c.push(u, t, 1);
  } },
  엘로웬: { name: "숲문 지키기", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, 1.0);
    for (const a of [u, ...c.alliesAt(u, sideCells(u))]) c.buff(a, "def", 10, 2);
  } },
  니콜라스: { name: "철퇴 내려치기", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, 1.3); c.gaugeAdd(t, -100);
  } },
  파울로: { name: "철부지 불덩이", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    const ring = c.around4(t);
    const side = c.foesAt(u, ring), al = c.alliesAt(u, ring).filter((a) => a !== u);
    c.hitS(u, t, 1.2); hitAll(u, side, 0.7, c);
    for (const a of al) c.hitS(u, a, 0.3, { noCounter: true });
  } },
  율리안: { name: "은퇴 기사의 가르침", n: 3, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    c.hitS(u, t, 1.0);
    for (const a of c.alliesAt(u, c.around4(u))) c.buff(a, "mdf", 15, 2);
  } },
  우나: { name: "가시 돌진", n: 4, moves: true, run(u, t, c) {
    return dashRun(u, t, c, 2, 0, (p, d) => !!aheadFoe(p, d, t, c), (path, dir) => {
      const e = aheadFoe(u, dir, t, c); if (e) c.hitS(u, e, 1.2);
      counterX(u, 0.3, u.acts + 1);
    });
  } },
  아스텔: { name: "꽃잎 낫바람", n: 4, moves: true, run(u, t, c) {
    return dashRun(u, t, c, 4, 0.5, (p) => c.foesAt(p, c.around4(p)).length > 0, () => {
      hitAll(u, c.foesAt(u, c.around4(u)), 0.6, c);
    });
  } },
  가르: { name: "구르는 구슬", n: 4, run(u, t, c) {
    if (!c.inRange(u, t)) return false;
    for (const e of c.foesAt(u, c.line(u, t, 3))) if (c.hitS(u, e, 0.8) > 0) c.buff(e, "def", -10, 2);
  } },
};

// ---------- 고유 패시브 (✦ 22명) ----------
// 모든 고유 패시브는 onStart 에서 patch(c) 를 먼저 건다(치명·회피·쓰러짐 알림)
function PV(p) {
  const os = p.onStart, ot = p.onTurn;
  p.onStart = (u, c) => { patch(c); if (os) os(u, c); };
  p.onTurn = (u, c) => { patch(c); if (ot) ot(u, c); };
  return p;
}
const PAS = {
  // 사거리 2는 영웅 보정(adj.rng)에 이미 있음. 2칸 떨어진 적은 엔진상 근접 반격이 없음
  레오: PV({ name: "검이 닿는 곳이 넓다", dealMul: (u, t, c) => (c.dist(u, t) === 2 ? 1.08 : 1) }), // 조정: 1.15 → 1.08
  기디언: PV({ name: "노련한 반격", counter: { chance: 0.25, mul: 0.6, critBonus: 0 },
    onStart: (u) => { own(u).counter = { chance: 0.25, mul: 0.6, critBonus: u.crit }; } }), // 반격 치명 2배 = 내 치명만큼 더
  케일런: PV({ name: "긴 날의 글레이브" }), // 사거리 2는 adj.rng, 2칸 거리 반격 없음은 엔진 기본
  라이라: PV({ name: "바람을 타는 대마법사", dealMul: (u, t, c, opt) => ((u.flags.moved || 0) > 0 && isMagic(u, opt) ? 1.1 : 1) }), // 이동 2는 adj.mov
  탈리아: PV({ name: "어둠 속의 저격",
    onHit: (u) => { u.flags.wasHit = 1; },
    onTurn: (u, c) => { if (!u.flags.wasHit) c.buff(u, "critFlat", 10, 1); } }),
  토르바: PV({ name: "광전사", dealMul: (u) => 1 + Math.min(40, 5 * Math.floor((1 - u.hp / u.maxHp) * 10 + 1e-9)) / 100 }),
  오스윈: PV({ name: "한쪽 눈의 사냥꾼", onTurn: (u, c) => { if (!((u.flags.moved || 0) > 0)) c.buff(u, "critFlat", 15, 1); } }),
  네리스: PV({ name: "어둠의 검사",
    onEvade: (u) => { u.flags.sureCrit = 1; },
    onTurn: (u, c) => { if (u.flags.sureCrit) { u.flags.sureCrit = 0; c.buff(u, "critFlat", 1000, 1); } } }),
  플로라: PV({ name: "노기사 플로라",
    takeMul: (u, att, c, opt) => (isMagic(att, opt) ? 0.85 : 1),
    onHit: (u, att, d, c, opt) => { if (isMagic(att, opt)) c.gaugeAdd(u, 100); } }),
  바르그: PV({ name: "늙은 경기병", afterAttack: (u, t, c) => { if ((u.flags.moved || 0) >= 3) c.gaugeAdd(u, 100); } }), // 이동은 adj.mov
  하겐: PV({ name: "트리아의 방패", guard: { share: 0.2, reduce: 0.1 } }),
  발고: PV({ name: "룬 대장장이", dealMul: (u, t, c, opt) => (u.shield > 0 && isMagic(u, opt) ? 1.1 : 1) }),
  레반: PV({ name: "마력 끌어당기기", onHit: (u, att, d, c, opt) => { if (att.side !== u.side && isMagic(att, opt)) tauntMe(u, att); } }),
  소렐: PV({ name: "흉터의 순찰자", stat: { rng: 1 } }), // 조정: 4칸 이상 피해 +10% 뺌
  울릭: PV({ name: "주점의 거인",
    takeMul: (u) => (u.hp >= u.maxHp * 0.7 ? 0.9 : 1),
    onStart: (u) => { addX(u, { until: Infinity, unpushable: (uu) => uu.hp >= uu.maxHp * 0.7 }); } }),
  테사: PV({ name: "뒷골목 검사", onCrit: (u, t, c) => c.gaugeAdd(u, 100) }),
  이고르: PV({ name: "대신전의 신동",
    onStart: (u) => { const N = Math.max(2, ((u.active && u.active.n) || 4) - ((u.passive && u.passive.cdr) || 0)); u.acts = N - 1; } }),
  세라핀: PV({ name: "천 년을 졸던 엘프", onEvade: (u, a, c) => c.gaugeAdd(u, 150) }),
  미르: PV({ name: "트리아의 명사수", onCrit: (u, t, c) => {
    const x = u.x, y = u.y - c.fwd(u);
    if (c.inBoard(x, y) && !c.at(x, y)) { u.y = y; u.flags.retreatAct = u.acts; }
  } }),
  파울로: PV({ name: "철부지 전투 마법사", onStart: (u, c) => c.gaugeAdd(u, -200) }),
  율리안: PV({ name: "은퇴한 기사", onStart: (u, c) => {
    for (const f of c.friends(u)) if (f !== u) addX(f, { until: Infinity,
      takeMul: (ff, att, cc, opt) => (isMagic(att, opt) && !u.dead && u.hp <= u.maxHp * 0.5 && cc.dist(ff, u) === 1 ? 0.9 : 1) });
  } }),
  아스텔: PV({ name: "떠도는 고대 엘프", onStart: (u, c) => c.gaugeAdd(u, 200) }), // 이동은 adj.mov
};

// ---------- 이름 → 영웅 id ----------
const BYNAME = {};
for (const h of HEROES) if (h.unique) {
  if (BYNAME[h.name]) throw new Error("유니크 이름 중복: " + h.name);
  BYNAME[h.name] = h.id;
}
const toId = (obj) => {
  const o = {};
  for (const [name, v] of Object.entries(obj)) {
    const id = BYNAME[name];
    if (!id) throw new Error("유니크 영웅 이름을 찾지 못함: " + name);
    o[id] = v;
  }
  return o;
};

module.exports = { ACTIVE: toId(ACT), PASSIVE: toId(PAS), patch, own };

};
__mods['skill_assign'] = function (module, exports, require) {
// 자동 생성: node make_skill_assign.js (공용 스킬 정식 배정, 2026-12-02)
module.exports = {"hagen":{},"garon":{"passive":"굳건함"},"tomas":{"active":"도발 강타","passive":"수호"},"gideon":{},"piers":{"passive":"굳건함"},"helga":{"active":"도발 강타","passive":"굳건함"},"sophia":{"passive":"굳건함"},"freya":{"active":"방패 돌진","passive":"불굴"},"greta":{"active":"대지 휘두르기","passive":"불굴"},"silvan":{"passive":"수호"},"vaelor":{"passive":"수호"},"elowen":{"passive":"수호"},"bron":{"active":"반격 자세","passive":"방패 벽"},"gorm":{"active":"철벽 가르기","passive":"방패 벽"},"olgar":{"active":"철벽 가르기","passive":"굳건함"},"hilde":{"passive":"굳건함"},"astrid":{"active":"철벽 가르기","passive":"굳건함"},"h111":{"passive":"굳건함"},"h115":{"active":"방패 돌진","passive":"수호"},"h121":{"active":"도발 강타","passive":"불굴"},"h132":{"active":"도발 강타","passive":"굳건함"},"h134":{"active":"대지 휘두르기","passive":"불굴"},"h143":{"passive":"불굴"},"h145":{"active":"대지 휘두르기","passive":"불굴"},"h150":{},"h155":{"active":"대지 휘두르기","passive":"수호"},"h156":{},"h160":{"active":"도발 강타","passive":"방패 벽"},"h172":{"active":"도발 강타","passive":"수호"},"h175":{"passive":"불굴"},"h176":{"active":"방패 돌진","passive":"불굴"},"h179":{"active":"반격 자세","passive":"방패 벽"},"h180":{"active":"대지 휘두르기","passive":"방패 벽"},"h189":{"active":"방패 돌진","passive":"불굴"},"h200":{"passive":"방패 벽"},"h208":{"active":"반격 자세","passive":"수호"},"h211":{"active":"방패 돌진","passive":"수호"},"h217":{},"h241":{"passive":"수호"},"h242":{"active":"방패 돌진","passive":"수호"},"h243":{"active":"반격 자세","passive":"방패 벽"},"h254":{"active":"반격 자세","passive":"방패 벽"},"h261":{"passive":"방패 벽"},"h263":{"active":"철벽 가르기","passive":"불굴"},"h266":{"active":"반격 자세","passive":"방패 벽"},"h270":{"active":"도발 강타","passive":"방패 벽"},"h285":{"active":"철벽 가르기","passive":"굳건함"},"h288":{"active":"철벽 가르기","passive":"굳건함"},"h289":{"active":"철벽 가르기","passive":"굳건함"},"h291":{"active":"반격 자세","passive":"방패 벽"},"leo":{},"eric":{"active":"꿰뚫기","passive":"추격"},"vincent":{"passive":"약점 노리기"},"ulric":{},"cedric":{"passive":"약점 노리기"},"dante":{"active":"꿰뚫기","passive":"추격"},"roza":{"passive":"약점 노리기"},"nina":{"passive":"추격"},"tessa":{},"ella":{"passive":"약점 노리기"},"celine":{"active":"꿰뚫기","passive":"추격"},"fenor":{"active":"처형","passive":"추격"},"riel":{"active":"처형","passive":"피의 갈증"},"sylvi":{"active":"처형","passive":"추격"},"neris":{},"torva":{},"hamrik":{"active":"회전 베기","passive":"피의 갈증"},"fenk":{"passive":"피의 갈증"},"brenna":{"active":"회전 베기","passive":"피의 갈증"},"kelda":{"active":"꿰뚫기","passive":"광폭"},"h107":{"active":"회전 베기","passive":"추격"},"h112":{"active":"처형","passive":"약점 노리기"},"h114":{"passive":"광폭"},"h124":{"active":"강타","passive":"광폭"},"h129":{"active":"강타","passive":"광폭"},"h137":{"active":"꿰뚫기","passive":"피의 갈증"},"h139":{"active":"강타","passive":"광폭"},"h148":{"active":"연속 베기","passive":"피의 갈증"},"h162":{"active":"처형","passive":"약점 노리기"},"h167":{"active":"강타","passive":"광폭"},"h168":{"active":"연속 베기","passive":"피의 갈증"},"h171":{"active":"처형","passive":"추격"},"h181":{"active":"강타","passive":"광폭"},"h182":{"active":"연속 베기","passive":"추격"},"h195":{"active":"처형","passive":"약점 노리기"},"h202":{"active":"연속 베기","passive":"추격"},"h204":{"passive":"광폭"},"h221":{"active":"연속 베기","passive":"추격"},"h225":{"passive":"약점 노리기"},"h226":{"passive":"약점 노리기"},"h228":{"active":"연속 베기","passive":"피의 갈증"},"h229":{"passive":"약점 노리기"},"h231":{"active":"강타","passive":"광폭"},"h246":{},"h252":{"active":"꿰뚫기","passive":"피의 갈증"},"h259":{"active":"강타","passive":"광폭"},"h260":{"passive":"광폭"},"h274":{"active":"회전 베기","passive":"약점 노리기"},"h297":{"active":"회전 베기","passive":"피의 갈증"},"h300":{"active":"연속 베기","passive":"피의 갈증"},"kai":{"passive":"날쌘 몸"},"bart":{"active":"창 관통","passive":"사냥꾼"},"alric":{"passive":"사냥꾼"},"rolf":{"active":"돌파","passive":"기동"},"aria":{"passive":"사냥꾼"},"vera":{"active":"창 관통","passive":"사냥꾼"},"karin":{"active":"돌격의 함성","passive":"날쌘 몸"},"brigitte":{"active":"돌파","passive":"돌진"},"caelan":{},"kaela":{"passive":"날쌘 몸"},"thrak":{"active":"짓밟기","passive":"날쌘 몸"},"hurn":{"active":"짓밟기","passive":"사냥꾼"},"gunna":{"active":"짓밟기","passive":"날쌘 몸"},"tilda":{"active":"짓밟기","passive":"사냥꾼"},"h110":{"active":"돌파","passive":"돌진"},"h120":{"active":"측면 습격","passive":"날쌘 몸"},"h125":{"passive":"사냥꾼"},"h127":{"active":"돌파","passive":"돌진"},"h136":{"active":"돌파","passive":"돌진"},"h138":{"active":"측면 습격","passive":"날쌘 몸"},"h147":{"passive":"돌진"},"h154":{"passive":"날쌘 몸"},"h161":{"active":"창 관통","passive":"사냥꾼"},"h163":{"active":"돌격의 함성","passive":"사냥꾼"},"h170":{"passive":"돌진"},"h177":{"active":"돌격의 함성","passive":"기동"},"h178":{"passive":"돌진"},"h185":{"active":"돌파","passive":"돌진"},"h193":{"active":"측면 습격","passive":"기동"},"h196":{"active":"측면 습격","passive":"날쌘 몸"},"h213":{"active":"돌격의 함성","passive":"돌진"},"h214":{"active":"측면 습격","passive":"날쌘 몸"},"h216":{"active":"측면 습격","passive":"기동"},"h222":{},"h232":{"active":"창 관통","passive":"날쌘 몸"},"h236":{"active":"측면 습격","passive":"기동"},"h238":{"active":"돌파","passive":"돌진"},"h239":{"passive":"돌진"},"h247":{"active":"측면 습격","passive":"기동"},"h249":{"active":"돌격의 함성","passive":"기동"},"h251":{"active":"돌격의 함성","passive":"기동"},"h262":{"active":"짓밟기","passive":"사냥꾼"},"h267":{"active":"짓밟기","passive":"사냥꾼"},"h269":{},"h278":{"active":"짓밟기","passive":"기동"},"h279":{"active":"돌격의 함성","passive":"기동"},"h282":{"active":"짓밟기","passive":"돌진"},"h283":{"active":"돌파","passive":"기동"},"h292":{"active":"창 관통","passive":"사냥꾼"},"h294":{"active":"창 관통","passive":"기동"},"dorian":{"active":"폭발","passive":"속성 심화"},"felix":{"active":"속성 사슬","passive":"마력 흐름"},"silas":{"passive":"마력 방벽"},"hugo":{"active":"집중 영창","passive":"원소 숙련"},"serin":{"passive":"속성 심화"},"elena":{"passive":"마력 방벽"},"ivy":{"passive":"마력 방벽"},"lucia":{"active":"폭발","passive":"속성 심화"},"odette":{"active":"집중 영창","passive":"원소 숙련"},"noah":{"active":"관통 광선","passive":"마력 방벽"},"eolas":{"active":"속성 사슬","passive":"마력 방벽"},"sorin":{"active":"폭발","passive":"원소 숙련"},"ilsa":{"active":"속성 사슬","passive":"마력 방벽"},"lyra":{},"fiora":{"active":"폭발","passive":"마력 방벽"},"vela":{"active":"집중 영창","passive":"마력 방벽"},"balgo":{},"bruni":{"passive":"속성 심화"},"ylva":{"active":"속성 사슬","passive":"속성 심화"},"runa":{"active":"집중 영창","passive":"마력 흐름"},"vigdis":{"passive":"마력 흐름"},"h101":{"active":"속성 사슬","passive":"마력 흐름"},"h103":{"active":"관통 광선","passive":"속성 심화"},"h105":{"active":"집중 영창","passive":"원소 숙련"},"h116":{},"h128":{},"h149":{"active":"속성 구","passive":"마력 흐름"},"h152":{"passive":"마력 방벽"},"h159":{"active":"관통 광선","passive":"속성 심화"},"h165":{"active":"집중 영창","passive":"원소 숙련"},"h169":{"active":"속성 구","passive":"원소 숙련"},"h173":{"passive":"원소 숙련"},"h183":{"active":"집중 영창","passive":"원소 숙련"},"h188":{"active":"폭발","passive":"원소 숙련"},"h191":{"active":"폭발","passive":"속성 심화"},"h201":{"active":"속성 사슬","passive":"마력 방벽"},"h210":{"active":"관통 광선","passive":"속성 심화"},"h215":{"active":"관통 광선","passive":"속성 심화"},"h219":{"active":"집중 영창","passive":"마력 방벽"},"h223":{"active":"관통 광선","passive":"속성 심화"},"h230":{"active":"폭발","passive":"마력 방벽"},"h233":{"active":"속성 구","passive":"원소 숙련"},"h255":{"active":"관통 광선","passive":"마력 흐름"},"h273":{"active":"폭발","passive":"마력 흐름"},"h275":{"passive":"원소 숙련"},"h286":{"active":"관통 광선","passive":"속성 심화"},"h287":{"active":"속성 사슬","passive":"마력 흐름"},"h290":{"active":"속성 구","passive":"마력 흐름"},"h293":{"passive":"원소 숙련"},"h299":{"active":"속성 사슬","passive":"마력 흐름"},"marco":{"active":"저격","passive":"바람 화살"},"kasim":{"active":"연발","passive":"약점 사격"},"renard":{"active":"연발","passive":"약점 사격"},"oswin":{},"nate":{"active":"견제 사격","passive":"거리 유지"},"mir":{},"clara":{"passive":"매의 눈"},"margo":{"active":"꿰뚫는 화살","passive":"매의 눈"},"maya":{"active":"저격","passive":"약점 사격"},"sana":{"active":"화살비","passive":"바람 화살"},"aerin":{"active":"저격","passive":"바람 화살"},"nimir":{"active":"화살비","passive":"바람 화살"},"tavin":{"active":"저격","passive":"약점 사격"},"rien":{"active":"저격","passive":"거리 유지"},"nessa":{"active":"저격","passive":"거리 유지"},"talia":{},"liana":{"passive":"약점 사격"},"kord":{"active":"꿰뚫는 화살","passive":"약점 사격"},"dagran":{"active":"꿰뚫는 화살","passive":"바람 화살"},"dagny":{"active":"꿰뚫는 화살","passive":"약점 사격"},"morna":{"active":"꿰뚫는 화살","passive":"매의 눈"},"h104":{"active":"견제 사격","passive":"거리 유지"},"h113":{"active":"화살비","passive":"매의 눈"},"h117":{"passive":"매의 눈"},"h126":{"active":"연발","passive":"바람 화살"},"h140":{"active":"꿰뚫는 화살","passive":"매의 눈"},"h141":{"active":"연발","passive":"거리 유지"},"h142":{"active":"견제 사격","passive":"매의 눈"},"h157":{"active":"연발","passive":"매의 눈"},"h164":{"active":"저격","passive":"거리 유지"},"h174":{"passive":"매의 눈"},"h186":{"active":"견제 사격","passive":"거리 유지"},"h187":{"active":"견제 사격","passive":"거리 유지"},"h197":{"active":"화살비","passive":"바람 화살"},"h203":{"passive":"매의 눈"},"h206":{"active":"견제 사격","passive":"거리 유지"},"h209":{"active":"견제 사격","passive":"거리 유지"},"h218":{"active":"화살비","passive":"바람 화살"},"h224":{},"h234":{"active":"연발","passive":"약점 사격"},"h235":{"active":"저격","passive":"약점 사격"},"h237":{"active":"견제 사격","passive":"거리 유지"},"h244":{"active":"연발","passive":"거리 유지"},"h250":{"active":"연발","passive":"매의 눈"},"h253":{"active":"화살비","passive":"바람 화살"},"h256":{"active":"꿰뚫는 화살","passive":"바람 화살"},"h257":{"active":"화살비","passive":"바람 화살"},"h264":{"active":"화살비","passive":"바람 화살"},"h295":{"passive":"매의 눈"},"h298":{"active":"꿰뚫는 화살","passive":"약점 사격"},"jonas":{"active":"빛의 일격","passive":"은총"},"lina":{"active":"빛의 일격","passive":"은총"},"lotte":{"active":"정화의 파동","passive":"축복"},"oren":{"active":"수호의 일격","passive":"은총"},"miriel":{"passive":"은총"},"tobbe":{"active":"빛의 일격","passive":"정화"},"sigrun":{"active":"수호의 일격","passive":"정화"},"h102":{"active":"빛의 일격","passive":"정화"},"h106":{"active":"정화의 파동","passive":"상시 회복"},"h108":{"active":"수호의 일격","passive":"정화"},"h109":{"active":"신성한 표식","passive":"축복"},"h118":{"active":"신성한 표식","passive":"축복"},"h119":{"active":"신성한 표식","passive":"정화"},"h122":{"active":"생명 흡수","passive":"축복"},"h123":{"active":"생명 흡수","passive":"축복"},"h130":{"active":"정화의 파동","passive":"정화"},"h131":{"active":"정화의 파동","passive":"정화"},"h133":{"active":"수호의 일격","passive":"정화"},"h135":{"active":"정화의 파동","passive":"정화"},"h144":{"active":"신성한 표식","passive":"상시 회복"},"h146":{"active":"생명 흡수","passive":"상시 회복"},"h151":{"active":"수호의 일격","passive":"정화"},"h153":{"active":"신성한 표식","passive":"축복"},"h158":{"active":"빛의 일격","passive":"축복"},"h166":{"active":"생명 흡수","passive":"축복"},"h184":{"active":"정화의 파동","passive":"축복"},"h190":{"active":"빛의 일격","passive":"은총"},"h192":{"active":"신성한 표식","passive":"축복"},"h194":{"active":"빛의 일격","passive":"상시 회복"},"h198":{"active":"생명 흡수","passive":"은총"},"h199":{"passive":"은총"},"h205":{"active":"생명 흡수","passive":"축복"},"h207":{"active":"정화의 파동","passive":"은총"},"h212":{"active":"빛의 일격","passive":"은총"},"h220":{"active":"수호의 일격","passive":"은총"},"h227":{"active":"정화의 파동","passive":"상시 회복"},"h240":{"passive":"은총"},"h245":{"active":"정화의 파동","passive":"은총"},"h248":{"active":"신성한 표식","passive":"은총"},"h258":{"active":"신성한 표식","passive":"상시 회복"},"h265":{"active":"생명 흡수","passive":"상시 회복"},"h268":{"active":"수호의 일격","passive":"정화"},"h271":{"active":"수호의 일격","passive":"정화"},"h272":{"active":"생명 흡수","passive":"상시 회복"},"h276":{"active":"신성한 표식","passive":"상시 회복"},"h277":{"active":"수호의 일격","passive":"상시 회복"},"h280":{"passive":"정화"},"h281":{"passive":"축복"},"h284":{"active":"빛의 일격","passive":"상시 회복"},"h296":{"active":"생명 흡수","passive":"상시 회복"}};

};
__mods['bonds'] = function (module, exports, require) {
// 명단 상성(별자리 이웃) + 결속 (../../../문서/결속.md). 숫자는 결속.md 그대로.
// applyZodiac(units)  : units 배열 순서 = 명단 순서. 이웃 별자리 거리로 공격·방어·마공·마방에 곱함
// applyBonds(units, only?) : 만족한 결속을 모두 겹쳐 적용. only = 이름 Set(그것만 켬). 반환 = 켜진 결속 이름 목록
"use strict";

const TTI = ["쥐", "소", "범", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];
const SIGNS = ["양자리", "황소자리", "쌍둥이자리", "게자리", "사자자리", "처녀자리", "천칭자리", "전갈자리", "궁수자리", "염소자리", "물병자리", "물고기자리"];
const ZODIAC_BY_DIST = [0, 7, 3, 2, -3, -5, -10]; // 2026-12-01: 처음 안(0/10/5/3/−5/−8/−15)의 2/3
const mod = (a, n) => ((a % n) + n) % n;
const tti = (h) => TTI[mod(h.y - 1, 12)];
const signIdx = (h) => h.m - 1;
const signDist = (a, b) => { const d = Math.abs(signIdx(a) - signIdx(b)); return Math.min(d, 12 - d); };

function zodiacBonus(heroes, ring) { // 명단 순서대로 각 영웅의 % 보너스. 2026-12-02 사용자: 고리로 이어짐(끝자리 ↔ 첫째 자리), 3명 이상일 때
  // ring = { slots: [영웅마다 칸 번호], n: 칸 수 } (2026-12-03 사용자: 띄엄띄엄 세우기 — 바로 옆 칸에 영웅이 있을 때만 이웃, 빈칸을 사이에 두면 안 이어짐). 없으면 빈칸 없이 붙은 고리
  if (ring) {
    const at = new Map(ring.slots.map((s, i) => [s, i])), n = ring.n;
    return heroes.map((h, i) => {
      const s = ring.slots[i], nb = new Set([mod(s - 1, n), mod(s + 1, n)]); nb.delete(s);
      let v = 0; for (const t of nb) if (at.has(t)) v += ZODIAC_BY_DIST[signDist(h, heroes[at.get(t)])];
      return v;
    });
  }
  const n = heroes.length;
  return heroes.map((h, i) => {
    if (n < 2) return 0;
    if (n === 2) return ZODIAC_BY_DIST[signDist(h, heroes[1 - i])];
    return ZODIAC_BY_DIST[signDist(h, heroes[(i + n - 1) % n])] + ZODIAC_BY_DIST[signDist(h, heroes[(i + 1) % n])];
  });
}
function applyZodiac(units, heroes, ring) {
  zodiacBonus(heroes, ring).forEach((pct, i) => { const u = units[i]; for (const k of ["atk", "def", "mat", "mdf"]) u[k] *= 1 + pct / 100; u.zodiac = pct; });
}
// 명단 순서 고르기: 별자리 합이 크도록(간단한 교환 탐색)
function bestOrder(heroes, rng, worst = false) {
  let ord = heroes.slice();
  const score = (o) => zodiacBonus(o).reduce((a, b) => a + b, 0) * (worst ? -1 : 1);
  let best = score(ord);
  for (let it = 0; it < 4000; it++) {
    const i = Math.floor(rng() * ord.length), j = Math.floor(rng() * ord.length);
    if (i === j) continue;
    [ord[i], ord[j]] = [ord[j], ord[i]];
    const s = score(ord);
    if (s >= best) best = s; else [ord[i], ord[j]] = [ord[j], ord[i]];
  }
  return ord;
}

// ---------- 결속 효과 도우미 ----------
const STAT5 = ["hp", "atk", "def", "mat", "mdf"];
function pct(u, keys, v) { for (const k of keys) { u[k] *= 1 + v / 100; if (k === "hp") u.hp = u.maxHp = u.maxHp; } }
function statPct(u, keys, v) { for (const k of keys) { if (k === "hp") { u.maxHp *= 1 + v / 100; u.hp = u.maxHp; } else u[k] *= 1 + v / 100; } }
function hook(u, h) { (u.bondHooks = u.bondHooks || []).push(h); }
function resAll(u, v) { for (const e in u.res) u.res[e] += v; }

// cond(team) → 대상 유닛 목록(빈 배열이면 못 켬). 대상이 '전체'면 team 전체를 돌려줌
const BONDS = [];
const add = (name, group, cond, eff) => BONDS.push({ name, group, cond, eff });
const by = (team, f) => team.filter((x) => f(x.h));
const atLeast = (arr, n) => (arr.length >= n ? arr : []);

// 띠
const TTI_EFF = {
  쥐: (u) => { u.eva += 8; }, 소: (u) => statPct(u, ["def"], 12), 범: (u) => statPct(u, ["atk"], 10), 토끼: (u) => { u.spd += 1; },
  용: (u) => statPct(u, ["mat"], 10), 뱀: (u) => { u.crit += 8; }, 말: (u) => { u.mov += 1; }, 양: (u) => statPct(u, ["hp"], 12),
  원숭이: (u) => { u.crit += 10; }, 닭: (u) => { statPct(u, ["mdf"], 15); hook(u, { takeMul: (uu, a, c, opt) => ((opt && opt.magic) || ["마법", "치유"].includes(a.cls) ? 0.95 : 1) }); }, 개: (u) => hook(u, { takeMul: () => 0.92 }), 돼지: (u) => hook(u, { healRecv: 0.15 }),
};
for (const t of TTI) add(`${t}띠 무리`, "띠", (team) => atLeast(by(team, (h) => tti(h) === t), 4), (us) => us.forEach(TTI_EFF[t]));
const SAMHAP = [["쥐", "용", "원숭이", (u) => statPct(u, ["atk", "mat"], 5)], ["소", "뱀", "닭", (u) => statPct(u, ["def", "mdf"], 5)],
  ["범", "말", "개", (u) => { u.spd += 1; }], ["토끼", "양", "돼지", (u) => statPct(u, ["hp"], 6)]];
// 삼합: 세 띠가 모두 있으면 그 세 띠 영웅만 받음(2026-12-01 바꿈: 전체 → 해당 영웅)
for (const [a, b, c, f] of SAMHAP) add(`삼합 ${a}·${b}·${c}`, "띠", (team) => ([a, b, c].every((x) => team.some((m) => tti(m.h) === x)) ? team.filter((m) => [a, b, c].includes(tti(m.h))) : []), (us) => us.forEach(f));
add("12지 결속", "띠", (team) => (new Set(team.map((m) => tti(m.h))).size === 12 ? team : []), (us) => us.forEach((u) => { statPct(u, STAT5, 6); resAll(u, 5); }));

// 소속
const fac = (n) => (team) => by(team, (h) => h.fac === n);
add("제국의 성곽", "소속", (t) => atLeast(fac("제국의 성곽")(t), 4), (us) => us.forEach((u) => statPct(u, STAT5, 5)));
add("빛의 대신전", "소속", (t) => (fac("빛의 대신전")(t).length >= 3 ? t : []), (us, t) => {
  for (const m of t) { m.u.res["빛"] += 10; if (m.h.fac === "빛의 대신전") { statPct(m.u, ["mat", "mdf"], 6); hook(m.u, { healMul: 0.2 }); } }
});
add("빛의 방패", "소속", (t) => atLeast(fac("빛의 방패")(t), 4), (us) => us.forEach((u) => hook(u, { takeMul: () => 0.92, dealMul: (uu) => (uu.el.includes("빛") ? 1.1 : 1) })));
add("그랑프리 자매단", "소속", (t) => atLeast(fac("그랑프리 자매단")(t), 3), (us) => us.forEach((u) => { statPct(u, ["def"], 10); hook(u, { guard: { share: 0.1 } }); }));
add("금지의 탑", "소속", (t) => atLeast(fac("금지의 탑")(t), 4), (us) => us.forEach((u) => { u.crit += 12; hook(u, { onKill: (uu, v, c) => c.gaugeAdd(uu, 150) }); }));
add("저주받은 자들", "소속", (t) => { const f = fac("저주받은 자들")(t); return f.length >= 2 ? t : []; }, (us, t) => {
  const f = t.filter((m) => m.h.fac === "저주받은 자들"), all = f.length >= 4;
  for (const m of f) statPct(m.u, ["atk", "mat"], all ? 20 : 10);
  if (all) for (const m of t) m.u.res["어둠"] += 15;
});
add("테르고 상단", "소속", (t) => atLeast(fac("테르고 상단")(t), 4), (us) => us.forEach((u) => { u.eva += 4; u.startShield = 0.12; }));
add("트리아 마을 수비대", "소속", (t) => atLeast(fac("트리아 마을 수비대")(t), 4), (us) => us.forEach((u) => hook(u, {
  dealMul: (uu, tt, c) => (c.ownHalf(uu, uu.y) ? 1.1 : 1), takeMul: (uu, a, c) => (c.ownHalf(uu, uu.y) ? 1 / 1.1 : 1) })));
add("사자 용병단", "소속", (t) => atLeast(fac("사자 용병단")(t), 5), (us) => us.forEach((u) => { statPct(u, ["atk"], 8); hook(u, { onKill: (uu, v, c) => c.buff(uu, "dmgDealt", 15, 1) }); }));
add("일레시아의 뿌리", "소속", (t) => (fac("일레시아의 뿌리")(t).length >= 4 ? t : []), (us, t) => { for (const m of t) { m.u.res["바람"] += 10; if (m.h.fac === "일레시아의 뿌리") m.u.eva += 6; } });
add("망치와 모루", "소속", (t) => atLeast(fac("망치와 모루")(t), 4), (us) => us.forEach((u) => { statPct(u, ["def"], 15); hook(u, { unpushable: true }); }));
add("제국 마법원", "소속", (t) => atLeast(fac("제국 마법원")(t), 4), (us) => us.forEach((u) => { statPct(u, ["mat"], 10); hook(u, { riderMul: 1.3 }); }));
add("산맥 순찰대", "소속", (t) => atLeast(fac("산맥 순찰대")(t), 4), (us) => us.forEach((u) => { u.crit += 5; hook(u, { dealMul: (uu, tt, c) => (c.dist(uu, tt) >= uu.rng && uu.rng > 1 ? 1.1 : 1) }); })); // 사거리 끝에서 피해 +10%
add("주점의 단골들", "소속", (t) => atLeast(fac("주점의 단골들")(t), 4), (us) => us.forEach((u) => { statPct(u, ["hp"], 8); hook(u, { dealMul: (uu, tt, c) => (c.getRound() >= 15 ? 1.15 : 1) }); }));
add("떠돌이", "소속", (t) => atLeast(fac("무소속")(t), 4), (us) => us.forEach((u) => { u.spd += 1; }));

// 병종
const cls = (n) => (team) => by(team, (h) => h.cls === n);
add("방패벽", "병종", (t) => atLeast(cls("방어")(t), 3), (us) => us.forEach((u) => hook(u, { takeMul: () => 0.9 })));
add("검술단", "병종", (t) => atLeast(cls("공격")(t), 4), (us) => us.forEach((u) => { u.crit += 8; }));
add("기마부대", "병종", (t) => atLeast(cls("돌격")(t), 4), (us) => us.forEach((u) => { u.mov += 1; }));
add("마탑", "병종", (t) => atLeast(cls("마법")(t), 3), (us) => us.forEach((u) => statPct(u, ["mat"], 10)));
add("궁수대", "병종", (t) => atLeast(cls("원거리")(t), 4), (us) => us.forEach((u) => { u.crit += 8; }));
add("야전병원", "병종", (t) => (cls("치유")(t).length >= 3 ? t : []), (us) => us.forEach((u) => hook(u, { healRecv: 0.15 })));
// 2026-12-01: 6병종 모두 2명씩(12명 꽉 채움) → 전체 모든 능력치 +6% (12지 결속보다 저항만큼 조금 못하게)
add("전열과 후열", "병종", (t) => (["방어", "공격", "돌격", "마법", "원거리", "치유"].every((c) => t.filter((m) => m.h.cls === c).length >= 2) ? t : []), (us) => us.forEach((u) => statPct(u, STAT5, 5))); // 사용자: +5%

// 종족
const race = (n) => (team) => by(team, (h) => h.race === n);
add("제국의 백성", "종족", (t) => atLeast(race("인간")(t), 8), (us) => us.forEach((u) => statPct(u, ["hp"], 8)));
add("숲의 일족", "종족", (t) => atLeast(race("엘프")(t), 4), (us) => us.forEach((u) => { u.eva += 6; u.spd += 1; }));
add("산의 일족", "종족", (t) => atLeast(race("드워프")(t), 4), (us) => us.forEach((u) => { statPct(u, ["def"], 10); hook(u, { unpushable: true }); }));
add("세 종족 동맹", "종족", (t) => (["인간", "엘프", "드워프"].every((r) => race(r)(t).length >= 4) ? t : []), (us) => us.forEach((u) => resAll(u, 5)));

// 속성 (2026-12-01: 개인 효과와 전체 저항(가호)을 나눔)
//  ○○ 결속: 네 속성 4명 / 빛·어둠 2명 → 그 속성 영웅만 피해 +8% / +10%
//  ○○의 가호: 네 속성 5명 / 빛·어둠 3명 → 명단 전체 그 속성 저항 +5
for (const e of ["화염", "냉기", "바람", "대지", "빛", "어둠"]) {
  const rare = e === "빛" || e === "어둠";
  add(`${e} 결속`, "속성", (t) => atLeast(by(t, (h) => h.el.includes(e)), rare ? 2 : 4), (us) => us.forEach((u) => hook(u, { dealMul: () => (rare ? 1.1 : 1.08) })));
  add(`${e}의 가호`, "속성", (t) => (by(t, (h) => h.el.includes(e)).length >= (rare ? 3 : 5) ? t : []), (us) => us.forEach((u) => { u.res[e] += 5; }));
}
add("여섯 속성", "속성", (t) => (["화염", "냉기", "바람", "대지", "빛", "어둠"].every((e) => t.some((m) => m.h.el.includes(e))) ? t : []), (us) => us.forEach((u) => resAll(u, 4))); // 여섯 속성: +8 → +4

// ---------- 패시브와 결속 훅 합치기 ----------
const MUL = ["dealMul", "takeMul"], EVT = ["onHit", "onKill", "onTurn", "onStart", "afterAttack", "onDealt", "onDeath", "onDodge"];
function combine(base, hooks) {
  const list = [base, ...hooks].filter(Boolean);
  const o = {};
  // 읽을 때 계산하되, 위에서 감싸는 쪽(고유 스킬의 own)이 값을 써 넣으면 그 객체에 자기 값으로 둠
  const _dp = Object.defineProperty;
  const defineProperty = (obj, k, d) => _dp(obj, k, { ...d, configurable: true, set(v) { _dp(this, k, { value: v, writable: true, configurable: true, enumerable: true }); } });
  const get = (k) => list.map((x) => x[k]).filter((v) => v !== undefined && v !== null);
  for (const k of MUL) defineProperty(o, k, { enumerable: true, get: () => { const fs = get(k); return fs.length ? (...a) => fs.reduce((t, f) => t * (f(...a) || 1), 1) : undefined; } });
  for (const k of EVT) defineProperty(o, k, { enumerable: true, get: () => { const fs = get(k); return fs.length ? (...a) => fs.forEach((f) => f(...a)) : undefined; } });
  for (const k of ["healMul", "healRecv", "cdr", "lifesteal"]) defineProperty(o, k, { enumerable: true, get: () => get(k).reduce((t, v) => t + v, 0) || undefined });
  defineProperty(o, "riderMul", { enumerable: true, get: () => get("riderMul").reduce((t, v) => t * v, 1) });
  defineProperty(o, "unpushable", { enumerable: true, get: () => list.some((x) => (typeof x.unpushable === "function" ? x.unpushable() : x.unpushable)) });
  defineProperty(o, "undying", { enumerable: true, get: () => get("undying")[0] });
  defineProperty(o, "undyingSave", { enumerable: true, get: () => get("undyingSave")[0] });
  defineProperty(o, "guard", { enumerable: true, get: () => get("guard").sort((a, b) => b.share - a.share)[0] });
  for (const k of ["counter", "lastStand", "saveAlly", "stat", "name"]) defineProperty(o, k, { enumerable: true, get: () => (base ? base[k] : undefined) });
  return o;
}

function applyBonds(units, heroes, only) {
  const team = units.map((u, i) => ({ u, h: heroes[i] }));
  const on = [];
  for (const b of BONDS) {
    if (only && !only.has(b.name)) continue;
    const tg = b.cond(team);
    if (!tg.length) continue;
    b.eff(tg.map((m) => m.u), team);
    for (const m of tg) (m.u.bondNames = m.u.bondNames || []).push(b.name);
    on.push(b.name);
  }
  for (const u of units) {
    if (u.bondHooks) u.passive = combine(u.passive, u.bondHooks);
    if (u.startShield) u.shield = Math.max(u.shield, u.maxHp * u.startShield);
  }
  return on;
}

module.exports = { combine, BONDS, applyBonds, applyZodiac, bestOrder, zodiacBonus, tti, SIGNS, TTI };

};
__mods['team'] = function (module, exports, require) {
// 팀 만들기: 영웅 → 유닛(성장 적용) + 스킬 붙이기 + 진형 배치 + 행동 방식 프리셋
"use strict";
const fs = require("fs");
const path = require("path");
const { HEROES, STD } = require("./data");
const E = require("./engine2");
const C = require("./skills_common");
const B = require("./bonds");
let U = { ACTIVE: {}, PASSIVE: {} };
if (fs.existsSync(path.join(__dirname, "skills_unique.js"))) U = require("./skills_unique");

const BYID = Object.fromEntries(HEROES.map((h) => [h.id, h]));
function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
// 정식 배정(2026-12-02) = skill_assign.js(make_skill_assign.js). 없거나 빠진 영웅만 id 해시로
let SA = {}; try { SA = require("./skill_assign"); } catch (e) {}
function commonSkills(h) {
  const k = hash(h.id), sa = SA[h.id] || {};
  const fa = sa.active && C.ACTIVE[h.cls].find((x) => x.name === sa.active), fp = sa.passive && C.PASSIVE[h.cls].find((x) => x.name === sa.passive);
  return { active: fa || C.ACTIVE[h.cls][k % 5], passive: fp || C.PASSIVE[h.cls][(k >>> 8) % 4] };
}

function attachSkills(u, h) {
  const cs = commonSkills(h);
  u.active = (h.unique && U.ACTIVE[h.id]) || cs.active;
  const pv = (h.unique && U.PASSIVE[h.id]) || cs.passive;
  u.skillNames = { active: u.active.name + (u.active === cs.active ? "" : "★"), passive: pv.name + (pv === cs.passive ? "" : "★") };
  u.passive = u.skillLv.passive > 0 ? pv : null;
  const st = u.passive && u.passive.stat;
  if (st) {
    if (st.crit) u.crit += st.crit;
    if (st.eva) u.eva += st.eva;
    if (st.mov) u.mov += st.mov;
    if (st.rng) u.rng += st.rng;
    if (st.spd) u.spd += st.spd;
    if (st.mdfPct) u.mdf *= 1 + st.mdfPct / 100;
    if (st.defPct) u.def *= 1 + st.defPct / 100;
    if (st.atkPct) u.atk *= 1 + st.atkPct / 100;
    if (st.matPct) u.mat *= 1 + st.matPct / 100;
    if (st.hpPct) { u.maxHp *= 1 + st.hpPct / 100; u.hp = u.maxHp; }
  }
}

// 진형: 앞 2줄 = 방어(맨 앞)·공격·돌격, 뒤 줄 = 원거리·마법·치유. 같은 줄 안은 섞음
const ROW_PREF = { 방어: 0, 공격: 1, 돌격: 1, 원거리: 3, 마법: 4, 치유: 5 };
function place(units, side, rng) {
  const order = units.slice().sort((a, b) => ROW_PREF[a.cls] - ROW_PREF[b.cls] || rng() - 0.5);
  const taken = new Set();
  for (const u of order) {
    let r = ROW_PREF[u.cls];
    for (let tries = 0; tries < 60; tries++) {
      const rr = Math.min(5, r + Math.floor(tries / 8));
      const x = Math.floor(rng() * 8);
      const y = side === "A" ? 6 + rr : 5 - rr;
      if (!taken.has(x + "," + y)) { taken.add(x + "," + y); u.x = x; u.y = y; break; }
    }
  }
}

// opt.zodiac: true면 ids 순서 = 명단 순서로 별자리 이웃 상성 적용
// opt.bonds: true(모두) | Set(이름만) | 없음(끔). 켜진 결속 이름은 units.bondsOn
function makeTeam(ids, side, opt, rng) {
  const heroes = ids.map((id) => BYID[id]);
  const units = heroes.map((h, i) => { const u = E.buildUnit(h, opt.std || STD, side, { ...opt, ...(opt.grades ? { grade: opt.grades[i] } : {}), ...(opt.lvs ? { lv: opt.lvs[i] } : {}) }); attachSkills(u, h); return u; }); // opt.grades / opt.lvs = 영웅마다 등급 / 레벨
  if (opt.zodiac) B.applyZodiac(units, heroes, opt.zodiac === true ? null : opt.zodiac); // opt.zodiac = true | { slots, n }(띄엄띄엄 명단)
  units.bondsOn = opt.bonds ? B.applyBonds(units, heroes, opt.bonds === true ? null : opt.bonds) : [];
  if (!opt.noPlace) place(units, side, rng);
  return units;
}

// 행동 방식 프리셋 (병종별 { move, target, detail })
const D = (move, target, detail = 0) => ({ move, target, detail });
const PRESETS = {
  기본: { 방어: D("approach", "near", 1), 공격: D("approach", "near"), 돌격: D("approach", "weak", 1), 마법: D("kite", "near"), 원거리: D("kite", "counter"), 치유: D("kite", "near") },
  전원돌진: { 방어: D("approach", "near"), 공격: D("approach", "near"), 돌격: D("approach", "near"), 마법: D("approach", "near"), 원거리: D("approach", "near"), 치유: D("approach", "near", 1) },
  수비: { 방어: D("hold", "near", 1), 공격: D("hold", "near", 1), 돌격: D("hold", "near"), 마법: D("hold", "near"), 원거리: D("hold", "counter"), 치유: D("hold", "near") },
  후열사냥: { 방어: D("approach", "near", 1), 공격: D("approach", "near"), 돌격: D("approach", "weak", 1), 마법: D("kite", "near", 0), 원거리: D("kite", "weak", 0), 치유: D("kite", "near") }, // 앞줄은 앞을, 돌격·원거리만 후열
  상성우선: { 방어: D("approach", "counter", 1), 공격: D("approach", "counter"), 돌격: D("approach", "counter", 1), 마법: D("kite", "counter"), 원거리: D("kite", "counter"), 치유: D("kite", "counter") },
};

module.exports = { B, HEROES, BYID, makeTeam, PRESETS, commonSkills, attachSkills, place, U, STD };

};
__mods['monsters'] = function (module, exports, require) {
// 몬스터 62종 + 사냥터 100전장(보통·어려움) — ../../../문서/몬스터.md, ../../../문서/사냥터_초안.md
// 능력치 = 영웅과 같은 기준표(성급×병종) × (1 + 보정%) × 레벨 성장 × 전장 배수(scale, monster_tune.js 가 맞춤)
// 몬스터는 등급·별자리·결속 없음. 스킬: 보통 몬스터 = 공용 스킬(이름만 몬스터식) 액티브 2레벨 + 패시브 1개, 우두머리 = 전용 스킬.
"use strict";
const { STD } = require("./data");
const E = require("./engine2");
const C = require("./skills_common");

// 공용 스킬 이름 → 정의 (병종 상관없이 찾기)
const FIND_A = {}, FIND_P = {};
for (const k in C.ACTIVE) for (const s of C.ACTIVE[k]) FIND_A[s.name] = s;
for (const k in C.PASSIVE) for (const s of C.PASSIVE[k]) FIND_P[s.name] = s;

// ---------- 우두머리 전용 스킬 ----------
const live = (arr) => arr.filter((x) => !x.dead);
const BOSS = {
  ashmane: {
    active: { name: "무리의 울부짖음", n: 4, run(u, t, c) { if (!c.inRange(u, t)) return false; c.hitS(u, t, 1.3); for (const f of live(c.friends(u))) if (f !== u) c.gaugeAdd(f, 150); } },
    passive: { name: "무리의 우두머리", dealMul: (u, t, c) => 1 + 0.05 * Math.min(4, live(c.friends(u)).filter((f) => f !== u && c.dist(f, t) === 1).length) },
  },
  bran: {
    active: { name: "도끼 내려찍기", n: 4, run(u, t, c) { const f = c.foesAt(u, c.front(u, 1, 1)); if (!f.length) return false; for (const e of f) { c.hitS(u, e, 1.1); c.buff(e, "def", -15, 2); } } },
    passive: { name: "약탈자", onKill: (u, v, c) => { c.gaugeAdd(u, 200); c.heal(u, u, u.maxHp * 0.1); } },
  },
  rotspirit: {
    active: { name: "썩은 바람", n: 4, run(u, t, c) { if (!c.inRange(u, t)) return false; for (const e of c.foesAt(u, c.cross(t))) { c.hitS(u, e, 0.8); c.buff(e, "dmgTaken", 15, 2); } } },
    passive: { name: "숲의 원한", takeMul: (u, a) => (a.cls === "원거리" ? 0.8 : 1) },
  },
  magmagolem: {
    active: { name: "용암 분출", n: 4, run(u, t, c) { const f = c.foesAt(u, c.around4(u)); c.taunt(u, 2, 2); if (!f.length) return true; for (const e of f) c.hitS(u, e, 0.9); } },
    passive: { name: "녹은 바위 몸", takeMul: () => 0.85, unpushable: true },
  },
  gartuk: {
    active: { name: "전쟁 함성", n: 4, run(u, t, c) { if (!c.inRange(u, t)) return false; c.hitS(u, t, 1.2); for (const f of live(c.friends(u))) c.buff(f, "dmgDealt", 15, 2); } },
    passive: { name: "피의 분노", dealMul: (u) => (u.hp < u.maxHp * 0.5 ? 1.25 : 1), lifesteal: 0.1 },
  },
  nightpriestess: {
    active: { name: "그림자 기도", n: 4, run(u, t, c) { if (!c.inRange(u, t)) return false; c.hitS(u, t, 1.0); for (const f of live(c.friends(u))) c.heal(u, f, c.healPower(u, 0.45)); } },
    passive: { name: "밤의 장막", onStart: (u, c) => { for (const f of live(c.friends(u))) f.eva += 5; } },
  },
  frostking: {
    active: { name: "빙하 내려치기", n: 5, run(u, t, c) { const f = c.foesAt(u, c.front(u, 2, 1)); if (!f.length) return false; for (const e of f) { c.hitS(u, e, 1.0); c.gaugeAdd(e, -200); } } },
    passive: { name: "거인의 몸", stat: { hpPct: 20 }, unpushable: true },
  },
  commander: {
    active: { name: "망자의 호령", n: 5, run(u, t, c) { if (!c.inRange(u, t)) return false; c.hitS(u, t, 1.4); for (const f of live(c.friends(u))) if (f !== u) c.gaugeAdd(f, 100); } },
    passive: { name: "죽지 않는 자", lastStand: true, takeMul: () => 0.9 },
  },
  archangel: {
    active: { name: "심판의 빛", n: 5, run(u, t, c) { if (!c.inRange(u, t)) return false; for (const e of c.foesAt(u, c.line(u, t, 12))) c.hitS(u, e, 1.0); for (const e of c.foesAt(u, c.around4(t))) c.hitS(u, e, 0.6); } },
    passive: { name: "빛의 가호", onStart: (u, c) => { for (const f of live(c.friends(u))) for (const e in f.res) f.res[e] += 10; } },
  },
  reddragon: {
    active: { name: "화염 숨결", n: 4, run(u, t, c) { const f = c.foesAt(u, c.front(u, 3, 1)); if (!f.length) return false; for (const e of f) c.hitS(u, e, 1.0); } },
    passive: { name: "용의 비늘", takeMul: () => 0.8, stat: { hpPct: 30 }, unpushable: true },
  },
};

// ---------- 몬스터 목록 ----------
// [id, 이름, 장, 병종, 성급, 속성, 보정, [액티브 이름, 공용 스킬], [패시브 이름, 공용 스킬], 생김새(그림 프롬프트)]
// 보정: hp·atk·def·mat·mdf = %, spd·mov·rng·crit·eva = 더하기
const L = [
  // 1장 트리아 마을 둘레 들판 (바람·대지)
  ["wolf", "회색 늑대", 1, "돌격", 3, ["대지"], { hp: -10, def: -10, spd: 2, eva: 4 }, ["물어뜯기", "측면 습격"], ["무리 사냥", "사냥꾼"], "grey wolf, snarling, sharp fangs, thick fur, grassland"],
  ["goblin", "고블린 졸개", 1, "공격", 3, ["대지"], { hp: -15, def: -10, spd: 1, crit: 5 }, ["마구 찌르기", "연속 베기"], ["비겁한 칼", "약점 노리기"], "goblin, green skin, pointy ears, rusty dagger, ragged leather"],
  ["gob_shield", "고블린 방패잡이", 1, "방어", 3, ["대지"], { hp: -5, def: 10, mdf: -15 }, ["판자 방패 밀치기", "방패 돌진"], ["판자 방패", "방패 벽"], "goblin, green skin, holding big wooden plank shield, crude helmet"],
  ["gob_sling", "고블린 투석꾼", 1, "원거리", 3, ["대지"], { atk: -5, rng: -1, crit: 4 }, ["돌팔매 두 번", "연발"], ["잘 맞히는 눈", "매의 눈"], "goblin, green skin, holding sling, pouch of stones, grinning"],
  ["gob_shaman", "고블린 주술사", 1, "치유", 3, ["대지"], { hp: -10, mdf: -10 }, ["뼈 지팡이 주술", "생명 흡수"], ["더러운 약초", "상시 회복"], "goblin shaman, green skin, bone staff, animal skull mask, crow feathers, bead necklaces"],
  ["ashmane", "잿빛 갈기", 1, "돌격", 5, ["대지"], { hp: 15, atk: 10, spd: 1, eva: 3 }, ["무리의 울부짖음", null], ["무리의 우두머리", null], "giant alpha wolf, ash grey mane, scarred face, glowing eyes, howling, grassland hill"],
  // 2장 산맥 기슭 (대지·화염)
  ["bandit", "산적 칼잡이", 2, "공격", 3, ["냉기"], { def: -5, crit: 4 }, ["무자비한 베기", "강타"], ["피 맛", "피의 갈증"], "human bandit, hooded, scarf mask, curved sword, leather armor, mountain path"],
  ["bandit_archer", "산적 궁수", 2, "원거리", 3, ["냉기"], { hp: -5, atk: 5 }, ["기습 화살", "화살비"], ["매복", "거리 유지"], "human bandit archer, hooded, bow with fire arrow, quiver, mountain cliff"],
  ["bandit_shield", "산적 방패병", 2, "방어", 3, ["냉기"], { def: 5, spd: -1 }, ["가로막기", "도발 강타"], ["버티기", "굳건함"], "human bandit, iron round shield, spiked club, fur cloak, scarred face"],
  ["boar", "산멧돼지", 2, "돌격", 3, ["냉기"], { hp: 15, def: 5, eva: -4, mov: -1 }, ["엄니 들이받기", "돌파"], ["저돌", "돌진"], "huge wild boar, big tusks, bristly dark fur, angry, mountain forest"],
  ["gob_fire", "고블린 화전꾼", 2, "마법", 3, ["화염"], { hp: -10, mat: 5 }, ["불단지 던지기", "폭발"], ["불붙이기", "속성 심화"], "goblin, green skin, holding clay fire pot, burning torch, soot covered"],
  ["bran", "붉은 도끼 브란", 2, "공격", 5, ["냉기"], { hp: 15, atk: 10, def: 5, crit: 3 }, ["도끼 내려찍기", null], ["약탈자", null], "burly human bandit chief, red beard, huge red battle axe, fur mantle, scars, mountain camp"],
  // 3장 엘프 숲 가장자리 (바람 · 어둠 조금)
  ["bear", "숲 곰", 3, "방어", 3, ["바람"], { hp: 20, def: -5, atk: 10, mdf: -10 }, ["앞발 후리기", "대지 휘두르기"], ["두꺼운 가죽", "굳건함"], "huge brown bear, standing, roaring, claws, forest"],
  ["thornvine", "가시 덩굴", 3, "원거리", 3, ["바람"], { hp: 10, def: 10, spd: -2, eva: -5 }, ["가시 쏘기", "꿰뚫는 화살"], ["뿌리 내림", "약점 사격"], "monster plant, thorny vines, carnivorous flower mouth, forest floor"],
  ["spider", "숲 거미", 3, "돌격", 3, ["바람"], { hp: -5, spd: 1, eva: 3, crit: 3 }, ["독니", "측면 습격"], ["거미줄 몸놀림", "날쌘 몸"], "giant forest spider, hairy legs, many eyes, dark web, forest"],
  ["windsprite", "바람 정령", 3, "마법", 3, ["바람"], { hp: -10, spd: 2, eva: 5, mdf: 5 }, ["회오리", "속성 사슬"], ["바람결", "마력 흐름"], "wind elemental spirit, translucent swirling air body, glowing eyes, leaves swirling"],
  ["fallen_fairy", "타락한 요정", 3, "치유", 3, ["바람"], { hp: -15, spd: 1, eva: 5 }, ["검은 꽃가루", "신성한 표식"], ["시든 축복", "축복"], "corrupted fairy, dark tattered wings, pale grey skin, dark pollen, forest"],
  ["rotspirit", "타락한 숲 정령", 3, "마법", 5, ["바람"], { hp: 20, mat: 10, mdf: 10 }, ["썩은 바람", null], ["숲의 원한", null], "corrupted dryad forest spirit, body of rotten wood and moss, dark purple glow, twisted branches, dark forest"],
  // 4장 버려진 드워프 광산 (대지·화염, 어둠 조금)
  ["rockgolem", "바위 골렘", 4, "방어", 3, ["화염"], { hp: 15, def: 15, spd: -2, mdf: -15 }, ["바위 주먹", "철벽 가르기"], ["바위 몸", "방패 벽"], "stone golem, rock body, glowing runes, mine tunnel"],
  ["salamander", "용암 도롱뇽", 4, "돌격", 3, ["화염"], { hp: 5, atk: 5, def: -5 }, ["불 꼬리 휘두르기", "짓밟기"], ["뜨거운 피", "돌진"], "lava salamander, glowing molten skin, fiery tail, cave of magma"],
  ["deadminer", "언데드 광부", 4, "공격", 3, ["화염"], { hp: 5, spd: -1, mdf: 5 }, ["곡괭이 찍기", "꿰뚫기"], ["끝없는 일", "추격"], "undead dwarf miner, skeleton with beard, rusty pickaxe, mining helmet with lantern, dark mine"],
  ["cavebat", "큰 동굴 박쥐", 4, "원거리", 3, ["화염"], { hp: -15, spd: 2, eva: 6, rng: -1 }, ["초음파", "견제 사격"], ["어둠 속 날개", "바람 화살"], "giant cave bat, big ears, red eyes, leathery wings, dark cave"],
  ["kobold", "코볼트 화약병", 4, "마법", 3, ["화염"], { hp: -10, mat: 10, mdf: -5 }, ["화약 폭발", "폭발"], ["화약 냄새", "속성 심화"], "kobold, small reptilian, holding bomb with lit fuse, goggles, mine cart"],
  ["magmagolem", "잠든 용암 골렘", 4, "방어", 5, ["화염"], { hp: 25, def: 15, mdf: 5, spd: -1 }, ["용암 분출", null], ["녹은 바위 몸", null], "massive magma golem, cracked black rock body, molten lava glowing inside, ancient dwarven forge"],
  // 5장 산맥 고개 (화염·대지)
  ["orc", "오크 전사", 5, "공격", 3, ["대지"], { hp: 10, atk: 10, def: -5, mdf: -10 }, ["큰칼 휘두르기", "회전 베기"], ["전투 광기", "광폭"], "orc warrior, grey green skin, tusks, big cleaver sword, spiked armor, mountain pass"],
  ["orc_shield", "오크 방패병", 5, "방어", 3, ["대지"], { hp: 10, def: 10, mdf: -10 }, ["방패 박치기", "방패 돌진"], ["철판 방패", "수호"], "orc, tusks, huge iron tower shield, heavy armor, mountain pass"],
  ["orc_rider", "오크 전투 늑대", 5, "돌격", 3, ["화염"], { atk: 5, spd: 1, mov: 1 }, ["늑대 돌격", "돌파"], ["질주", "기동"], "orc war wolf, huge black wolf with red war paint, spear behind, mountain pass"],
  ["orc_javelin", "오크 투창병", 5, "원거리", 3, ["대지"], { atk: 10, rng: -1, hp: 5 }, ["창 던지기", "저격"], ["힘센 팔", "약점 사격"], "orc, tusks, bundle of javelins on back, throwing javelin, fur armor"],
  ["orc_shaman", "오크 주술사", 5, "치유", 3, ["화염"], { hp: 5, mat: 5 }, ["불의 피", "정화의 파동"], ["전쟁의 북", "축복"], "orc shaman, tusks, skull staff with fire, bone necklace, war drum"],
  ["gartuk", "오크 족장 가르툭", 5, "공격", 5, ["화염", "대지"], { hp: 20, atk: 15, def: 5, mdf: -5 }, ["전쟁 함성", null], ["피의 분노", null], "massive orc warlord, scarred grey skin, huge tusks, enormous two-handed axe, skull trophies, war banner"],
  // 6장 깊은 숲 (어둠·바람)
  ["darkelf", "어둠 엘프 검사", 6, "공격", 3, ["냉기"], { hp: -5, spd: 1, crit: 6, eva: 3 }, ["그림자 베기", "처형"], ["암살자의 눈", "약점 노리기"], "dark elf swordsman, dark grey skin, white hair, twin curved blades, black leather armor, dark forest"],
  ["darkelf_archer", "어둠 엘프 궁수", 6, "원거리", 3, ["바람"], { spd: 1, crit: 4 }, ["독화살", "꿰뚫는 화살"], ["숲의 사수", "바람 화살"], "dark elf archer, dark grey skin, white hair, black longbow, hooded cloak, dark forest"],
  ["darkelf_witch", "어둠 엘프 마녀", 6, "마법", 3, ["냉기"], { mat: 10, hp: -5 }, ["그림자 화살", "관통 광선"], ["어둠의 지식", "원소 숙련"], "dark elf witch, dark grey skin, white hair, purple shadow magic, thorny crown, dark forest"],
  ["treant", "고목 수호자", 6, "방어", 3, ["바람"], { hp: 25, def: 5, spd: -2, mov: 0 }, ["뿌리 휘감기", "대지 휘두르기"], ["나이테", "불굴"], "ancient treant, tree giant, bark skin, moss beard, glowing green eyes, deep forest"],
  ["shadowcat", "그림자 표범", 6, "돌격", 3, ["바람"], { spd: 2, eva: 5, def: -10 }, ["그림자 덮치기", "측면 습격"], ["소리 없는 발", "사냥꾼"], "black shadow panther, smoky dark aura, glowing violet eyes, night forest"],
  ["nightpriestess", "밤의 여사제", 6, "치유", 5, ["바람","냉기"], { hp: 10, mat: 10, mdf: 10 }, ["그림자 기도", null], ["밤의 장막", null], "dark elf high priestess, dark grey skin, long white hair, black and silver robes, crescent moon staff, dark temple in forest"],
  // 7장 눈 덮인 산맥 깊은 곳 (냉기·대지)
  ["snowwolf", "설원 늑대", 7, "돌격", 3, ["냉기"], { spd: 2, eva: 3, hp: -5 }, ["얼어붙은 이빨", "측면 습격"], ["눈보라 사냥", "사냥꾼"], "white snow wolf, frost breath, icy fur, snowy mountain"],
  ["frosttroll", "서리 트롤", 7, "방어", 3, ["냉기"], { hp: 25, def: 5, mdf: -10, spd: -1 }, ["몽둥이 후리기", "도발 강타"], ["재생하는 살", "불굴"], "frost troll, blue grey skin, huge club, icicles in hair, snow cave"],
  ["yeti", "설인", 7, "공격", 3, ["냉기"], { hp: 15, atk: 10, def: -5 }, ["눈사태 주먹", "강타"], ["산의 분노", "광폭"], "yeti, white shaggy fur, huge arms, roaring, blizzard"],
  ["icesprite", "오로라 정령", 7, "마법", 3, ["빛"], { hp: -10, mdf: 10, mat: 5 }, ["오로라 창", "속성 구"], ["서늘한 마력", "마력 방벽"], "ice elemental spirit, crystal ice body, glowing blue core, snowflakes"],
  ["giant_thrower", "서리 거인 투석꾼", 7, "원거리", 3, ["대지"], { hp: 20, atk: 10, spd: -2, eva: -3 }, ["바위 던지기", "화살비"], ["거인의 팔", "약점 사격"], "frost giant, blue skin, holding boulder overhead, fur clothes, snowy cliffs"],
  ["frostking", "서리 거인 왕", 7, "공격", 5, ["냉기", "대지"], { hp: 25, atk: 15, spd: -1 }, ["빙하 내려치기", null], ["거인의 몸", null], "frost giant king, pale blue skin, ice crown, long white beard, giant ice hammer, glacier throne"],
  // 8장 옛 제국 요새 폐허 (어둠 · 냉기 조금)
  ["skeleton", "해골 병사", 8, "방어", 3, ["어둠"], { hp: -10, def: 10, mdf: 5 }, ["녹슨 방패 치기", "반격 자세"], ["부서져도 선다", "불굴"], "skeleton soldier, rusty imperial armor, cracked shield, glowing eye sockets, ruined fortress"],
  ["deathknight", "언데드 기사", 8, "돌격", 3, ["어둠"], { hp: 10, def: 10, spd: -1 }, ["망령 기마 돌격", "창 관통"], ["멈추지 않는 말", "돌진"], "undead knight on skeletal horse, black armor, lance, ghostly blue fire, ruined fortress"],
  ["wraith", "망령", 8, "마법", 3, ["냉기"], { hp: -10, eva: 6, mdf: 10 }, ["서리 비명", "속성 사슬"], ["형체 없음", "마력 방벽"], "wraith, ghost in tattered robe, translucent body, cold blue glow, chains"],
  ["skeleton_archer", "해골 궁수", 8, "원거리", 3, ["냉기"], { hp: -10, crit: 5 }, ["뼈 화살", "연발"], ["빈 눈구멍의 조준", "매의 눈"], "skeleton archer, old longbow, tattered imperial cloak, glowing eyes, fortress battlement"],
  ["cursedpriest", "저주받은 사제", 8, "치유", 3, ["화염"], { mat: 5, mdf: 5 }, ["검은 성수", "수호의 일격"], ["거꾸로 된 기도", "은총"], "cursed undead priest, rotting face, black robes, corrupted holy symbol, purple flames"],
  ["commander", "요새 사령관 망령", 8, "공격", 5, ["어둠", "냉기"], { hp: 20, atk: 15, def: 10 }, ["망자의 호령", null], ["죽지 않는 자", null], "undead imperial commander, ornate black plate armor, tattered red cape, greatsword, ghostly frost aura, fortress throne room"],
  // 9장 산맥 꼭대기 하늘 신전 (빛·바람)
  ["statue", "신전 수호 석상", 9, "방어", 3, ["대지"], { hp: 15, def: 15, spd: -2, mdf: 5 }, ["석상의 망치", "철벽 가르기"], ["돌의 맹세", "수호"], "living temple guardian statue, white marble, winged helmet, stone hammer, golden runes, sky temple"],
  ["templeknight", "하늘 수호기사", 9, "공격", 3, ["빛"], { def: 5, mdf: 10 }, ["빛의 칼날", "꿰뚫기"], ["신념", "추격"], "spectral holy knight, silver armor glowing with light, winged helm, longsword, clouds"],
  ["wyvern", "와이번", 9, "돌격", 3, ["바람"], { hp: 10, atk: 5, mov: 1 }, ["급강하", "돌파"], ["하늘의 사냥꾼", "사냥꾼"], "wyvern, green scales, leathery wings spread, poison tail, mountain peak"],
  ["harpy", "하피", 9, "원거리", 3, ["바람"], { hp: -10, spd: 2, eva: 5 }, ["깃털 칼날", "견제 사격"], ["바람 타기", "거리 유지"], "harpy, woman with feathered wings and talons, wild hair, screeching, cliffs and clouds"],
  ["stormsprite", "폭풍 정령", 9, "마법", 3, ["바람"], { mat: 10, hp: -5, spd: 1 }, ["번개 사슬", "속성 사슬"], ["폭풍의 눈", "마력 흐름"], "storm elemental, swirling thundercloud body, lightning arms, glowing core, mountain peak"],
  ["skypriest", "하늘 신전 사제", 9, "치유", 3, ["빛"], { mdf: 10 }, ["빛의 매질", "빛의 일격"], ["하늘의 손길", "상시 회복"], "ghostly sky temple priest, white and gold robes, halo, holy light staff, floating temple"],
  ["archangel", "하늘의 대천사상", 9, "마법", 5, ["빛", "바람"], { hp: 20, mat: 15, mdf: 15 }, ["심판의 빛", null], ["빛의 가호", null], "colossal living archangel statue, white marble, six golden wings, glowing eyes, holy light, sky temple altar"],
  // 10장 용의 둥지 앞 (화염 + 여러 속성)
  ["dragonkin", "용인 전사", 10, "공격", 3, ["빛"], { hp: 10, atk: 10, def: 5 }, ["용의 발톱", "회전 베기"], ["용의 피", "피의 갈증"], "dragonkin warrior, red scales, dragon head, horns, curved greatsword, volcanic lair"],
  ["dragonkin_guard", "용인 방패병", 10, "방어", 3, ["대지"], { hp: 15, def: 10 }, ["비늘 방패 치기", "도발 강타"], ["단단한 비늘", "굳건함"], "dragonkin guard, brown scales, dragon head, large scaled shield, spear, volcanic lair"],
  ["reddrake", "붉은 새끼 용", 10, "돌격", 3, ["화염"], { hp: 10, atk: 10, spd: 1 }, ["불꽃 박치기", "짓밟기"], ["어린 용의 기세", "돌진"], "young red dragon, small, red scales, wings, breathing sparks, volcanic rocks"],
  ["bluedrake", "푸른 새끼 용", 10, "마법", 3, ["냉기"], { hp: 10, mat: 10, mdf: 5 }, ["얼음 숨결", "관통 광선"], ["차가운 비늘", "마력 방벽"], "young blue dragon, small, blue scales, frost breath, ice crystals, cave"],
  ["greendrake", "녹색 새끼 용", 10, "원거리", 3, ["바람"], { hp: 5, atk: 5, spd: 1 }, ["독 숨결", "화살비"], ["바람 날개", "바람 화살"], "young green dragon, small, green scales, poison mist breath, wings, rocky ledge"],
  ["cultist", "용 숭배자", 10, "치유", 3, ["어둠"], { mat: 10, hp: -5 }, ["용의 축복", "정화의 파동"], ["광신", "축복"], "human dragon cultist, red and black robes, dragon skull mask, ritual dagger, candles, volcanic temple"],
  ["reddragon", "붉은 용", 10, "마법", 5, ["화염", "대지"], { hp: 30, mat: 15, def: 10, mdf: 10 }, ["화염 숨결", null], ["용의 비늘", null], "huge red dragon, crimson scales, great wings, horns, breathing fire, treasure hoard, volcanic lair"],
];

const MONSTERS = L.map(([id, name, ch, cls, star, el, adj, a, p, look]) => ({ id, name, ch, cls, star, el, adj, active: a, passive: p, boss: star === 5, look }));
const BYID = Object.fromEntries(MONSTERS.map((m) => [m.id, m]));

// ---------- 몬스터 유닛 만들기 ----------
function applyStat(u, st) {
  if (!st) return;
  for (const k of ["crit", "eva", "mov", "rng", "spd"]) if (st[k]) u[k] += st[k];
  for (const [k, s] of [["mdf", "mdfPct"], ["def", "defPct"], ["atk", "atkPct"], ["mat", "matPct"]]) if (st[s]) u[k] *= 1 + st[s] / 100;
  if (st.hpPct) { u.maxHp *= 1 + st.hpPct / 100; u.hp = u.maxHp; }
}
function makeMonster(m, lv, scale, side) {
  const u = E.buildUnit({ id: m.id, name: m.name, cls: m.cls, star: m.star, el: m.el, adj: m.adj, unique: false }, STD, side, { lv, grade: 0 });
  u.skillLv = m.boss ? { active: 3, passive: 2 } : { active: 2, passive: 1 };
  u.skMul = m.boss ? 1 : 0.92;
  if (m.boss) { u.active = BOSS[m.id].active; u.passive = BOSS[m.id].passive; }
  else { u.active = { ...FIND_A[m.active[1]], name: m.active[0] }; u.passive = { ...FIND_P[m.passive[1]], name: m.passive[0] }; }
  applyStat(u, u.passive.stat);
  for (const k of ["atk", "def", "mat", "mdf"]) u[k] *= scale;
  u.maxHp *= scale; u.hp = u.maxHp;
  u.skillNames = { active: u.active.name, passive: u.passive.name };
  u.mon = m.id;
  return u;
}

// ---------- 사냥터: 장 10개 × 전장 10개 ----------
// lv = 적 레벨 범위, foes = 적 수 범위, party = 이 무렵 출정 인원(기준 플레이어)
const CHAPTERS = [
  { ch: 1, name: "트리아 마을 둘레 들판", el: "대지", lv: [1, 4], foes: [5, 6], party: [5, 6] },
  { ch: 2, name: "산맥 기슭", el: "냉기", lv: [4, 7], foes: [7, 8], party: [7, 8] },
  { ch: 3, name: "엘프 숲 가장자리", el: "바람", lv: [7, 10], foes: [9, 10], party: [9, 10] },
  { ch: 4, name: "버려진 드워프 광산", el: "화염", lv: [10, 13], foes: [11, 12], party: [11, 12] },
  { ch: 5, name: "산맥 고개", el: "대지·화염", lv: [13, 17], foes: [12, 12], party: [12, 12] },
  { ch: 6, name: "깊은 숲", el: "바람·냉기", lv: [17, 21], foes: [12, 12], party: [12, 12] },
  { ch: 7, name: "눈 덮인 산맥 깊은 곳", el: "냉기·대지·빛", lv: [21, 25], foes: [12, 12], party: [12, 12] },
  { ch: 8, name: "옛 제국 요새 폐허", el: "냉기·화염·어둠", lv: [26, 30], foes: [12, 12], party: [12, 12] },
  { ch: 9, name: "산맥 꼭대기 하늘 신전", el: "바람·대지·빛", lv: [30, 33], foes: [12, 12], party: [12, 12] },
  { ch: 10, name: "용의 둥지 앞", el: "모든 속성", lv: [33, 36], foes: [12, 12], party: [12, 12] },
];
// 전열부터 채우는 순서
const ORDER = { 방어: 0, 공격: 1, 돌격: 2, 원거리: 3, 마법: 4, 치유: 5 };
const lerp = (r, s) => Math.round(r[0] + (r[1] - r[0]) * (s - 1) / 9);
function buildStages() {
  const out = [];
  for (const C0 of CHAPTERS) {
    const mons = MONSTERS.filter((m) => m.ch === C0.ch);
    const normals = mons.filter((m) => !m.boss).sort((a, b) => ORDER[a.cls] - ORDER[b.cls]);
    const boss = mons.find((m) => m.boss);
    // 앞 장 몬스터도 조금 섞음(4장부터 1종)
    const prev = C0.ch >= 4 ? MONSTERS.filter((m) => m.ch === C0.ch - 1 && !m.boss).slice(0, 1) : [];
    for (let s = 1; s <= 10; s++) {
      const lv = lerp(C0.lv, s), party = lerp(C0.party, s);
      let n = lerp(C0.foes, s);
      const isBoss = s === 10;
      if (isBoss) n = Math.min(12, n + 1);
      const k = Math.min(normals.length, 2 + Math.floor((s - 1) / 2)); // 전장이 갈수록 종류가 늘어남
      const pool = normals.slice(0, k).concat(s >= 5 ? prev : []);
      const list = [];
      if (isBoss) list.push(boss.id);
      for (let i = 0; list.length < n; i++) list.push(pool[(i + s) % pool.length].id);
      list.sort((a, b) => ORDER[BYID[a].cls] - ORDER[BYID[b].cls]);
      out.push({ ch: C0.ch, st: s, boss: isBoss, lv, party, foes: list });
    }
  }
  return out;
}
const STAGES = buildStages();
// 어려움 = 같은 전장, 적 레벨 +5, 적 +2명(최대 12), 배수 일반 ×1.3/1.1 · 우두머리 ×1.6/1.3
function hardOf(st) {
  const extra = [];
  const normals = st.foes.filter((id) => !BYID[id].boss);
  for (let i = 0; st.foes.length + extra.length < Math.min(12, st.foes.length + 2); i++) extra.push(normals[i % normals.length]);
  const foes = st.foes.concat(extra).sort((a, b) => ORDER[BYID[a].cls] - ORDER[BYID[b].cls]);
  return { ...st, hard: true, lv: st.lv + 5, foes };
}

// 튜토리얼 전장(2026-12-02): 수비대 3명(에릭·토마스·로테, 1레벨)이 시드와 상관없이 반드시 이김 — 20,000판 100%, 가장 다친 아군 체력 48%
const TUTORIAL = { lv: 1, foes: ["goblin"], scale: 1 }; // ✅ 2026-12-03 졸개 1마리, 수비대 4명이 2만 판 전승(컨디션 −10%도)
module.exports = { TUTORIAL, MONSTERS, BYID, BOSS, CHAPTERS, STAGES, hardOf, makeMonster, FIND_A, FIND_P };

};
__mods['items'] = function (module, exports, require) {
// 장비 (../../../문서/장비_초안.md) — 시뮬레이션용
// 장비 = { slot: "weapon"|"armor"|"acc", tier 1~5, q: 0 대장간 · 1 좋음(보통 장) · 2 아주 좋음(어려움 장), line: "phys"|"mag", both(방어구 방어·마방 둘 다), el(무작위 속성), id(고유 효과) }
"use strict";
const { combine } = require("./bonds");
const ELS = ["화염", "냉기", "바람", "대지", "빛", "어둠"];
const QMUL = [1, 1.1, 1.2];
const v = (q, a, b) => (q >= 2 ? b : a); // 보통 / 어려움 값

// 고유 효과: (q) => { stat?(u), hooks }
const UNIQUE = {
  // ---- 무기 ----
  fang: (q) => ({ // 1장 잿빛 송곳니: 같은 대상 연달아 +3/6%씩 최대 3번, 다른 적·대상 쓰러짐 → 처음부터, 못 치고 이동만 하면 유지
    hooks: {
      dealMul: (a, t) => (a.flags.fangT === t ? 1 + v(q, 3, 6) / 100 * (a.flags.fangN || 0) : 1),
      onDealt: (a, t) => { if (a.flags.fangT === t) a.flags.fangN = Math.min(3, (a.flags.fangN || 0) + 1); else { a.flags.fangT = t; a.flags.fangN = 1; } if (t.dead) { a.flags.fangT = null; a.flags.fangN = 0; } },
    },
  }),
  thorn: (q) => ({ // 3장 가시나무: 액티브가 맞으면 대상 받는 피해 +5/10% 1행동(안 겹침)
    hooks: { onDealt: (a, t, d, ctx, o) => { if (!o.active || t.dead) return; const m = t.marks.find((x) => x.tag === "thorn"); const p = v(q, 5, 10); if (m) { m.pct = Math.max(m.pct, p); m.turns = 1; } else t.marks.push({ pct: p, turns: 1, tag: "thorn" }); } },
  }),
  gartuk: (q) => ({ hooks: { dealMul: (a) => (a.hp < a.maxHp * 0.5 ? 1 + v(q, 8, 15) / 100 : 1) } }), // 5장
  hammer: (q) => ({ hooks: { onDealt: (a, t, d, ctx, o) => { if (o.active && !t.dead) ctx.gaugeAdd(t, -v(q, 50, 100)); } } }), // 7장: 하나만 주움
  judge: (q) => ({ hooks: { onDealt: (a, t, d, ctx, o) => { if (!o.active) return; const lo = ctx.lowestAlly(a); if (lo) ctx.heal(a, lo, d * v(q, 5, 10) / 100); } } }), // 9장
  // ---- 방어구 ----
  cloak: (q) => ({ hooks: { takeMul: (t) => { if (t.flags.cloakAt === t.acts) return 1; t.flags.cloakAt = t.acts; return 1 - v(q, 15, 25) / 100; } } }), // 2장: 내 행동 사이마다 처음 받는 피해
  miner: (q) => ({ hooks: { takeMul: (t) => (t.hp < t.maxHp * 0.5 ? 1 - v(q, 8, 15) / 100 : 1) } }), // 4장
  night: (q) => ({ hooks: { takeMul: (t, a) => (a && (a.cls === "원거리" || a.cls === "마법") ? 1 - v(q, 6, 12) / 100 : 1) } }), // 6장
  blackiron: (q) => ({ hooks: { undying: 3, dealMul: (a) => (q >= 2 && a.flags.undyingLeft > 0 ? 1.2 : 1) } }), // 8장: 3행동 버티기. 12명 도배 시 승률 +70%p → 하나만 주울 수 있음(보통 1 · 어려움 1)
  dragonscale: (q) => ({ stat: (u) => { for (const e of ELS) u.res[e] += v(q, 5, 10); }, hooks: { takeMul: () => 1 - v(q, 3, 6) / 100 } }), // 10장
  // ---- 악세사리 (특수 능력치 + 고유 효과) ----
  pack: (q) => ({ stat: (u) => { u.crit += v(q, 2, 4); u.packBase = u.crit; }, hooks: { onTurn: (u, ctx) => { const n = Math.min(2, ctx.friends(u).filter((f) => f !== u && ctx.dist(f, u) === 1).length); u.crit = u.packBase + n * v(q, 1, 2); } } }),
  raider: (q) => ({ stat: (u) => { u.eva += v(q, 2, 4); }, hooks: { onKill: (a, t, ctx) => { if ((a.flags.raidN || 0) < 2) { a.flags.raidN = (a.flags.raidN || 0) + 1; ctx.gaugeAdd(a, v(q, 50, 100)); } } } }),
  feather: (q) => ({ stat: (u) => { u.spd += v(q, 1, 2); }, hooks: { onStart: (u, ctx) => ctx.gaugeAdd(u, v(q, 50, 100)) } }),
  lavaheart: (q) => ({ stat: (u) => { u.maxHp *= 1 + v(q, 4, 8) / 100; u.hp = u.maxHp; }, hooks: { onDeath: (u, a, ctx) => { for (const f of ctx.foesAt(u, ctx.around4(u))) ctx.damage(u, f, u.maxHp * v(q, 10, 20) / 100 * (1 - Math.min(75, f.res["화염"]) / 100)); } } }),
  drum: (q) => ({ stat: (u) => { u.crit += v(q, 2, 4); }, hooks: { onDealt: (a, t, d, ctx, o) => { if (!o.active || a.flags.drumAt === a.acts) return; a.flags.drumAt = a.acts; const f = ctx.friends(a).filter((x) => x !== a && ctx.dist(x, a) === 1)[0]; if (f) ctx.gaugeAdd(f, v(q, 30, 60)); } } }),
  crescent: (q) => ({ stat: (u) => { u.res["빛"] += v(q, 15, 25); }, hooks: { healMul: v(q, 0.08, 0.15) } }),
  snowclaw: (q) => ({ stat: (u) => { u.eva += v(q, 2, 4); }, hooks: { onDodge: (u) => { u.flags.clawOn = 1; }, dealMul: (a) => { if (!a.flags.clawOn) return 1; a.flags.clawOn = 0; return 1 + v(q, 10, 20) / 100; } } }),
  seal: (q) => ({ stat: (u) => { u.res["어둠"] += v(q, 15, 25); }, hooks: { dealMul: (a, t, ctx) => 1 + v(q, 3, 6) / 100 * Math.min(3, ctx.units.filter((x) => x.side === a.side && x.dead).length) } }),
  angel: (q) => ({ stat: (u) => { u.spd += v(q, 1, 2); }, team: { angel: v(q, 0.1, 0.2) } }), // 아군 효과: 같은 이름은 가장 센 하나
  dragoneye: (q) => ({ stat: (u) => { for (const e of ELS) u.res[e] += v(q, 5, 10); }, hooks: { riderMul: 1 + v(q, 0.2, 0.4) } }),
};
// 장 → 고유 효과 (5전장 무기/방어구, 10전장 악세사리)
const DROP5 = { 1: "fang", 2: "cloak", 3: "thorn", 4: "miner", 5: "gartuk", 6: "night", 7: "hammer", 8: "blackiron", 9: "judge", 10: "dragonscale" };
const DROP10 = { 1: "pack", 2: "raider", 3: "feather", 4: "lavaheart", 5: "drum", 6: "crescent", 7: "snowclaw", 8: "seal", 9: "angel", 10: "dragoneye" };
const tierOfCh = (ch) => Math.ceil(ch / 2);
const ONLY_ONE = new Set(["blackiron", "hammer"]); // 하나만 주울 수 있음(보통·어려움 각 1)

// 착용: 유닛을 고친다(팀을 만든 뒤, 전투 전에)
function equip(u, gear) {
  const hooks = [];
  for (const g of gear) {
    if (!g) continue;
    const m = QMUL[g.q || 0];
    if (g.slot === "weapon") {
      const k = g.line === "mag" ? "mat" : "atk";
      u[k] *= 1 + 0.03 * g.tier * m;
      if (g.el && !u.el.includes(g.el)) u.el = [...u.el, g.el];
    } else if (g.slot === "armor") {
      const p = 0.03 * g.tier * m;
      if (g.both) { u.def *= 1 + p; u.mdf *= 1 + p; } else if (g.line === "mag") u.mdf *= 1 + p; else u.def *= 1 + p;
      u.maxHp *= 1 + 0.02 * g.tier * m; u.hp = u.maxHp;
      if (g.el) u.res[g.el] += g.q >= 2 ? 20 : 10;
    } else if (g.slot === "acc") {
      const ra = g.tier * (g.q >= 2 ? 1.5 : 1); // 모든 속성 저항 기본
      for (const e of ELS) u.res[e] += ra;
    }
    if (g.id) {
      const x = UNIQUE[g.id](g.q || 1);
      if (x.stat) x.stat(u);
      if (x.hooks) hooks.push(x.hooks);
      if (x.team) u.teamFx = { ...(u.teamFx || {}), ...x.team };
    }
  }
  if (hooks.length) u.passive = combine(u.passive, hooks);
  u.gear = gear;
}
// 팀 효과(같은 이름은 가장 센 하나): 대천사의 깃털 = 전투 시작 때 가장 앞 아군 1명 보호막
function teamStart(units) {
  const angel = Math.max(0, ...units.map((u) => (u.teamFx && u.teamFx.angel) || 0));
  if (angel) {
    const fwd = units[0].side === "A" ? (u) => u.y : (u) => -u.y;
    const front = units.slice().sort((a, b) => fwd(a) - fwd(b))[0];
    front.shield = Math.max(front.shield, front.maxHp * angel);
  }
}
const isMagic = (u) => u.cls === "마법" || u.cls === "치유";
// 대장간 기본 세트(무기 + 방어구, 줄기는 병종에 맞춰: 마법·치유 = 마법 무기, 후열 = 마법 방어구)
function smithSet(u, tier) {
  if (!tier) return [];
  return [{ slot: "weapon", tier, q: 0, line: isMagic(u) ? "mag" : "phys" }, { slot: "armor", tier, q: 0, line: ["마법", "원거리", "치유"].includes(u.cls) ? "mag" : "phys" }];
}
function dropItem(ch, stage, q, u, rng) { // 사냥터 장비 하나(줄기·속성 무작위)
  const tier = q >= 2 ? Math.min(5, tierOfCh(ch + 2)) : tierOfCh(ch); // 어려움 = 보통 2장 앞(2·2·3·3·4·4·5·5·5·5)
  if (stage === 10) return { slot: "acc", tier, q, id: DROP10[ch] };
  const slot = ch % 2 ? "weapon" : "armor";
  const fixedEl = { blackiron: "어둠", hammer: "냉기" }[DROP5[ch]], fixedLine = { hammer: "phys" }[DROP5[ch]];
  return { slot, tier, q, id: DROP5[ch], line: fixedLine || (rng() < 0.5 ? "phys" : "mag"), both: slot === "armor" && ch >= 8, el: fixedEl || ELS[Math.floor(rng() * 6)] };
}
module.exports = { ONLY_ONE, UNIQUE, DROP5, DROP10, equip, teamStart, smithSet, dropItem, tierOfCh, ELS };

};
__mods['econ_params'] = function (module, exports, require) {
// 경제 숫자(econ.js가 씀). 출정비 배율 = 영웅 레벨 배율 × 전장 배율(둘이 반씩), 진행 중인 장 기준 하루 판수 10~15판 목표
const lerp = (tab, x) => { const ks = Object.keys(tab).map(Number).sort((a, b) => a - b); if (x <= ks[0]) return tab[ks[0]]; for (let i = 1; i < ks.length; i++) if (x <= ks[i]) { const a = ks[i - 1], b = ks[i]; return tab[a] + (tab[b] - tab[a]) * (x - a) / (b - a); } return tab[ks[ks.length - 1]]; };
const LV_M = { 1: 1, 10: 1, 14: 1.15, 18: 1.3, 22: 1.5, 26: 2.3, 30: 2.8 };   // 영웅 레벨 쪽 전체 배율(제곱근만 씀)
const CH_M = { 1: 1, 3: 1, 4: 1.1, 5: 1.25, 6: 1.4, 7: 1.6, 8: 2.6, 9: 3.3, 10: 3.9, 11: 4.5, 12: 5.0 }; // 장 쪽 전체 배율(제곱근만 씀)
module.exports = {
  prod1: { 빵: 22, 철: 14, 마나석: 11 }, // 2026-12-02 ×2.8(옛 8·5·4): 하루 30~40판
  store: { 1: 1700, 5: 4200, 10: 9800, 15: 18000, 20: 28000 }, // ×2.8(옛 600·1,500·3,500·6,500·10,000)
  castleGoldMul: 1, buildCostMul: 1, battleGoldMul: 0.5, goldFollowCost: true, // 한 판 금화 = (20 + 5 × 영주성 + 5 × 장) × 출정비 배율 goldFollowCost: true,
  expC: 5.4, expP: 3.25, expMul: 1, // 다음 레벨 경험치 = 5.4 × (레벨+3)^3.25 (옛 1.93의 2.8배)
  winRate: 0.75,
  lvMul: (lv) => Math.sqrt(lerp(LV_M, lv)),
  chMul: (ch) => Math.sqrt(lerp(CH_M, ch)),
  expFollow: (lv, ch) => Math.pow(Math.sqrt(lerp(LV_M, lv)) * Math.sqrt(lerp(CH_M, ch)), 1),
  maxPerLogin: 999,
  LV_M, CH_M,
};

};
window.SMF = { E: __req('engine2'), T: __req('team'), D: __req('data'), M: __req('monsters'), I: __req('items'), EP: __req('econ_params') };
})();
