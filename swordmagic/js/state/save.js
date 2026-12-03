// 상태: 처음 상태 · 저장·불러오기 · 시간 생산(담아 두는 한도까지) · 날짜
"use strict";
window.SMF_S = (() => {
  const R = SMF_R, PRESET = /^(file:|http:\/\/(localhost|127\.0\.0\.1))/.test(location.href) ? new URLSearchParams(location.search).get("save") : null, KEY = "smf_game_v1" + (PRESET ? "_" + PRESET : ""); // index2.html → ?save=year1 · 시험 계정(?save=)은 내 PC(file:// · localhost)에서만, 공개 주소에선 무시(사용자 2026-12-03)
  const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const rng = () => Math.random();
  function fresh() { // 시작 = 수비대 3명 + 술 10병 (시나리오_초안.md)
    const s = {
      v: 1, t: Date.now(),
      res: { gold: 600, wine: 10, 빵: 300, 철: 200, 마나석: 170 },
      b: { castle: 1, brew: 1, store: 1, sanct: 1, smith: 1, exch: 1 },
      prod: [{ type: "빵", lv: 1, held: 0 }, { type: "철", lv: 1, held: 0 }, { type: "마나석", lv: 1, held: 0 }],
      castleHeld: 0, brewTaken: "",
      heroes: {}, codex: {}, legions: [1, 2, 3, 4, 5].map((n) => ({ name: n + "군", ids: [], pos: {}, preset: "기본", behCls: {}, behHero: {} })), cur: 0,
      prog: {}, hardProg: {}, inv: [], fat: { day: "", n: {} }, tut: 0, story: {},
    };
    ["eric", "tomas", "lotte", "mir"].forEach((id, i) => { s.heroes[id] = { lv: 1, exp: 0, grade: 0, copies: 0, got: i + 1 }; s.codex[id] = 1; }); s.gotN = 4;
    s.legions[0].ids = ["tomas", "eric", "lotte", "mir"];
    return s;
  }
  let S;
  // 군단 1~5(✅). S.legion = 지금 고른 군단(저장할 때는 빠짐)
  function wire() {
    if (!S.legions) { const o = S.legion || { ids: [], pos: {}, preset: "기본" }; S.legions = [1, 2, 3, 4, 5].map((n, i) => ({ name: n + "군", ids: i ? [] : o.ids, pos: i ? {} : o.pos || {}, preset: i ? "기본" : o.preset || "기본", behCls: {}, behHero: {} })); S.cur = 0; delete S.legion; }
    for (const L of S.legions) { L.behCls = L.behCls || {}; L.behHero = L.behHero || {}; L.pos = L.pos || {}; }
    Object.defineProperty(S, "legion", { get() { return this.legions[this.cur]; }, enumerable: false, configurable: true });
  }
  const me = {
    get S() { return S; }, dayKey, rng,
    load() { try { S = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { S = null; } if (!S || S.v !== 1) { S = fresh(); if (PRESET && me.presets && me.presets[PRESET]) { wire(); me.presets[PRESET](S); } } wire(); if (PRESET && !S.shards) S.shards = { 1: 1000, 2: 1000, 3: 1000, 4: 1000, 5: 1000 }; if (me.fixInv) me.fixInv(); if (me.fixShards) me.fixShards(); me.accrue(); if (me.ensurePos) for (let i = 0; i < 5; i++) me.ensurePos(i); },
    save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} },
    // 저장 파일(설정 창): 내려받기 = 지금 진행을 JSON 글로, 불러오기 = 검사 후 덮어쓰기(맞지 않으면 false)
    exportSave() { me.save(); return localStorage.getItem(KEY) || JSON.stringify(S); },
    importSave(text) { let o; try { o = JSON.parse(text); } catch (e) { return false; } if (!o || o.v !== 1 || !o.res || !o.heroes || !o.b) return false; localStorage.setItem(KEY, JSON.stringify(o)); return true; },
    reset() { S = fresh(); wire(); if (PRESET && me.presets && me.presets[PRESET]) { me.presets[PRESET](S); wire(); } me.save(); },
    accrue() {
      const now = Date.now(), h = Math.max(0, (now - S.t) / 3600000); S.t = now;
      const cl = S.b.castle;
      S.castleHeld = Math.min(R.castleGoldH(cl) * R.holdH(cl), S.castleHeld + R.castleGoldH(cl) * h);
      for (const p of S.prod) p.held = Math.min(R.prodRate(p.type, p.lv) * R.holdH(p.lv), p.held + R.prodRate(p.type, p.lv) * h);
      if (S.fat.day !== dayKey()) S.fat = { day: dayKey(), n: {} };
    },
  };
  return me;
})();
