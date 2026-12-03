// 상태: 영지 — 모두 받기 · 건물 올리기 · 생산 칸 종류
"use strict";
Object.assign(SMF_S, (() => {
  const R = SMF_R, ST = SMF_S;
  const curMax = (key) => { const S = ST.S; return key.startsWith("prod") ? [S.prod[+key.slice(4)].lv, 20] : [S.b[key], R.BUILD[key].max]; };
  // 받기: k = castle(금화) · brew(술) · prod(빵·철·마나석 칸 전부), 없으면 모두
  function collect(k) {
    ST.accrue(); const S = ST.S, got = {};
    if (!k || k === "castle") { got.gold = Math.floor(S.castleHeld); S.res.gold += got.gold; S.castleHeld -= got.gold; }
    if (!k || k === "prod") {
      const cap = R.storeCap(S.b.store);
      for (const p of S.prod) { const room = Math.max(0, cap - S.res[p.type]), take = Math.min(room, Math.floor(p.held)); S.res[p.type] += take; p.held -= take; got[p.type] = (got[p.type] || 0) + take; }
    }
    if ((!k || k === "brew") && S.brewTaken !== ST.dayKey()) { got.wine = R.brewDay(S.b.brew); S.res.wine += got.wine; S.brewTaken = ST.dayKey(); } // 그날 안 받으면 사라짐
    ST.save(); return got;
  }
  const collectAll = () => collect();
  function canCollect() { // 받을 것이 하나라도 있나(모두 받기 단추 보이기, 사용자 2026-12-03)
    ST.accrue(); const S = ST.S;
    if (Math.floor(S.castleHeld) >= 1 || S.brewTaken !== ST.dayKey()) return true;
    const cap = R.storeCap(S.b.store);
    return S.prod.some((p) => Math.floor(p.held) >= 1 && S.res[p.type] < cap);
  }
  function upInfo(key) { const [cur, max] = curMax(key); return { max: cur >= max, cost: R.upCost(key === "castle" ? "castle" : "x", cur + 1), blocked: key !== "castle" && cur + 1 > ST.S.b.castle }; }
  function up(key) {
    const S = ST.S, u = upInfo(key); if (u.max || u.blocked || S.res.gold < u.cost) return false;
    S.res.gold -= u.cost;
    if (key.startsWith("prod")) { // 생산 칸 올리기 = 그 칸에 쌓인 것 바로 받음(창고 한도 안, 사용자 2026-12-03)
      ST.accrue(); const p = S.prod[+key.slice(4)], take = Math.min(Math.max(0, R.storeCap(S.b.store) - S.res[p.type]), Math.floor(p.held));
      S.res[p.type] += take; p.held -= take; p.lv++;
    }
    else { S.b[key]++; if (key === "castle") while (S.prod.length < R.slots(S.b.castle)) S.prod.push({ type: "빵", lv: 1, held: 0 }); }
    ST.save(); return true;
  }
  function setProdType(i, type) { const p = ST.S.prod[i]; p.type = type; p.held = 0; ST.save(); }
  // 생산 칸 종류 바꾸기 ✅: 같은 레벨의 다른 생산 건물로, 비용 = 그 레벨까지 든 비용의 25%(금화), 쌓여 있던 것은 그 순간 받음(창고 한도 안에서)
  function changeCost(i) { let t = 0; for (let k = 2; k <= ST.S.prod[i].lv; k++) t += R.upCost("x", k); return Math.round(t * 0.25); }
  function changeProd(i, type) {
    ST.accrue(); const S = ST.S, p = S.prod[i], c = changeCost(i);
    if (!p || p.type === type || S.res.gold < c) return false;
    S.res.gold -= c;
    const take = Math.min(Math.max(0, R.storeCap(S.b.store) - S.res[p.type]), Math.floor(p.held)); S.res[p.type] += take;
    p.type = type; p.held = 0; ST.save(); return true;
  }
  // 공명의 성소 훈련생(출정 안 한 판에 경험치 나눠 받음)
  const sanctList = () => { const S = ST.S; S.sanct = (S.sanct || []).filter((id) => S.heroes[id]).slice(0, R.sanctSlots(S.b.sanct)); return S.sanct; };
  function sanctAdd(id) { const L = sanctList(); if (L.includes(id) || L.length >= R.sanctSlots(ST.S.b.sanct) || !ST.S.heroes[id]) return false; L.push(id); ST.save(); return true; }
  function sanctDel(id) { const L = sanctList(), i = L.indexOf(id); if (i < 0) return false; L.splice(i, 1); ST.save(); return true; }
  // 자동 배치: 빈칸만 채움. 모든 영웅 중 성급 높은 순 → 같은 성급이면 레벨 낮은 순. 30레벨만 뺌
  function sanctAuto() {
    const S = ST.S, L = sanctList(), n = R.sanctSlots(S.b.sanct);
    const pool = Object.keys(S.heroes).filter((id) => !L.includes(id) && S.heroes[id].lv < 30)
      .sort((a, b) => R.BYID[b].star - R.BYID[a].star || S.heroes[a].lv - S.heroes[b].lv);
    let k = 0; while (L.length < n && k < pool.length) L.push(pool[k++]);
    ST.save(); return k;
  }
  return { sanctAuto, sanctList, sanctAdd, sanctDel, collect, collectAll, canCollect, upInfo, up, setProdType, changeCost, changeProd };
})());
