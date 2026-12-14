/* 변태력 테스트 — UI */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const N = QUESTIONS.length;
  const state = { i: 0, answers: new Array(N).fill(-1), order: [], nick: "" };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function show(id) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
    window.scrollTo(0, 0);
  }
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 1900);
  }
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- 결과 링크 인코딩 ---------- */
  // 응답(0~3) 2개를 16진수 1글자로 → 35문항 = 18글자
  function encode(ans) {
    let s = "";
    for (let i = 0; i < ans.length; i += 2) s += ((ans[i] << 2) | (ans[i + 1] ?? 0)).toString(16);
    return s;
  }
  function decode(s) {
    if (!/^[0-9a-f]+$/i.test(s) || s.length !== Math.ceil(N / 2)) return null;
    const out = [];
    for (const ch of s) { const v = parseInt(ch, 16); out.push(v >> 2, v & 3); }
    return out.slice(0, N);
  }
  function shareUrl(ans, nick) {
    const base = location.href.split("#")[0];
    return `${base}#r=${encode(ans)}${nick ? "&n=" + encodeURIComponent(nick) : ""}`;
  }

  /* ---------- 인트로 ---------- */
  $("#adult").addEventListener("change", (e) => ($("#startBtn").disabled = !e.target.checked));
  $("#startBtn").addEventListener("click", () => {
    state.nick = $("#nick").value.trim().slice(0, 12);
    state.i = 0;
    state.answers.fill(-1);
    state.order = QUESTIONS.map((q) => shuffle(q.o.map((_, i) => i)));
    history.replaceState(null, "", location.pathname + location.search);
    show("quiz"); renderQ();
  });
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-goto-dex]")) { $("#dexOnly").innerHTML = dexHTML(null); bindDex($("#dexOnly")); show("dexScreen"); }
    if (e.target.closest("[data-home]")) { history.replaceState(null, "", location.pathname + location.search); show("intro"); }
  });

  /* ---------- 문항 ---------- */
  function renderQ() {
    const q = QUESTIONS[state.i];
    $("#qnum").textContent = "Q" + (state.i + 1);
    $("#qtext").textContent = q.q;
    $("#count").textContent = `${state.i + 1} / ${N}`;
    $("#bar").style.width = (state.i / N) * 100 + "%";
    $("#backBtn").disabled = state.i === 0;
    const box = $("#opts"); box.innerHTML = "";
    state.order[state.i].forEach((oi, n) => {
      const b = document.createElement("button");
      b.className = "opt" + (state.answers[state.i] === oi ? " sel" : "");
      b.dataset.n = n + 1;
      b.textContent = q.o[oi].t;
      b.onclick = () => pick(oi, b);
      box.appendChild(b);
    });
  }
  let locked = false;
  function pick(oi, el) {
    if (locked) return; locked = true;
    state.answers[state.i] = oi;
    document.querySelectorAll(".opt").forEach((o) => o.classList.remove("sel"));
    el.classList.add("sel");
    setTimeout(() => {
      locked = false;
      if (state.i < N - 1) { state.i++; renderQ(); }
      else finish();
    }, 260);
  }
  $("#backBtn").addEventListener("click", () => { if (state.i > 0) { state.i--; renderQ(); } });
  document.addEventListener("keydown", (e) => {
    if (!$("#quiz").classList.contains("active")) return;
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= 4) { const b = document.querySelectorAll(".opt")[n - 1]; if (b) b.click(); }
    if (e.key === "Backspace" || e.key === "ArrowLeft") $("#backBtn").click();
  });

  function finish() {
    $("#bar").style.width = "100%";
    show("loading");
    const msgs = ["응답 패턴 분석 중…", "24개 성향 가중치 계산 중…", "심리 5축 프로필 구성 중…", "숨겨진 취향 탐지 중…"];
    let m = 0; $("#loadText").textContent = msgs[0];
    const iv = setInterval(() => { m = (m + 1) % msgs.length; $("#loadText").textContent = msgs[m]; }, 550);
    setTimeout(() => {
      clearInterval(iv);
      history.replaceState(null, "", "#r=" + encode(state.answers) + (state.nick ? "&n=" + encodeURIComponent(state.nick) : ""));
      renderResult(state.answers, state.nick, false);
    }, 2200);
  }

  /* ---------- 결과 ---------- */
  const T = (k) => TRAITS[k];
  const colorOf = (k) => SIDES[T(k).side].color;

  function gaugeSVG(v) {
    const r = 92, c = 2 * Math.PI * r;
    return `<svg viewBox="0 0 210 210">
      <defs><linearGradient id="gg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4f87"/><stop offset="1" stop-color="#a46bff"/></linearGradient></defs>
      <circle cx="105" cy="105" r="${r}" fill="none" stroke="#2e1d36" stroke-width="16"/>
      <circle id="gArc" cx="105" cy="105" r="${r}" fill="none" stroke="url(#gg)" stroke-width="16" stroke-linecap="round"
        stroke-dasharray="${c}" stroke-dashoffset="${c}" data-target="${c * (1 - v / 100)}"/>
    </svg>`;
  }

  function radarSVG(axes) {
    const W = 330, cx = W / 2, cy = 165, R = 112, n = axes.length;
    const pt = (i, f) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f];
    };
    let g = "";
    [0.25, 0.5, 0.75, 1].forEach((f) => {
      g += `<polygon points="${axes.map((_, i) => pt(i, f).join(",")).join(" ")}" fill="none" stroke="#3a2644" stroke-width="1"/>`;
    });
    axes.forEach((_, i) => { const [x, y] = pt(i, 1); g += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#3a2644"/>`; });
    const poly = axes.map((a, i) => pt(i, Math.max(0.04, a.v / 100)).join(",")).join(" ");
    g += `<polygon points="${poly}" fill="#ff4f8740" stroke="#ff4f87" stroke-width="2.5" stroke-linejoin="round"/>`;
    axes.forEach((a, i) => {
      const [x, y] = pt(i, Math.max(0.04, a.v / 100));
      g += `<circle cx="${x}" cy="${y}" r="4" fill="#fff"/>`;
      const [lx, ly] = pt(i, 1.2);
      g += `<text x="${lx}" y="${ly}" fill="#f4e9f2" font-size="13" font-weight="700" text-anchor="middle" dominant-baseline="middle">${a.name}</text>
            <text x="${lx}" y="${ly + 16}" fill="#ff7aa5" font-size="12" font-weight="800" text-anchor="middle" dominant-baseline="middle">${a.v}%</text>`;
    });
    return `<svg class="radar" viewBox="0 -12 ${W} 350">${g}</svg>`;
  }

  function roleText(r) {
    if (r.role.key === "D")
      return "주도권을 쥐고 흐름을 설계할 때 더 편안함을 느끼는 타입입니다. 당신에게 '이끈다'는 것은 단순한 힘이 아니라 상대의 반응을 읽고 책임지는 일이며, 그 과정에서 몰입과 만족을 얻습니다.";
    if (r.role.key === "S")
      return "신뢰하는 상대에게 결정과 통제를 맡길 때 해방감을 느끼는 타입입니다. 이는 수동성이 아니라 '맡기기로 선택하는' 능동적인 신뢰이며, 평소 책임이 많을수록 이 쉼의 가치가 커집니다.";
    return "상황과 상대에 따라 주도와 맡김을 모두 즐길 수 있는 타입입니다. 양쪽의 감각을 모두 이해하기에 상대의 입장을 읽는 능력이 뛰어나고, 관계 안에서 역할 유연성이 큰 강점이 됩니다.";
  }

  function summaryHTML(r, nick) {
    const p = r.pct, top = r.ranked.slice(0, 3);
    const axesSorted = [...r.axes].sort((a, b) => b.v - a.v);
    const hiA = axesSorted[0], loA = axesSorted[axesSorted.length - 1];
    const who = nick ? `${esc(nick)}님` : "당신";
    const out = [];
    out.push(`${who}의 변태력은 <b>${r.kink}%</b>, 등급은 <b>'${r.grade.name}'</b>입니다. ${r.grade.desc}`);
    out.push(`가장 두드러진 성향은 <b>${T(top[0]).name}(${p[top[0]]}%)</b>, 그 뒤를 <b>${T(top[1]).name}(${p[top[1]]}%)</b>와 <b>${T(top[2]).name}(${p[top[2]]}%)</b>가 잇고 있습니다. ` +
      `지배 계열 평균은 ${r.Dm}%, 복종 계열 평균은 ${r.Sm}%로 <b>${r.role.label}</b> 패턴을 보입니다.`);
    out.push(`심리 5축에서는 <b>'${hiA.name}'(${hiA.v}%)</b>이 가장 높고 <b>'${loA.name}'(${loA.v}%)</b>이 가장 낮습니다. ${hiA.hi} 반면 ${loA.lo}`);
    // 의외의 성향: 대표 성향과 반대 계열 중 가장 높은 것
    const mainSide = T(r.primary === "vanilla" ? top[0] : r.primary).side;
    const opp = mainSide === "D" ? SUB_SIDE : mainSide === "S" ? DOM_SIDE : null;
    if (opp) {
      const o = [...opp].sort((a, b) => p[b] - p[a])[0];
      if (p[o] >= 35)
        out.push(`의외의 포인트: 반대 계열인 <b>${T(o).name}</b>도 <b>${p[o]}%</b>로 꽤 높게 나타났습니다. 평소 모습과 다른 역할에서도 즐거움을 느낄 수 있는 '숨은 스위치' 기질이 있다는 뜻이에요.`);
    }
    if (p.vanilla >= 55)
      out.push(`바닐라 지수가 ${p.vanilla}%로 높은 편입니다. 특정 성향이 있더라도 실제로는 강한 자극보다 다정하고 편안한 교감을 우선하는 경향이 큽니다.`);
    else if (p.vanilla <= 20)
      out.push(`바닐라 지수는 ${p.vanilla}%에 불과합니다. '평범한 것'만으로는 채워지지 않는 부분이 분명히 있는 타입이에요. 그만큼 소통과 합의가 더 중요합니다.`);
    return out.map((s) => `<p>${s}</p>`).join("");
  }

  function matchHTML(r) {
    const score = {}, why = {};
    r.ranked.slice(0, 3).forEach((k, idx) => {
      T(k).m.forEach((m) => {
        score[m] = (score[m] || 0) + (3 - idx);
        (why[m] = why[m] || []).push(T(k).name);
      });
    });
    const best = Object.keys(score).sort((a, b) => score[b] - score[a]).slice(0, 3);
    return best.map((k) => `
      <div class="axis-item">
        <div class="top"><span>${T(k).icon} ${T(k).name}</span><span style="color:${colorOf(k)}">${"♥".repeat(Math.min(3, score[k] >= 5 ? 3 : score[k] >= 3 ? 2 : 1))}</span></div>
        <p>당신의 <b>${[...new Set(why[k])].join(" · ")}</b> 성향과 잘 맞물립니다. ${T(k).d.split(".")[0]}.</p>
      </div>`).join("");
  }

  function barsHTML(r, mode) {
    const p = r.pct;
    const bar = (k) => `<div class="tbar${r.ranked.slice(0, 3).includes(k) ? " hl" : ""}" data-dex="${k}">
        <span class="nm">${T(k).icon} ${T(k).name}</span>
        <div class="track"><div class="fill" style="background:${colorOf(k)}" data-w="${p[k]}"></div></div>
        <span class="pv" style="color:${colorOf(k)}">${p[k]}%</span></div>`;
    if (mode === "rank") return Object.keys(p).sort((a, b) => p[b] - p[a]).map(bar).join("");
    return Object.keys(SIDES).map((s) => {
      const ks = Object.keys(TRAITS).filter((k) => T(k).side === s);
      return `<div class="group-title"><i style="background:${SIDES[s].color}"></i>${SIDES[s].name}</div>` + ks.map(bar).join("");
    }).join("");
  }

  function dexHTML(r) {
    const filters = [["all", "전체"], ...Object.keys(SIDES).map((s) => [s, SIDES[s].name])];
    return `<div class="dex-filter">${filters.map(([k, n], i) => `<button data-f="${k}" class="${i ? "" : "on"}">${n}</button>`).join("")}</div>` +
      Object.keys(TRAITS).map((k) => {
        const t = T(k);
        return `<details class="dex" data-side="${t.side}" id="dex-${k}">
          <summary><span class="ic">${t.icon}</span><span class="t"><b>${t.name}</b><small>${t.en} · ${SIDES[t.side].name}</small></span>
          ${r ? `<span class="mine" style="color:${colorOf(k)}">${r.pct[k]}%</span>` : ""}</summary>
          <div class="body">
            <h4>어떤 성향인가요?</h4><p>${t.d}</p>
            <h4>심리학적 해석</h4><p>${t.p}</p>
            <h4>잘 맞는 성향</h4><div class="mini-chips">${t.m.map((m) => `<span class="chip">${T(m).icon} ${T(m).name}</span>`).join("")}</div>
            <h4>건강하게 즐기려면</h4><p>${t.c}</p>
          </div></details>`;
      }).join("");
  }
  function bindDex(root) {
    root.querySelectorAll(".dex-filter button").forEach((b) => b.addEventListener("click", () => {
      root.querySelectorAll(".dex-filter button").forEach((x) => x.classList.toggle("on", x === b));
      root.querySelectorAll("details.dex").forEach((d) => (d.style.display = b.dataset.f === "all" || d.dataset.side === b.dataset.f ? "" : "none"));
    }));
  }

  function renderResult(ans, nick, shared) {
    const r = Score.compute(ans);
    const who = nick ? esc(nick) : (shared ? "익명" : "당신");
    const prim = T(r.primary);
    const url = shareUrl(ans, nick);
    const el = $("#result");

    el.innerHTML = `
      ${shared ? `<div class="shared-banner">🔗 <b>${who}</b>님이 공유한 결과입니다. 나는 몇 % 변태일까?
        <button class="btn primary" data-retake style="margin-top:10px">나도 테스트하기</button></div>` : ""}

      <div class="res-head">
        <div class="res-name">${who}${nick || shared ? "님" : ""}의 변태력</div>
        <div class="gauge">${gaugeSVG(r.kink)}<div class="val"><strong id="kNum">0<small>%</small></strong><span>100% 중</span></div></div>
        <div class="grade">${r.grade.emoji} ${r.grade.name}</div>
        <p class="grade-desc">${r.grade.desc}</p>
        <div class="primary-box">
          <div class="lbl">대표 성향</div>
          <div class="ptype">${prim.icon} ${prim.name}</div>
          <div class="pen">${prim.en} · ${r.pct[r.primary]}%</div>
          <div class="chips">${r.ranked.filter((k) => k !== r.primary).slice(0, 4).map((k) => `<span class="chip">${T(k).icon} ${T(k).name} ${r.pct[k]}%</span>`).join("")}</div>
        </div>
      </div>

      <h2 class="sec-title"><span class="num">01</span>지배 ↔ 복종 스펙트럼</h2>
      <p class="sec-sub">지배 계열 10종과 복종 계열 9종의 평균을 비교한 위치입니다.</p>
      <div class="card spectrum">
        <div class="spec-bar"><div class="spec-dot" style="left:${r.domRatio}%"></div></div>
        <div class="spec-lbl"><span>◀ 복종 (Sub)</span><span>스위치</span><span>지배 (Dom) ▶</span></div>
        <div class="spec-stat">
          <div><b style="color:var(--S)">${r.Sm}%</b><span>복종 계열 평균</span></div>
          <div><b style="color:var(--F)">${r.pct.switch}%</b><span>스위치 지수</span></div>
          <div><b style="color:var(--D)">${r.Dm}%</b><span>지배 계열 평균</span></div>
        </div>
        <p class="role-text"><b>${r.role.label}</b> — ${roleText(r)}</p>
      </div>

      <h2 class="sec-title"><span class="num">02</span>심리 5축 프로필</h2>
      <p class="sec-sub">성향 점수를 심리 동기 단위로 다시 묶은 분석입니다.</p>
      <div class="card">
        ${radarSVG(r.axes)}
        <div class="axis-list">${r.axes.map((a) => `<div class="axis-item"><div class="top"><span>${a.name}</span><span style="color:var(--accent)">${a.v}%</span></div><p>${a.v >= 50 ? a.hi : a.lo}</p></div>`).join("")}</div>
      </div>

      <h2 class="sec-title"><span class="num">03</span>나의 TOP 3 성향 상세</h2>
      <p class="sec-sub">가장 높게 나타난 세 가지 성향의 해석입니다.</p>
      ${r.ranked.slice(0, 3).map((k, i) => { const t = T(k); return `
        <div class="card top-card" style="--c:${colorOf(k)}">
          <div class="rank">TOP ${i + 1} · ${SIDES[t.side].name}</div>
          <h3>${t.icon} ${t.name} <em>${t.en}</em><span class="p">${r.pct[k]}%</span></h3>
          <div class="blk"><h4>어떤 성향인가요?</h4><p>${t.d}</p></div>
          <div class="blk"><h4>심리학적 해석</h4><p>${t.p}</p></div>
          <div class="blk"><h4>잘 맞는 성향</h4><div class="mini-chips">${t.m.map((m) => `<span class="chip">${T(m).icon} ${T(m).name}</span>`).join("")}</div></div>
          <div class="blk"><h4>건강하게 즐기려면</h4><p>${t.c}</p></div>
        </div>`; }).join("")}

      <h2 class="sec-title"><span class="num">04</span>전체 성향 분포</h2>
      <p class="sec-sub">모든 성향은 서로 독립적으로 계산됩니다. 합이 100%가 아니에요. (항목을 누르면 도감으로 이동)</p>
      <div class="card">
        <div class="sort-tabs"><button data-mode="group" class="on">계열별</button><button data-mode="rank">높은 순</button></div>
        <div id="bars">${barsHTML(r, "group")}</div>
      </div>

      <h2 class="sec-title"><span class="num">05</span>종합 해석</h2>
      <div class="card summary">${summaryHTML(r, nick)}</div>

      <h2 class="sec-title"><span class="num">06</span>궁합이 좋은 성향</h2>
      <p class="sec-sub">TOP 3 성향을 기준으로 가장 잘 맞물리는 상대 유형입니다.</p>
      <div class="card">${matchHTML(r)}</div>

      <h2 class="sec-title"><span class="num">07</span>결과 공유하기</h2>
      <p class="sec-sub">링크를 받은 사람은 이 결과지를 그대로 볼 수 있어요.</p>
      <div class="card">
        <div class="share-grid">
          <button class="btn s1" data-act="copy">🔗 링크 복사</button>
          <button class="btn s2" data-act="img">🖼️ 이미지 저장</button>
          <button class="btn s3" data-act="native">💬 카톡·메신저</button>
          <button class="btn s4" data-act="x">𝕏 트위터(X)</button>
        </div>
        <div class="share-url">${esc(url)}</div>
        ${location.protocol === "file:" ? `<p class="sec-sub" style="margin-top:8px">※ 지금은 내 컴퓨터 파일로 열려 있어서, 링크를 다른 사람이 열 수 없어요. 웹에 올리면(깃허브 페이지스·넷리파이 등) 공유 링크가 그대로 작동합니다.</p>` : ""}
      </div>

      <h2 class="sec-title"><span class="num">08</span>건강한 탐색을 위한 가이드</h2>
      <div class="card"><ul class="safe-list">
        <li><b>동의가 전부입니다.</b> 모든 행위는 성인 간 명확하고 자발적이며 언제든 철회 가능한 동의를 전제로 합니다.</li>
        <li><b>SSC & RACK.</b> 안전하고(Safe)·제정신으로(Sane)·합의된(Consensual) 원칙, 그리고 위험을 인지한 합의(Risk-Aware Consensual Kink)를 기억하세요.</li>
        <li><b>세이프워드.</b> '싫어'가 역할극의 일부가 될 수 있다면, 진짜 멈춤을 뜻하는 단어(예: 신호등 — 초록/노랑/빨강)를 따로 정하세요.</li>
        <li><b>사전 대화.</b> 하고 싶은 것 / 해볼 수 있는 것 / 절대 안 되는 것을 미리 나누세요.</li>
        <li><b>애프터케어.</b> 강한 감정·감각 뒤에는 정서적·신체적 회복 시간이 필요합니다. 끝난 뒤의 다정함까지가 한 세트예요.</li>
        <li><b>판타지 ≠ 현실.</b> 상상 속에서 좋은 것이 실제로는 싫을 수 있고, 그건 지극히 정상입니다.</li>
      </ul></div>

      <h2 class="sec-title"><span class="num">09</span>모든 성향 도감</h2>
      <p class="sec-sub">이 테스트가 측정하는 모든 성향과 나의 점수입니다. 눌러서 자세히 보세요.</p>
      <div id="dexRes">${dexHTML(r)}</div>

      <h2 class="sec-title"><span class="num">10</span>테스트 설계 & 해석 근거</h2>
      <div class="card">
        <p class="sec-sub" style="margin-bottom:8px">각 문항의 선택지는 하나의 성향이 아니라 <b>2~5개 성향에 서로 다른 가중치</b>를 나눠 주는 간접 투사형 구조입니다. 선택지 순서도 매번 섞이기 때문에, 문항만 보고 결과를 의도적으로 조작하기 어렵습니다. 성향별 점수는 해당 성향이 받을 수 있는 최대치 대비 비율로 계산되며, 변태력은 선택지의 강도와 취향의 선명도를 합산해 산출합니다.</p>
        ${REFERENCES.map((x) => `<div class="ref"><b>${x.t}</b><p>${x.s}</p></div>`).join("")}
      </div>

      <button class="btn primary big" data-retake>${shared ? "나도 테스트하기" : "다시 테스트하기"}</button>
      <p class="disclaimer">이 테스트는 오락 및 자기이해를 위한 것으로, 의학적·심리학적 진단을 대체하지 않습니다.<br/>모든 내용은 성인 간의 합의된 관계를 전제로 합니다. 만 19세 미만은 이용할 수 없습니다.</p>
    `;
    show("result");

    // 애니메이션
    requestAnimationFrame(() => setTimeout(() => {
      const arc = $("#gArc"), C0 = parseFloat(arc.getAttribute("stroke-dasharray"));
      el.querySelectorAll(".fill").forEach((f) => (f.style.width = f.dataset.w + "%"));
      const kn = $("#kNum"); const t0 = performance.now();
      const step = (t) => { const f = Math.min(1, (t - t0) / 1400); const e3 = 1 - Math.pow(1 - f, 3); kn.innerHTML = Math.round(r.kink * e3) + "<small>%</small>"; arc.setAttribute("stroke-dashoffset", C0 * (1 - (r.kink / 100) * e3)); if (f < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }, 60));

    // 정렬 탭
    el.querySelectorAll(".sort-tabs button").forEach((b) => b.addEventListener("click", () => {
      el.querySelectorAll(".sort-tabs button").forEach((x) => x.classList.toggle("on", x === b));
      $("#bars").innerHTML = barsHTML(r, b.dataset.mode);
      requestAnimationFrame(() => setTimeout(() => $("#bars").querySelectorAll(".fill").forEach((f) => (f.style.width = f.dataset.w + "%")), 30));
    }));
    // 바 → 도감
    el.onclick = (e) => {
      const tb = e.target.closest("[data-dex]");
      if (tb) { const d = $("#dex-" + tb.dataset.dex); d.style.display = ""; d.open = true; d.scrollIntoView({ behavior: "smooth", block: "center" }); }
      const act = e.target.closest("[data-act]");
      if (act) doShare(act.dataset.act, r, nick, url, shared);
    };
    bindDex($("#dexRes"));
  }

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-retake]")) {
      history.replaceState(null, "", location.pathname + location.search);
      $("#adult").checked = false; $("#startBtn").disabled = true;
      show("intro");
    }
  });

  /* ---------- 공유 ---------- */
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy"); ta.remove(); return ok;
    }
  }
  async function doShare(kind, r, nick, url, shared) {
    const who = nick || (shared ? "익명" : "나");
    const text = `${who}의 변태력은 ${r.kink}%! [${r.grade.name}] 대표 성향: ${T(r.primary).name} — 너는 몇 %야?`;
    if (kind === "copy") { (await copy(url)) ? toast("결과 링크가 복사됐어요") : prompt("아래 링크를 복사하세요", url); }
    if (kind === "x") window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, "_blank");
    if (kind === "native") {
      if (navigator.share) { try { await navigator.share({ title: "변태력 테스트", text, url }); } catch {} }
      else { (await copy(text + "\n" + url)) ? toast("복사 완료! 카톡에 붙여넣기 하세요") : prompt("복사하세요", url); }
    }
    if (kind === "img") saveImage(r, nick || (shared ? "익명" : ""));
  }

  function saveImage(r, nick) {
    const W = 1080, H = 1500, c = document.createElement("canvas");
    c.width = W; c.height = H;
    const x = c.getContext("2d");
    const F = (w, s) => `${w} ${s}px "Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
    const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, "#2c1534"); bg.addColorStop(1, "#120a14");
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    const glow = x.createRadialGradient(W / 2, 260, 10, W / 2, 260, 520); glow.addColorStop(0, "#ff4f8744"); glow.addColorStop(1, "#ff4f8700");
    x.fillStyle = glow; x.fillRect(0, 0, W, H);
    x.textAlign = "center";
    x.fillStyle = "#ff4f87"; x.font = F(800, 30); x.fillText("변태력 테스트 결과", W / 2, 90);
    x.fillStyle = "#b9a3b8"; x.font = F(500, 34); x.fillText(`${nick ? nick + "님" : "나"}의 변태력`, W / 2, 150);
    // 게이지
    const cx = W / 2, cy = 360, R = 170;
    x.lineWidth = 30; x.lineCap = "round";
    x.strokeStyle = "#2e1d36"; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.stroke();
    const gg = x.createLinearGradient(cx - R, cy - R, cx + R, cy + R); gg.addColorStop(0, "#ff4f87"); gg.addColorStop(1, "#a46bff");
    x.strokeStyle = gg; x.beginPath(); x.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * r.kink) / 100); x.stroke();
    x.fillStyle = "#fff"; x.font = F(900, 120); x.fillText(r.kink + "%", cx, cy + 40);
    x.font = F(900, 54); x.fillText(`${r.grade.emoji} ${r.grade.name}`, W / 2, 630);
    // 대표 성향
    x.fillStyle = "#b9a3b8"; x.font = F(500, 28); x.fillText("대표 성향", W / 2, 710);
    x.fillStyle = "#fff"; x.font = F(900, 60); x.fillText(`${T(r.primary).icon} ${T(r.primary).name}`, W / 2, 780);
    x.fillStyle = "#b9a3b8"; x.font = F(500, 28); x.fillText(`${r.role.label}  ·  지배 ${r.Dm}%  /  복종 ${r.Sm}%`, W / 2, 830);
    // TOP 바
    const list = Object.keys(r.pct).filter((k) => k !== "vanilla").sort((a, b) => r.pct[b] - r.pct[a]).slice(0, 8);
    let y = 900;
    x.textAlign = "left";
    list.forEach((k) => {
      x.fillStyle = "#f4e9f2"; x.font = F(700, 30); x.fillText(`${T(k).icon} ${T(k).name}`, 90, y + 26);
      x.fillStyle = "#2e1d36"; roundRect(x, 420, y + 4, 470, 26, 13); x.fill();
      x.fillStyle = colorOf(k); roundRect(x, 420, y + 4, Math.max(26, 470 * r.pct[k] / 100), 26, 13); x.fill();
      x.textAlign = "right"; x.font = F(800, 30); x.fillText(r.pct[k] + "%", 990, y + 28); x.textAlign = "left";
      y += 60;
    });
    x.textAlign = "center"; x.fillStyle = "#7b687c"; x.font = F(500, 24);
    x.fillText("나는 몇 % 변태일까? — 변태력 테스트 (19+)", W / 2, H - 50);
    c.toBlob((b) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b); a.download = `변태력_${r.kink}%.png`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      toast("결과 이미지를 저장했어요");
    });
  }
  function roundRect(x, X, Y, w, h, r) {
    x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r);
    x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
  }

  /* ---------- 공유 링크로 진입 ---------- */
  function boot() {
    const h = new URLSearchParams(location.hash.slice(1));
    const ans = h.get("r") ? decode(h.get("r")) : null;
    if (ans && ans.every((a, i) => QUESTIONS[i].o[a])) {
      const n = (h.get("n") || "").slice(0, 12);
      const mine = state.answers.every((a, i) => a === ans[i]);
      renderResult(ans, n, !mine);
    } else show("intro");
  }
  window.addEventListener("hashchange", () => { if (location.hash.startsWith("#r=")) boot(); });
  boot();
})();
