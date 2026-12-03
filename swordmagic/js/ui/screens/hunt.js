// 화면: 사냥터 — 장·전장 목록 · 출정 확인 · 결과 · ★5 고르기
"use strict";
SMF_V.screens.hunt = (() => {
  const R = SMF_R, ST = SMF_S, B = SMF_B, V = SMF_V, { T } = window.SMF;
  const { fmt, resImg, costHtml, toast, modal, close, card, story } = V;
  const render = () => V.render();
  // 처음 = 장 버튼 목록(1장 위 → 새 장이 아래, 화면 1/5 높이, 그 장 배경 일부) → 장 지도(배경 위 길 + 전장 점) → 점 = 전장 창
  const BG = (ch) => `img/hunt/bg_${ch}.jpg`;
  const NODE = [[30, 92], [66, 85], [76, 73], [42, 66], [22, 55], [50, 47], [78, 39], [62, 28], [30, 21], [54, 9]]; // 1~10 전장 자리(%), 아래 → 위
  const openCh = () => Math.min(10, 1 + Object.values(ST.S.prog).filter((p) => p.st >= 10).length);
  // 장 목록 위 보통/어려움 단추(사용자 2026-12-03): 지도와 같은 상태(V.hunt.hard). 어려움 = 어려움이 열린 장(보통 우두머리를 이긴 장)만, 별도 어려움 기준
  const hardChs = () => Object.keys(ST.S.prog).map(Number).filter((c) => ST.S.prog[c].st >= 10).length;
  function list() {
    const nh = hardChs();
    if (!nh) V.hunt.hard = false;
    const hard = V.hunt.hard, last = hard ? nh : openCh();
    let h = `<div class="chtop">${nh ? `<button class="btn sm${hard ? " hard" : ""}" id="hardt">${hard ? "어려움" : "보통"}</button>` : ""}</div><div class="chlist${hard ? " hardm" : ""}">`;
    for (let c = 1; c <= last; c++) {
      const p = ST.P(hard)[c] || { st: 0, stars: {} }, got = Object.values(p.stars || {}).reduce((t, x) => t + x, 0);
      h += `<button class="chbtn" data-ch="${c}" style="background-image:url(${BG(c)})"><b>${c}장 : ${R.CH_NAME[c]}</b><span class="chst">★ ${got} / 30</span></button>`;
    }
    return h + `</div>`;
  }
  function map(ch) {
    const S = ST.S, hardOpen = S.prog[ch] && S.prog[ch].st >= 10, hard = (V.hunt.hard = V.hunt.hard && !!hardOpen), p = ST.P(hard)[ch] || { st: 0, stars: {} };
    const open = NODE.map((_, i) => ST.unlocked(ch, i + 1, hard)), n = open.filter(Boolean).length;
    let h = `<div class="hmap${hard ? " hardm" : ""}" style="background-image:url(${BG(ch)})">
      <div class="hmtop"><button class="ibtn" id="hback"><img src="${R.ui("button", "back")}" alt=""></button><b class="grow">${ch}장 : ${R.CH_NAME[ch]}</b>${hardOpen ? `<button class="btn sm${hard ? " hard" : ""}" id="hardt">${hard ? "어려움" : "보통"}</button>` : ""}</div>
      <svg class="hpath" viewBox="0 0 100 100" preserveAspectRatio="none">${((pts) => `<polyline class="under" points="${pts}"/><polyline points="${pts}"/>`)(NODE.slice(0, n).map(([x, y]) => `${x},${y}`).join(" "))}</svg>`;
    NODE.forEach(([x, y], i) => {
      if (!open[i]) return;
      const st = i + 1, info = B.stageInfo(ch, st, hard), sc = (p.stars || {})[st] || 0, boss = info.boss;
      const face = boss ? `<span class="face" style="${B.monFace(info.foes[info.foes.length - 1])}"></span>` : `<span class="nno">${st}</span>`;
      h += `<button class="hnode${boss ? " boss" : ""}${sc ? " clear" : " next"}" data-st="${st}" style="left:${x}%;top:${y}%">${face}<span class="nst">${"★".repeat(sc)}<i>${"★".repeat(3 - sc)}</i></span></button>`;
    });
    return h + `</div>`;
  }
  function html() {
    const S = ST.S;
    if (S.tut < 1) return `<h3>마을 앞</h3><div class="stage" data-stage="0-0"><div class="no">0</div><div class="grow">고블린 졸개</div></div>`;
    if (V.hunt.ch > openCh()) V.hunt.ch = 0;
    return V.hunt.ch ? map(V.hunt.ch) : list();
  }
  // 출정 창(사용자 2026-12-03: 중간 전장 창을 없애고 하나로): 전장 점을 누르면 바로 이 창
  //   위 = 전장 · Lv · 별 · [진형] · 닫기 / 권장·클리어 전투력 + 기본·최초 보상 / 적 진형(얼굴 = 몬스터 창) / 군단 고르기 / 내 진형(끌어 옮기기) / 비용 / 전투 시작
  function stageBits(ch, st, info, hard) {
    const S = ST.S, p = ST.P(hard)[ch] || { st: 0, stars: {} }, first = st > p.st;
    const drops = [`<span class="drop" data-tip="금화">${resImg("gold")}</span>`], firsts = [];
    if (st === 5 || st === 10) {
      const I = window.SMF.I, it = st === 10 ? { slot: "acc", tier: 1, q: hard ? 2 : 1, id: I.DROP10[ch] } : { slot: ch % 2 ? "weapon" : "armor", tier: 1, q: hard ? 2 : 1, id: I.DROP5[ch], line: "phys", both: ch % 2 === 0 && ch >= 8 };
      it.tier = hard ? Math.min(5, I.tierOfCh(ch + 2)) : I.tierOfCh(ch);
      const had = S.inv.some((x) => x.id === it.id && x.q === it.q);
      drops.push(`<span class="drop${had ? " had" : ""}"><img src="${R.itemImg(it)}"${R.itemAttr(it)} alt="" data-tip="${V.tipAttr(R.itemTip(it))}"></span>`); // 말풍선 = 장비 설명만(사용자)
    }
    if (first) {
      const w = (info.boss ? 5 * ch : 1) * (hard ? 2 : 1);
      firsts.push(`<span class="drop" data-tip="술">${resImg("wine")}<b>${w}</b></span>`);
      if (info.boss) {
        const rw = R.REWARD_HERO[ch][hard ? 1 : 0], id = rw === "★5" ? null : R.heroByName(rw);
        firsts.push(id ? `<span class="drop" data-tip="${R.BYID[id].name}"><span class="face" style="${B.heroFace(id)}"></span></span>` : `<span class="drop" data-tip="★5 영웅 하나"><span class="stars">★5</span></span>`);
      }
    }
    return { sc: (p.stars || {})[st] || 0, best: (p.best || {})[st], drops, firsts };
  }
  const stageWin = (ch, st) => sortie(ch, st);
  // 이전 · 다음 전장(사용자 2026-12-03): 같은 모드에서 한 줄로 이어짐(1-10 → 2-1), 열린 곳까지만, 끝에서 처음으로 돌지 않음
  const prevSt = (ch, st, hard) => { const [c, t] = st > 1 ? [ch, st - 1] : [ch - 1, 10]; return c >= 1 && ST.unlocked(c, t, hard) ? [c, t] : null; };
  const nextSt = (ch, st, hard) => { const [c, t] = st < 10 ? [ch, st + 1] : [ch + 1, 1]; return c <= 10 && ST.unlocked(c, t, hard) ? [c, t] : null; };
  function sortie(ch, st) {
    const S = ST.S, hard = !!V.hunt.hard && ch !== 0, info = ch === 0 ? B.stageInfo(0) : B.stageInfo(ch, st, hard), c = B.costOf(info);
    const ok = S.legion.ids.length > 0 && B.canPay(c), foes = B.enemies(info);
    // 빠른 승리(사용자 2026-12-03, 전투 시작 오른쪽): ★★★로 깬 전장 + 지금 군단 전투력 ≥ 클리어 전투력(★★★ 때 가장 낮은 값)이면 전투 화면 없이 ★★★ 결과
    const qBest = info.tut ? 0 : ((ST.P(hard)[ch] || {}).best || {})[st] || 0;
    const qOk = ok && qBest > 0 && B.powerOf(B.teamUnits(S.legion).A) >= qBest;
    let stars = "", info2 = "";
    if (!info.tut) {
      const k = stageBits(ch, st, info, hard);
      stars = `<span class="sstars">${"★".repeat(k.sc)}<i>${"★".repeat(3 - k.sc)}</i></span>`;
      info2 = `<div class="sinfo">
        <span class="sl">권장 전투력</span><b>${fmt(Math.round(B.powerOf(foes) / 10) * 10)}</b><span class="sl">기본 보상</span><span class="sdrops">${k.drops.join("")}</span>
        <span class="sl">클리어 전투력</span><b>${k.best ? fmt(k.best) : "-"}</b><span class="sl">${k.firsts.length ? "최초 보상" : ""}</span><span class="sdrops">${k.firsts.join("")}</span></div>`;
    }
    const pv = info.tut ? null : prevSt(ch, st, hard), nx = info.tut ? null : nextSt(ch, st, hard);
    const arrow = (id, ok, d) => info.tut ? "" : `<button class="ibtn snav" id="${id}" ${ok ? "" : "disabled"}><svg viewBox="0 0 24 24"><path d="${d}" fill="none" stroke="#e8c46a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
    modal(`${arrow("sprev", pv, "M15 5 L8 12 L15 19")}${arrow("snext", nx, "M9 5 L16 12 L9 19")}<div class="row"><b class="bh">${info.tut ? "마을 앞" : `${hard ? "어려움 " : ""}${ch}-${st}`}</b> <span class="sub">Lv ${info.lv}</span>${stars}<span class="grow"></span><button class="ibtn" id="wclose"><img src="${R.ui("button", "close")}" alt="" style="width:30px;height:30px"></button></div>
      ${info2}
      ${V.board(foes.map((u) => ({ x: u.x, y: u.y, id: u.mon, face: B.monFace(u.mon), cls: u.cls, el: (window.SMF.M.BYID[u.mon] || {}).el, tip: (R.MONCARD[u.mon] || {}).name })), { cls: "foe" })}
      <div class="chips lgrow">${S.legions.map((g, i) => `<button class="chip${i === S.cur ? " on" : ""}" data-slg="${i}" data-tip="${V.tipAttr(g.name)}"><span class="lgn">${g.name}</span></button>`).join("")}</div>
      ${(ST.ensurePos(), V.board(S.legion.ids.map((id) => ({ id, x: S.legion.pos[id][0], y: S.legion.pos[id][1] - 6, face: B.heroFace(id), cls: R.BYID[id].cls, el: R.BYID[id].el, tip: R.BYID[id].name })), { cls: "mine" }))}
      <div style="margin:8px 0">${costHtml(c)}</div>
      <div class="sgo">${S.legion.ids.length ? `<button class="btn big" id="sform">진형 편집</button>` : ""}<button class="btn big" id="go" ${ok ? "" : "disabled"}><img src="${R.ui("button", "sortie")}" alt="">전투 시작</button>${info.tut ? "" : `<button class="btn big" id="quick" ${qOk ? "" : "disabled"}>빠른 승리</button>`}</div>`, (box) => {
      box.classList.add("sortbox");
      box.querySelector("#wclose").onclick = close;
      const go = (t) => { if (!t) return; if (V.hunt.ch !== t[0]) { V.hunt.ch = t[0]; render(); } sortie(t[0], t[1]); }; // 장이 바뀌면 뒤 지도도 그 장으로
      const bp = box.querySelector("#sprev"), bn = box.querySelector("#snext");
      if (bp) bp.onclick = () => go(pv);
      if (bn) bn.onclick = () => go(nx);
      box.querySelectorAll("[data-slg]").forEach((b) => (b.onclick = () => { S.cur = +b.dataset.slg; ST.save(); sortie(ch, st); }));
      // 적 얼굴 = 몬스터 창(닫으면 출정 창으로) · 내 진형 = 얼굴을 끌어 칸에 놓기(다른 영웅 칸이면 서로 바꿈) · [진형] = 진형 창(닫으면 출정 창으로)
      const sf = box.querySelector("#sform"); if (sf) sf.onclick = () => V.formation(() => sortie(ch, st), { noLegion: true });
      box.querySelectorAll(".fboard.foe .face[data-id]").forEach((f) => (f.onclick = () => V.monWin(f.dataset.id, () => sortie(ch, st), info)));
      const idOf = (el) => el.dataset.id || el.parentElement.querySelector(".face").dataset.id;
      V.drag(box, ".fboard.mine .face[data-id], .fboard.mine .cb", {
        payload: (el) => ({ id: idOf(el) }), ghost: (el) => `<span class="face" style="${B.heroFace(idOf(el))}"></span>`,
        drop: (p, t) => { const c = t && t.closest(".fboard.mine .fc"); if (c) { ST.moveHero(p.id, +c.dataset.x, +c.dataset.y + 6); sortie(ch, st); } },
        tap: (el) => { const L = S.legion.ids; V.heroDetail(L, L.indexOf(idOf(el)), { onClose: () => sortie(ch, st), noLegion: true }); }, // 짧게 누르기 = 카드(군단 빼기 단추 없음)(사용자 2026-12-03), 닫으면 출정 창
      });
      box.querySelector("#go").onclick = () => {
        const b = B.run(info); if (!b) return; close();
        B.play(b, () => { const out = B.settle(b); result(info, out); render(); });
      };
      const qb = box.querySelector("#quick");
      if (qb) qb.onclick = () => { const b = B.run(info); if (!b) return; b.quick = true; close(); const out = B.settle(b); result(info, out); render(); };
    });
  }
  // 결과 창(사용자 2026-12-03 연출): 승리/패배 큰 글자 · 별이 하나씩 박힘 · 출정 영웅 얼굴 줄(경험치 바가 차오르고, 다 차면 LV UP + 레벨 숫자 오름) · 보상 칸(금화·술·장비 그림)
  function result(info, out) {
    const party = out.party || [];
    const stars = out.win ? `<div class="rstars">${[0, 1, 2].map((k) => `<span class="${k < out.stars ? "on" : ""}" style="animation-delay:${0.25 + k * 0.28}s">★</span>`).join("")}</div>` : "";
    const faces = party.map((p, k) => `<div class="rp" data-k="${k}" data-tip="${R.BYID[p.id].name}"><span class="face" style="${B.heroFace(p.id)}"></span><b class="rlv">Lv ${p.lv0}</b><span class="rbar"><i></i></span><span class="rup">LV UP</span></div>`).join("");
    const rew = [];
    if (out.exp) rew.push(`<span class="rr"><b class="rx">EXP</b>+${fmt(out.exp)}</span>`);
    if (out.gold) rew.push(`<span class="rr">${resImg("gold")}+${fmt(out.gold)}</span>`);
    if (out.wine) rew.push(`<span class="rr">${resImg("wine")}+${out.wine}</span>`);
    for (const it of out.items) rew.push(`<span class="rr ri"><img src="${R.itemImg(it)}"${R.itemAttr(it)} alt="" data-tip="${V.tipAttr(R.itemTip(it))}"></span>`);
    const sanct = out.levelUps.filter((id) => !party.some((p) => p.id === id));
    const heroes = out.heroes.map((id) => card(id)).join("");
    modal(`<div class="rhead ${out.win ? "win" : "lose"}">${out.win ? "승리" : "패배"}</div>${stars}
      ${faces ? `<div class="rparty">${faces}</div>` : ""}
      ${rew.length ? `<div class="rrew">${rew.join("")}</div>` : ""}
      ${sanct.length ? `<div class="rsan sub">공명의 성소 LV UP · ${sanct.map((id) => R.BYID[id].name).join(", ")}</div>` : ""}
      ${heroes ? `<div class="pulls" style="grid-template-columns:repeat(3,1fr)">${heroes}</div>` : ""}<div style="text-align:center;margin-top:10px"><button class="btn" id="ok">확인</button></div>`, (box) => {
      box.classList.add("rbox");
      // 경험치 바: 전 → (레벨마다 끝까지) → 후, 한 칸 0.35초, 별 다음에 시작
      const need = (lv) => R.expNeed(lv), pct = (lv, x) => (lv >= 30 ? 100 : Math.min(100, (x / need(lv)) * 100));
      box.querySelectorAll(".rp").forEach((el) => {
        const p = party[+el.dataset.k], bar = el.querySelector(".rbar i"), lvb = el.querySelector(".rlv");
        bar.style.transition = "none"; bar.style.width = pct(p.lv0, p.exp0) + "%";
        const steps = []; for (let L = p.lv0; L < p.lv1; L++) steps.push(L + 1); // 오를 레벨들
        let t = 1100;
        const seg = (w, at, fn) => setTimeout(() => { if (!bar.isConnected) return; bar.style.transition = "width .33s ease-out"; bar.style.width = w + "%"; if (fn) setTimeout(fn, 340); }, at);
        steps.forEach((L) => {
          seg(100, t, () => { bar.style.transition = "none"; bar.style.width = "0%"; lvb.textContent = `Lv ${L}`; el.classList.add("up"); });
          t += 400;
        });
        seg(pct(p.lv1, p.exp1), t);
      });
      box.querySelector("#ok").onclick = () => {
        close();
        if (out.choose5) choose5();
      };
    });
  }
  function choose5() {
    const five = R.HEROES.filter((h) => h.star === 5).map((h) => h.id);
    modal(`<b>★5 영웅 하나</b><div class="pulls" style="margin-top:8px">${five.map((id) => card(id)).join("")}</div>`, (box) => box.querySelectorAll(".card").forEach((c) => (c.onclick = () => { ST.gain(c.dataset.id); ST.save(); close(); render(); })));
  }
  let listTop = null; // 장 지도에 들어가기 전 목록 스크롤(돌아오면 한 번 씀)
  function toList() { V.hunt.ch = 0; render(); } // 폰 뒤로 가기는 ui/back.js
  function bind(v) {
    v.classList.toggle("hmapv", !!V.hunt.ch && ST.S.tut >= 1);
    v.querySelectorAll("[data-ch]").forEach((b) => (b.onclick = () => { listTop = v.scrollTop; V.hunt.ch = +b.dataset.ch; render(); })); // 들어갈 때 목록 스크롤 기억
    const bk = v.querySelector("#hback"); if (bk) bk.onclick = toList;
    const ht = v.querySelector("#hardt"); if (ht) ht.onclick = () => { if (v.querySelector(".chlist")) listTop = v.scrollTop; V.hunt.hard = !V.hunt.hard; render(); }; // 목록에서 바꿔도 보던 자리 그대로(장이 줄면 브라우저가 끝으로 맞춤)
    v.querySelectorAll("[data-st]").forEach((n) => (n.onclick = () => stageWin(V.hunt.ch, +n.dataset.st)));
    v.querySelectorAll("[data-stage]").forEach((s) => (s.onclick = () => sortie(0, 0)));
    // 처음엔 맨 아래(새 장)가 보이게, 장 지도에서 돌아오면(뒤로·폰 뒤로 가기) 들어가기 전 자리 그대로(사용자 2026-12-03)
    if (v.querySelector(".chlist")) { v.scrollTop = listTop != null ? listTop : v.scrollHeight; listTop = null; }
  }
  return { html, bind, toList };
})();
