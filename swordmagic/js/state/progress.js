// 상태: 사냥터 진행 — prog[장] = { st: 깬 전장 수, stars: {전장: 별}, best: {전장: ★★★ 최소 전투력} }
"use strict";
Object.assign(SMF_S, (() => {
  const ST = SMF_S;
  const P = (hard) => (hard ? ST.S.hardProg : ST.S.prog);
  function unlocked(ch, st, hard) {
    const S = ST.S;
    if (S.tut < 1) return false;
    if (hard) { if (!(S.prog[ch] && S.prog[ch].st >= 10)) return false; } // 그 장 보통 우두머리를 이기면 어려움
    else if (ch > 1 && !(S.prog[ch - 1] && S.prog[ch - 1].st >= 10)) return false; // 앞 장 우두머리를 이기면 다음 장
    return st <= (P(hard)[ch] || { st: 0 }).st + 1;
  }
  return { P, unlocked };
})());
