/* 변태력 테스트 — 점수 계산 (브라우저·Node 공용) */
(function (root) {
  const D = typeof module !== "undefined" ? require("./data.js") : root.TEST_DATA;
  const { TRAITS, DOM_SIDE, SUB_SIDE, AXES, GRADES, QUESTIONS } = D;

  const BASE_KEYS = Object.keys(TRAITS).filter((k) => k !== "switch" && k !== "vanilla");

  // 성향별 최대 가능 점수 (문항마다 그 성향을 가장 많이 주는 선택지 기준)
  const MAX = {};
  BASE_KEYS.forEach((t) => {
    MAX[t] = QUESTIONS.reduce((s, q) => s + Math.max(0, ...q.o.map((o) => o.w[t] || 0)), 0);
  });
  const MAX_K = QUESTIONS.reduce((s, q) => s + Math.max(...q.o.map((o) => o.k)), 0);
  const MIN_K = QUESTIONS.reduce((s, q) => s + Math.min(...q.o.map((o) => o.k)), 0);

  const clamp = (v) => Math.max(0, Math.min(100, v));
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;

  function compute(answers) {
    const raw = {};
    BASE_KEYS.forEach((t) => (raw[t] = 0));
    let k = 0;
    answers.forEach((a, i) => {
      const opt = QUESTIONS[i].o[a];
      if (!opt) return;
      for (const t in opt.w) raw[t] += opt.w[t];
      k += opt.k;
    });

    const pct = {};
    BASE_KEYS.forEach((t) => {
      // 0.8 지수 곡선: 한두 문항만 겹쳐도 0%로 뭉개지지 않게, 대신 100%는 일관된 응답에서만
      pct[t] = Math.round(clamp(100 * Math.pow(raw[t] / MAX[t], 0.8)));
    });

    const Dm = mean(DOM_SIDE.map((t) => pct[t]));
    const Sm = mean(SUB_SIDE.map((t) => pct[t]));
    const total = Dm + Sm || 1;
    const balance = 1 - Math.abs(Dm - Sm) / total;
    // 양쪽이 '모두' 일정 수준 이상이고 균형 잡혀 있을 때만 높게
    pct.switch = Math.round(clamp(Math.pow(balance, 2) * (Math.min(Dm, Sm) - 15) * 2.4));

    const top6 = mean(
      Object.keys(pct).map((t) => pct[t]).sort((a, b) => b - a).slice(0, 6)
    );
    const kRatio = (k - MIN_K) / (MAX_K - MIN_K);          // 선택지 강도 (0~1)
    const focus = Math.max(0, Math.min(1, (top6 - 35) / 55)); // 취향의 선명도 (0~1)
    const kink = Math.round(clamp(100 * (0.8 * Math.pow(kRatio, 0.9) + 0.2 * focus)));
    pct.vanilla = 100 - kink;

    const axes = AXES.map((ax) => ({ ...ax, v: Math.round(mean(ax.from.map((t) => pct[t]))) }));
    const domRatio = Math.round((Dm / total) * 100);

    const ranked = Object.keys(pct)
      .filter((t) => t !== "vanilla")
      .sort((a, b) => pct[b] - pct[a]);
    const primary = kink < 22 ? "vanilla" : ranked[0];

    let grade = GRADES[0];
    GRADES.forEach((g) => { if (kink >= g.min) grade = g; });

    let role;
    if (domRatio >= 60) role = { key: "D", label: "지배 성향 우세" };
    else if (domRatio <= 40) role = { key: "S", label: "복종 성향 우세" };
    else role = { key: "F", label: "양방향 (스위치형)" };

    return { pct, kink, grade, domRatio, Dm: Math.round(Dm), Sm: Math.round(Sm), axes, ranked, primary, role };
  }

  const api = { compute, MAX, MAX_K, BASE_KEYS };
  if (typeof module !== "undefined") module.exports = api;
  else root.Score = api;
})(typeof window !== "undefined" ? window : globalThis);
