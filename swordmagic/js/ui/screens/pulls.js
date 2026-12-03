// 화면: 주점 뽑기 연출 — ① 주점 그림(나타났다 사라짐) ② 뒷면으로 깔리는 카드(뒷면 그림 = 종족, 테두리 빛 = 성급) ③ 눌러서 뒤집기
//   누르면 건너뜀: 건배·깔기를 끝내고 ★1~3은 바로 앞면. ★4·★5는 건너뛰어도 느린 뒤집기 연출을 다 보여 줌
"use strict";
Object.assign(SMF_V, (() => {
  const R = SMF_R, V = SMF_V;
  const BIG = 4; // 이 성급부터 건너뛰기 없음
  const RACE = { 인간: "human", 엘프: "elf", 드워프: "dwarf" }; // 카드 뒷면 = 종족마다 다름(뒤집기 전에 종족은 보임)
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function showPulls(list, after) {
    const m = V.$("modal");
    m.innerHTML = `<div class="pullfx">
      <div class="cheers"><img src="img/village/cheers.jpg" alt=""></div>
      <div class="pulls${list.length === 1 ? " one" : ""}">${list.map((p, i) => {
        const h = R.BYID[p.id];
        return `<div class="pc s${h.star}" data-i="${i}" style="--d:${i * 70}ms"><div class="pin"><div class="pb" style="background-image:url(img/village/card_back_${RACE[h.race]}.jpg)"></div><div class="pf">${p.isNew ? '<span class="new">NEW</span>' : ""}${p.wine ? `<span class="pshard pwine">${V.resImg("wine")}+1</span>` : ""}${p.shard ? `<span class="pshard">${V.shardImg(h.star)}+${p.shard}</span>` : ""}${V.card(p.id)}</div></div></div>`;
      }).join("")}</div>
      <div class="pbtns"><button class="btn" id="pall">모두 뒤집기</button><button class="btn hide" id="pok">확인</button></div></div>`;
    m.classList.remove("hide");
    const box = m.firstChild, cards = [...box.querySelectorAll(".pc")];
    let stage = "cheers", busy = false;
    const star = (c) => R.BYID[list[+c.dataset.i].id].star;
    const allOpen = () => cards.every((c) => c.classList.contains("open"));
    const check = () => { if (allOpen()) { box.querySelector("#pall").classList.add("hide"); box.querySelector("#pok").classList.remove("hide"); } };
    async function flip(c) { // 한 장 뒤집기. ★4 = 보라 빛이 차오르다 빛줄기·알갱이가 뿜어지며 뒤집힘, ★5 = 화면 어둡게·섬광·두 겹 빛줄기·금빛 알갱이·카드 커짐
      if (c.classList.contains("open") || c.classList.contains("going")) return;
      const st = star(c);
      if (st < BIG) { c.classList.add("open"); return check(); }
      const five = st >= 5;
      c.classList.add("going", "charge"); if (five) box.classList.add("dim");
      await wait(five ? 1300 : 800);
      c.classList.remove("charge");
      c.insertAdjacentHTML("afterbegin", `<i class="rays"></i>${five ? '<i class="rays r2"></i>' : ""}<i class="halo"></i>`);
      for (let k = 0, n = five ? 26 : 12; k < n; k++) { // 빛 알갱이
        const a = (k / n) * Math.PI * 2 + Math.random() * 0.4, d = (five ? 120 : 80) + Math.random() * (five ? 90 : 50);
        c.insertAdjacentHTML("beforeend", `<i class="spark" style="--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px;--t:${0.6 + Math.random() * 0.5}s"></i>`);
      }
      if (five) box.insertAdjacentHTML("beforeend", '<i class="whiteout"></i>');
      c.classList.add("open", "burst"); box.classList.add("quake");
      await wait(five ? 1400 : 1000);
      box.classList.remove("quake", "dim"); c.classList.remove("going", "burst");
      c.querySelectorAll(".spark,.rays,.halo").forEach((e) => e.remove()); box.querySelectorAll(".whiteout").forEach((e) => e.remove());
      check();
    }
    async function openAll() { // ★1~3 한꺼번에, ★4·★5는 한 장씩 연출
      if (busy) return; busy = true;
      cards.filter((c) => star(c) < BIG).forEach((c) => c.classList.add("open"));
      for (const c of cards.filter((c) => star(c) >= BIG)) await flip(c);
      busy = false; check();
    }
    function toCards(skip) {
      if (stage !== "cheers") return; stage = "deal";
      box.classList.add("dealt"); if (skip) { box.classList.add("nodeal"); openAll(); }
      else setTimeout(() => { if (stage === "deal") stage = "table"; }, 600 + cards.length * 70);
    }
    setTimeout(() => toCards(false), 1100); // 건배 1.1초
    const done = () => { V.close(); if (after) after(); };
    box.onclick = (e) => {
      if (allOpen() && !busy && !box.querySelector(".going")) return done(); // 다 뒤집힌 뒤엔 아무 데나 눌러 닫기
      if (stage === "cheers") return toCards(true); // 건배 중 누르면 건너뜀
      if (stage === "deal") { stage = "table"; box.classList.add("nodeal"); return openAll(); } // 깔리는 중 누르면 모두 뒤집기
      const c = e.target.closest(".pc"); if (c && !busy) flip(c);
    };
    box.querySelector("#pall").onclick = (e) => { e.stopPropagation(); if (stage === "cheers") return toCards(true); stage = "table"; box.classList.add("nodeal"); openAll(); };
    box.querySelector("#pok").onclick = (e) => { e.stopPropagation(); done(); };
    m.onclick = (e) => { if (e.target === m && allOpen() && !busy) done(); }; // 다 뒤집힌 뒤엔 바깥을 눌러도 닫힘
  }
  return { showPulls };
})());
