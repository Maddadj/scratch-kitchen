/* Scratch Kitchen: app logic. Data lives in data.js (recipes, lessons) and photos.js (dish photos and credits). */
(function () {
  "use strict";
  const D = window.MISE_DATA, P = window.MISE_PHOTOS || {}, LP = window.MISE_LESSON_PHOTOS || {}, H = window.MISE_HERO || null;
  const { S, CU, GROUPS, T, R, WEEKS } = D;
  const K = D.K || {};
  const KC = { breakfast: "#f59f00", soups: "#c2410c", salads: "#2f9e44", pasta: "#e8590c", rice: "#a87b2f", seafood: "#1c7ed6", poultry: "#d9480f", meat: "#a61e4d", veg: "#37b24d", street: "#7048e8", sauces: "#5f3dc4", baking: "#b08968", dessert: "#e0457b" };
  const GROUP_SUB = [
    "Habits, seasoning and hand skills every recipe assumes.",
    "Dry heat, wet heat and hot oil: controlling browning, moisture and doneness.",
    "The French sauce system, demi-glace, and what holds a sauce together.",
    "Pasta, rice, beans and high-heat cooking from Italy to Asia.",
    "Doughs, batters, sugar and chocolate: the craft behind breads, pastry and desserts."
  ];
  const LV = ["", "Easy", "Intermediate", "Project"];
  const TABS = ["learn", "cook", "cuisines", "path"];
  const $ = (s) => document.querySelector(s);
  const byId = (a, id) => a.find((x) => x.id === id);
  const yt = (q) => "https://www.youtube.com/results?search_query=" + encodeURIComponent(q);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- saved state (same key as earlier versions, so progress carries over) ---------- */
  let store = { done: {}, fav: {} };
  let prefs = { motion: "on" };
  try { Object.assign(store, JSON.parse(localStorage.getItem("mise.v1") || "{}")); } catch (e) {}
  try { Object.assign(prefs, JSON.parse(localStorage.getItem("mise.prefs") || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem("mise.v1", JSON.stringify(store)); localStorage.setItem("mise.prefs", JSON.stringify(prefs)); } catch (e) {} };
  const applyMotion = () => { document.documentElement.dataset.motion = prefs.motion === "off" ? "off" : "on"; };
  applyMotion();

  const st = { tab: "learn", cu: "all", ty: "all", q: "", open: null, cookId: null, step: 0 };

  /* ---------- building blocks ---------- */
  const photo = (r, cls = "") => {
    const p = P[r.id], c = CU[r.cu].c;
    const ini = r.n.replace(/[^A-Za-zÀ-ÿ ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("");
    return `<div class="ph ${cls}" style="--c:${c}"><span class="ini" aria-hidden="true">${esc(ini)}</span>${p ? `<img src="${p.f}" alt="${esc(r.n)}, finished dish" loading="lazy" decoding="async">` : ""}</div>`;
  };
  const lphoto = (t) => {
    const p = LP[t.id], c = "#c9a45c";
    const ini = t.n.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("");
    return `<div class="ph" style="--c:${c}"><span class="ini" aria-hidden="true">${esc(ini)}</span>${p ? `<img src="${p.f}" alt="${esc(t.n)}" loading="lazy" decoding="async">` : ""}</div>`;
  };
  const badge = (id, kind) => store.done[id] ? `<span class="badge ok">${kind === "t" ? "Learned" : "Cooked"} ✓</span>` : store.fav[id] ? `<span class="badge">Saved</span>` : "";
  const rCard = (r, i = 0) => `<button class="card" data-open="r:${r.id}" style="--i:${Math.min(i, 8)}"><div style="position:relative">${badge(r.id, "r")}${photo(r)}</div><div class="bd"><div class="meta"><span class="cu" style="--c:${CU[r.cu].c}">${CU[r.cu].n}</span>${r.d ? "<span>Dessert</span>" : ""}</div><h3>${esc(r.n)}</h3><p>${esc(r.b)}</p><div class="meta"><span>${r.t}</span><span>·</span><span>${r.nu ? r.nu[0] + " cal" : LV[r.lv]}</span></div></div></button>`;
  const tCard = (t) => { return `<button class="tcard" data-open="t:${t.id}">${lphoto(t)}<div><h3>${esc(t.n)} ${store.done[t.id] ? '<span class="done-dot" aria-label="learned">✓</span>' : ""}</h3><p>${esc(t.why)}</p><div class="meta" style="margin-top:4px"><span>${t.t}</span></div></div></button>`; };
  const hit = (txt) => !st.q || txt.toLowerCase().includes(st.q.toLowerCase());
  const recipeText = (r) => [r.n, r.b, CU[r.cu].n, (r.k || []).map((k) => K[k]).join(" "), r.d ? "dessert sweet" : "", r.ing.join(" "), r.te.map((i) => byId(T, i).n).join(" ")].join(" ");
  /* The first photo people see: rotate daily through a hand-picked set of the best-looking dishes. */
  const FEATURED = ["ratatouille", "paella", "shakshuka", "padthai", "cacio", "tiramisu", "tagine", "gambas", "baklava", "brulee", "carbonara", "greek", "basque", "coq", "hummus", "mapo", "souvlaki", "pannacotta"];
  const todayPick = () => { const n = Math.floor(Date.now() / 864e5); return byId(R, FEATURED[n % FEATURED.length]) || R[0]; };

  /* ---------- views ---------- */
  function renderLearn() {
    const pick = todayPick(), cooked = R.filter((r) => store.done[r.id]).length;
    $("#learnTop").innerHTML = `
      <div class="hero" style="--i:0"><canvas id="heroFx" aria-hidden="true"></canvas><div class="mark"><span class="rule"></span><div class="word">Scratch<br>Kitchen</div><div class="sub">Recipes &amp; technique</div><div class="est">${R.length} classic dishes · ${T.length} techniques</div><span class="rule"></span></div></div>
      <div class="ticker" style="--i:1" aria-hidden="true"><div>${[...R, ...R].map((r) => `<span>${esc(r.n)}</span>`).join("")}</div></div>
      <div class="quick" style="--i:1"><a class="btn primary" href="#path">Start the ${WEEKS.length}-week path</a><a class="btn" href="#cook">Browse recipes</a><div class="stats"><div><b data-n="${R.length}">${R.length}</b>recipes</div><div><b data-n="${T.length}">${T.length}</b>lessons</div><div><b data-n="${cooked}">${cooked}</b>cooked</div></div></div>
      <div style="--i:2"><div class="sec-h"><div><h2>Today's pick</h2><p>A new dish every day.</p></div></div>
        <button class="card" data-open="r:${pick.id}" style="max-width:none"><div style="position:relative">${badge(pick.id, "r")}${photo(pick)}</div><div class="bd"><div class="meta"><span class="cu" style="--c:${CU[pick.cu].c}">${CU[pick.cu].n}</span><span>${pick.t}</span><span>·</span><span>${LV[pick.lv]}</span></div><h3 style="font-size:22px">${esc(pick.n)}</h3><p>${esc(pick.b)}</p></div></button></div>
      <div style="--i:3"><div class="sec-h"><div><h2>Browse by category</h2><p>${Object.keys(CU).length} cuisines, ${Object.keys(K).length} kinds of food.</p></div><a class="more" href="#cook">All recipes</a></div>
        <div class="rail">${Object.entries(K).map(([k, n]) => `<button class="cat" data-ty="${k}" data-go="1" style="--c:${KC[k]}"><b>${n}</b><span>${R.filter((r) => (r.k || []).includes(k)).length} recipes</span></button>`).join("")}</div>
        <div class="rail" style="margin-top:10px">${Object.entries(CU).map(([k, c]) => `<button class="cat cat-cu" data-cu="${k}" data-go="1" style="--c:${c.c}"><b>${c.n}</b><span>${R.filter((r) => r.cu === k).length} recipes</span></button>`).join("")}</div></div>
      <div style="--i:4"><div class="sec-h"><div><h2>Numbers worth memorizing</h2></div></div>
        <div class="rail">${[["3 : 1", "oil to acid in a vinaigrette"], ["1 : 1", "fat to flour by weight in a roux"], ["165°F", "chicken, safe internal temp"], ["130°F", "beef, medium-rare"], ["325°F", "oven for a slow braise"], ["340°F", "sugar turns to amber caramel"]].map(([a, b]) => `<div class="ratio"><b>${a}</b>${b}</div>`).join("")}</div></div>`;
    heroFx(); countUp();
    /* Dish-name strip: a steady, slow 35 pixels per second however many recipes there are. */
    requestAnimationFrame(() => { const tk = document.querySelector(".ticker div"); if (tk) tk.style.setProperty("--dur", Math.max(60, Math.round(tk.scrollWidth / 2 / 35)) + "s"); });
    const ts = T;
    $("#learnList").innerHTML = GROUPS.map((g, i) => {
      const l = ts.filter((t) => t.g === i);
      return l.length ? `<div class="sec-h"><div><h2>${g}</h2><p>${GROUP_SUB[i]}</p></div></div><div class="tgrid">${l.map(tCard).join("")}</div>` : "";
    }).join("");
  }

  /* Opening background, drawn in code: candlelight glows, engraved gold rings that turn slowly, and rising steam. */
  const still = () => prefs.motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  let fxStop = null;
  function heroFx() {
    if (fxStop) fxStop();
    const c = $("#heroFx"); if (!c) return;
    const x = c.getContext("2d"); let W = 0, Hh = 0, raf = 0, on = true, last = 0;
    const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(7919);
    const orbs = Array.from({ length: 16 }, () => ({ x: rnd(), y: rnd(), r: 0.05 + rnd() * 0.11, v: 0.006 + rnd() * 0.012, p: rnd() * 6.28, a: 0.07 + rnd() * 0.13, w: rnd() > 0.6 }));
    const size = () => { const d = Math.min(devicePixelRatio || 1, 2), b = c.getBoundingClientRect(); W = Math.max(1, b.width); Hh = Math.max(1, b.height); c.width = W * d; c.height = Hh * d; x.setTransform(d, 0, 0, d, 0, 0); };
    const draw = (t) => {
      const g = x.createRadialGradient(W / 2, Hh * 0.52, 0, W / 2, Hh * 0.52, Math.max(W, Hh) * 0.75);
      g.addColorStop(0, "#3a2416"); g.addColorStop(0.55, "#1d140e"); g.addColorStop(1, "#0d0a08");
      x.globalCompositeOperation = "source-over"; x.fillStyle = g; x.fillRect(0, 0, W, Hh);
      x.globalCompositeOperation = "lighter";
      for (const o of orbs) {
        const oy = (((o.y - t * o.v) % 1.2) + 1.2) % 1.2 - 0.1, ox = o.x + Math.sin(t * 0.25 + o.p) * 0.03, r = o.r * Math.max(W, Hh) * 0.5, a = o.a * (0.75 + 0.25 * Math.sin(t * 1.3 + o.p));
        const b = x.createRadialGradient(ox * W, oy * Hh, 0, ox * W, oy * Hh, r);
        b.addColorStop(0, o.w ? `rgba(255,214,150,${a})` : `rgba(255,150,70,${a})`); b.addColorStop(1, "rgba(255,150,70,0)");
        x.fillStyle = b; x.beginPath(); x.arc(ox * W, oy * Hh, r, 0, 6.2832); x.fill();
      }
      const R0 = Math.min(W, Hh) * 0.5; x.lineWidth = 1;
      for (let j = 0; j < 7; j++) {
        const base = R0 * (0.66 + j * 0.075), ph = j * 0.52 + t * 0.07 * (j % 2 ? 1 : -1), k = j % 2 ? 16 : 12;
        x.strokeStyle = `rgba(214,176,104,${0.3 - j * 0.03})`; x.beginPath();
        for (let i = 0; i <= 240; i++) { const th = (i / 240) * 6.2832, rr = base * (1 + 0.045 * Math.sin(k * th + ph)); const px = W / 2 + Math.cos(th + ph * 0.2) * rr, py = Hh * 0.5 + Math.sin(th + ph * 0.2) * rr; i ? x.lineTo(px, py) : x.moveTo(px, py); }
        x.stroke();
      }
      x.lineCap = "round";
      for (let s = 0; s < 3; s++) {
        const sx = W * (0.3 + s * 0.2);
        for (const [lw, al] of [[26, 0.018], [14, 0.028], [5, 0.04]]) {
          x.strokeStyle = `rgba(255,244,228,${al})`; x.lineWidth = lw; x.beginPath();
          for (let i = 0; i <= 24; i++) { const f = i / 24, py = Hh * (1.05 - f * 0.95), px = sx + Math.sin(f * 5 + t * 0.6 + s * 2.1) * (10 + f * 34) + Math.sin(t * 0.23 + s) * 12; i ? x.lineTo(px, py) : x.moveTo(px, py); }
          x.stroke();
        }
      }
    };
    const loop = (ms) => { if (!on) return; raf = requestAnimationFrame(loop); if (ms - last < 33) return; last = ms; draw(ms / 1000); };
    size(); draw(still() ? 4 : performance.now() / 1000);
    const onRes = () => { size(); draw(still() ? 4 : performance.now() / 1000); };
    addEventListener("resize", onRes);
    let io = null;
    if (!still()) {
      raf = requestAnimationFrame(loop);
      io = new IntersectionObserver(([e]) => { const vis = e.isIntersecting && !document.hidden; if (vis && !on) { on = true; raf = requestAnimationFrame(loop); } else if (!vis) { on = false; cancelAnimationFrame(raf); } });
      io.observe(c);
    }
    fxStop = () => { on = false; cancelAnimationFrame(raf); removeEventListener("resize", onRes); io && io.disconnect(); fxStop = null; };
  }
  let counted = false;
  function countUp() {
    if (counted || still()) return; counted = true;
    const els = [...document.querySelectorAll(".stats b[data-n]")], t0 = performance.now();
    const step = (now) => { const f = Math.min(1, (now - t0) / 1100), e = 1 - Math.pow(1 - f, 3); els.forEach((el) => (el.textContent = Math.round(+el.dataset.n * e))); if (f < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  function renderCook() {
    if (st.cu === "dessert") { st.cu = "all"; st.ty = "dessert"; }
    $("#chips").innerHTML = [["all", "All cuisines", "#191b26"], ...Object.entries(CU).map(([k, v]) => [k, v.n, v.c])]
      .map(([k, n, c]) => `<button class="chip" data-cu="${k}" aria-pressed="${st.cu === k}" style="--c:${c}">${k === "all" ? "" : "<i></i>"}${n}</button>`).join("");
    $("#types").innerHTML = [["all", "All types"], ...Object.entries(K)]
      .map(([k, n]) => `<button class="chip" data-ty="${k}" aria-pressed="${st.ty === k}" style="--c:${KC[k] || "#191b26"}">${k === "all" ? "" : "<i></i>"}${n}</button>`).join("");
    const rs = R.filter((r) => (st.cu === "all" || r.cu === st.cu) && (st.ty === "all" || (r.k || []).includes(st.ty)) && hit(recipeText(r)));
    $("#count").textContent = `${rs.length} recipe${rs.length === 1 ? "" : "s"}${st.ty !== "all" ? " · " + K[st.ty] : ""}${st.cu !== "all" ? " · " + CU[st.cu].n : ""}${st.q ? ` matching “${st.q}”` : ""}`;
    const list = $("#list");
    list.classList.remove("enter"); void list.offsetWidth; list.classList.add("enter");
    list.innerHTML = rs.map(rCard).join("") || '<p class="empty">No recipes match. Clear the search or choose All cuisines and All types.</p>';
  }

  function renderCuisines() {
    $("#cuList").innerHTML = Object.entries(CU).map(([k, c]) => {
      const rs = R.filter((r) => r.cu === k), start = byId(R, c.start);
      return `<div class="cucard" style="--c:${c.c}"><div class="cuhead"><b>${c.n}</b></div><div class="bd"><div class="meta"><span class="cu" style="--c:${c.c}">${rs.length} recipes</span></div><h3>${c.n}</h3><p>${c.idea}</p><p><b>Pantry:</b> ${c.pantry}</p><div class="btns" style="margin-top:4px"><button class="btn primary" data-cu="${k}" data-go="1">See all ${c.n}</button><button class="btn ghost" data-open="r:${c.start}">Start with ${esc(start.n)}</button></div>${c.src.length ? `<div class="meta">Top-rated lists: ${c.src.map((s) => `<a href="${S[s][1]}" target="_blank" rel="noopener">${esc(S[s][0].split(":")[0])}</a>`).join(", ")}</div>` : ""}</div></div>`;
    }).join("");
  }

  function renderPath() {
    const all = WEEKS.flatMap((w) => [...w[1], ...w[2]]), n = all.filter((i) => store.done[i]).length, pct = n / all.length;
    const C = 2 * Math.PI * 42;
    $("#ringBox").innerHTML = `<div class="ringwrap"><div class="ring"><svg viewBox="0 0 100 100"><circle class="tr" cx="50" cy="50" r="42"/><circle class="fg" cx="50" cy="50" r="42" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}"/></svg><b>${Math.round(pct * 100)}%</b></div><div><h3 style="font-size:20px">${n} of ${all.length} done</h3><p style="margin:4px 0 0;color:var(--muted)">${n === all.length ? "Path complete. Chef's whites earned." : n ? "Keep going: open the next unticked item below." : "Start with Week 1: mise en place and knife skills."}</p></div></div>`;
    const row = (k, x, l) => `<li><button class="row${store.done[x.id] ? " done" : ""}" data-open="${k}:${x.id}"><span class="box">${store.done[x.id] ? "✓" : ""}</span><span>${esc(x.n)}</span><small>${l} · ${x.t}</small></button></li>`;
    $("#weeks").innerHTML = WEEKS.map((w) => `<div class="week"><h3>${w[0]}</h3><ul>${w[1].map((i) => row("t", byId(T, i), "Lesson")).join("")}${w[2].map((i) => row("r", byId(R, i), "Cook")).join("")}</ul></div>`).join("");
    const f = R.filter((r) => store.fav[r.id]);
    $("#favs").innerHTML = f.map(rCard).join("") || '<p class="empty">Nothing saved yet. Tap the heart on any recipe.</p>';
    $("#settings").innerHTML = `
      <div class="setrow"><div><b>Animations</b><small>Turn off to remove all motion. Your phone's Reduce Motion setting is always respected.</small></div><div class="seg" role="group" aria-label="Animations"><button data-motion="on" aria-pressed="${prefs.motion !== "off"}">On</button><button data-motion="off" aria-pressed="${prefs.motion === "off"}">Off</button></div></div>
      <div class="setrow"><div><b>Reset progress</b><small>Clears cooked, learned and saved marks on this device.</small></div><button class="btn ghost" id="resetBtn">${st.confirmReset ? "Tap again to confirm" : "Reset"}</button></div>`;
    const cl = (n, p) => `<li>${esc(n)}: <a href="${p.page}" target="_blank" rel="noopener">${esc(p.by || "Wikimedia Commons")}</a>, ${esc(p.lic)}</li>`;
    $("#creditList").innerHTML = (H ? cl("Opening screen", H) : "") + R.filter((r) => P[r.id]).map((r) => cl(r.n, P[r.id])).join("") + T.filter((t) => LP[t.id]).map((t) => cl("Lesson: " + t.n, LP[t.id])).join("");
  }

  function render() {
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("on", v.id === "v-" + st.tab));
    document.querySelectorAll(".tabs a").forEach((a) => a.getAttribute("href") === "#" + st.tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
    if (st.tab === "learn") renderLearn();
    if (st.tab === "cook") renderCook();
    if (st.tab === "cuisines") renderCuisines();
    if (st.tab === "path") renderPath();
    wireImages(document);
  }

  /* Gentle photo reveal: fade and un-blur each photo once it has loaded. */
  function wireImages(root) {
    root.querySelectorAll(".ph img:not([data-w]), .hero img:not([data-w])").forEach((img) => {
      img.dataset.w = 1;
      const show = () => img.classList.add("in");
      if (img.complete && img.naturalWidth) requestAnimationFrame(show);
      else { img.addEventListener("load", show, { once: true }); img.addEventListener("error", () => img.remove(), { once: true }); }
    });
  }

  /* ---------- recipe and lesson sheet ---------- */
  const sheet = $("#sheet");
  function openSheet(key, keepScroll) {
    const [k, id] = key.split(":"), x = byId(k === "t" ? T : R, id);
    if (!x) return;
    st.open = key;
    const done = !!store.done[id];
    const favBtn = $("#shFav");
    favBtn.hidden = k !== "r";
    favBtn.setAttribute("aria-pressed", String(!!store.fav[id]));
    favBtn.setAttribute("aria-label", store.fav[id] ? "Remove from saved" : "Save recipe");
    const links = `<div class="links"><a class="btn primary" href="${yt(x.q)}" target="_blank" rel="noopener">▶ Watch how-to videos</a>${x.src.map((s) => `<a class="btn" href="${S[s][1]}" target="_blank" rel="noopener">${esc(S[s][0])}</a>`).join("")}</div>`;
    if (k === "r") {
      const p = P[id];
      $("#shInner").innerHTML = `<div class="shero">${photo(x)}<div class="tt"><h2 id="shTitle">${esc(x.n)}</h2><div class="meta"><span class="pill">${CU[x.cu].n}</span><span class="pill">${x.t}</span><span class="pill">${LV[x.lv]}</span><span class="pill">Serves ${x.sv}</span></div></div></div>
        <div class="sbody">${p ? `<div class="credit">Photo: <a href="${p.page}" target="_blank" rel="noopener">${esc(p.by || "Wikimedia Commons")}</a>, ${esc(p.lic)}. A typical version of the dish.</div>` : ""}
          <p class="lead" style="margin-top:12px">${esc(x.b)}</p>${links}
          <h3>Ingredients</h3><ul class="ing">${x.ing.map((s, i) => `<li><label><input type="checkbox" id="ing-${id}-${i}"><span>${esc(s)}</span></label></li>`).join("")}</ul>
          <h3>Method</h3><ol class="steps">${x.st.map((s) => `<li><span>${esc(s)}</span></li>`).join("")}</ol>
          ${x.nu ? `<h3>Nutrition per serving</h3><div class="nutri"><div><b>${x.nu[0]}</b>calories</div><div><b>${x.nu[1]} g</b>protein</div><div><b>${x.nu[2]} g</b>carbs</div><div><b>${x.nu[3]} g</b>fat</div></div><div class="credit">Estimate for 1 of ${x.sv} servings${x.nu[4] ? ", " + esc(x.nu[4]) : ""}. Actual values vary with ingredients and portion size.</div>` : ""}
          ${x.te.length ? `<h3>Techniques in this dish</h3><div class="links" style="margin-top:0">${x.te.map((t) => `<button class="btn" data-open="t:${t}">${esc(byId(T, t).n)}</button>`).join("")}</div>` : ""}</div>`;
      $("#shDock").innerHTML = `<button class="btn primary" data-cookmode="${id}">Start cooking</button><button class="btn ${done ? "on" : ""}" data-done="${id}">${done ? "Cooked ✓" : "Mark cooked"}</button>`;
    } else {
      const lp = LP[id];
      $("#shInner").innerHTML = (lp ? `<div class="shero">${lphoto(x)}<div class="tt"><h2 id="shTitle">${esc(x.n)}</h2><div class="meta"><span class="pill">${GROUPS[x.g]}</span><span class="pill">${x.t}</span></div></div></div>` : `<div class="theader"><div class="meta"><span class="pill">${GROUPS[x.g]}</span><span class="pill">${x.t}</span></div><h2 id="shTitle" style="margin-top:10px">${esc(x.n)}</h2></div>`) + `
        <div class="sbody">${lp ? `<div class="credit">Photo: <a href="${lp.page}" target="_blank" rel="noopener">${esc(lp.by)}</a>, ${esc(lp.lic)}.</div>` : ""}<p class="lead" style="margin-top:12px">${esc(x.why)}</p><h3>Lesson video</h3><video class="lvid" controls playsinline preload="none" poster="video/${id}.jpg" src="video/${id}.mp4" aria-label="${esc(x.n)} lesson video, silent with on-screen text"></video>${links.replace("▶ Watch how-to videos", "More how-to videos").replace('class="btn primary"', 'class="btn"')}
          <h3>How to do it</h3><ol class="steps">${x.steps.map((s) => `<li><span>${esc(s)}</span></li>`).join("")}</ol>
          <h3>Most common mistake</h3><p class="callout">${esc(x.miss)}</p>
          <h3>Practice with</h3><div class="tgrid">${x.pr.map((r) => { const rr = byId(R, r); return `<button class="tcard" data-open="r:${r}">${photo(rr)}<div><h3>${esc(rr.n)}</h3><p>${esc(rr.b)}</p></div></button>`; }).join("")}</div></div>`;
      $("#shDock").innerHTML = `<button class="btn ${done ? "on" : "primary"}" data-done="${id}">${done ? "Learned ✓" : "Mark as learned"}</button>`;
    }
    wireImages(sheet);
    if (!sheet.classList.contains("open")) { sheet.classList.add("open"); document.body.style.overflow = "hidden"; }
    if (!keepScroll) sheet.scrollTop = 0;
    setTimeout(() => $("#shBack").focus({ preventScroll: true }), 50);
  }
  function closeSheet() { document.querySelectorAll("video").forEach((v) => v.pause()); st.open = null; sheet.classList.remove("open"); document.body.style.overflow = ""; render(); snap(); }

  /* ---------- cook mode ---------- */
  const cm = $("#cook");
  let wake = null;
  function openCook(id, step = 0) {
    const r = byId(R, id); if (!r) return;
    st.cookId = id; st.step = Math.max(0, Math.min(step, r.st.length - 1));
    $("#cmName").textContent = r.n;
    cm.classList.add("open");
    drawCook();
    try { navigator.wakeLock?.request("screen").then((w) => (wake = w)).catch(() => {}); } catch (e) {}
    snap();
  }
  function drawCook() {
    const r = byId(R, st.cookId), n = r.st.length;
    $("#cmBars").innerHTML = r.st.map((_, i) => `<i class="${i <= st.step ? "d" : ""}"></i>`).join("");
    $("#cmBody").innerHTML = `<div class="cm-n">Step ${st.step + 1} of ${n}</div><div class="cm-txt" key="${st.step}">${esc(r.st[st.step])}</div>`;
    $("#cmPrev").disabled = st.step === 0; $("#cmPrev").style.opacity = st.step === 0 ? 0.4 : 1;
    $("#cmNext").textContent = st.step === n - 1 ? "Finish and mark cooked" : "Next step";
  }
  function closeCook() { cm.classList.remove("open"); st.cookId = null; try { wake?.release(); } catch (e) {} wake = null; snap(); }
  $("#cmClose").onclick = closeCook;
  $("#cmPrev").onclick = () => { if (st.step > 0) { st.step--; drawCook(); snap(); } };
  $("#cmNext").onclick = (e) => {
    const r = byId(R, st.cookId);
    if (st.step < r.st.length - 1) { st.step++; drawCook(); snap(); return; }
    store.done[r.id] = 1; save(); burst(e.currentTarget); toast("Nice work. " + r.n + " is marked cooked.");
    setTimeout(() => { closeCook(); if (st.open) openSheet(st.open, true); }, 650);
  };
  let tx = null;
  cm.addEventListener("touchstart", (e) => (tx = e.touches[0].clientX), { passive: true });
  cm.addEventListener("touchend", (e) => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) > 60) (dx < 0 ? $("#cmNext") : $("#cmPrev")).click(); });

  /* ---------- signature moment: a burst of spice-colored dots when you finish a dish ---------- */
  function burst(el) {
    if (prefs.motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const b = el.getBoundingClientRect(), w = document.createElement("div"), cols = ["#ff5a3c", "#ffb81c", "#13a06a", "#2f6bff", "#e0457b", "#00a6c8"];
    w.className = "burst"; w.style.left = b.left + b.width / 2 + "px"; w.style.top = b.top + b.height / 2 + "px";
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, d = 70 + Math.random() * 90, s = document.createElement("i"); s.style.background = cols[i % cols.length]; s.style.setProperty("--x", Math.cos(a) * d + "px"); s.style.setProperty("--y", Math.sin(a) * d - 30 + "px"); s.style.animationDelay = Math.random() * 80 + "ms"; w.appendChild(s); }
    document.body.appendChild(w); setTimeout(() => w.remove(), 1100);
    try { window.Capacitor?.Plugins?.Haptics?.impact({ style: "MEDIUM" }); } catch (e) {}
  }
  let tt;
  function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 2400); }

  /* ---------- events ---------- */
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-open],[data-cu],[data-ty],[data-done],[data-cookmode],[data-motion],#resetBtn,#shFav,#shBack,#searchBtn");
    if (!b) return;
    if (b.id === "shBack") return closeSheet();
    if (b.id === "searchBtn") { if (st.open) closeSheet(); location.hash = "cook"; setTimeout(() => $("#q").focus(), 60); return; }
    if (b.id === "shFav") { const id = st.open.split(":")[1]; store.fav[id] ? delete store.fav[id] : (store.fav[id] = 1); save(); openSheet(st.open, true); toast(store.fav[id] ? "Saved to My path" : "Removed from saved"); return; }
    if (b.id === "resetBtn") { if (!st.confirmReset) { st.confirmReset = true; renderPath(); setTimeout(() => { st.confirmReset = false; if (st.tab === "path") renderPath(); }, 4000); return; } store = { done: {}, fav: {} }; st.confirmReset = false; save(); renderPath(); toast("Progress reset"); return; }
    if (b.dataset.motion) { prefs.motion = b.dataset.motion; save(); applyMotion(); if (fxStop) fxStop(); renderPath(); return; }
    if (b.dataset.open) return openSheet(b.dataset.open);
    if (b.dataset.cookmode) return openCook(b.dataset.cookmode);
    if (b.dataset.cu || b.dataset.ty) {
      if (b.dataset.go) { st.cu = b.dataset.cu || "all"; st.ty = b.dataset.ty || "all"; st.q = ""; $("#q").value = ""; }
      else { if (b.dataset.cu) st.cu = b.dataset.cu; if (b.dataset.ty) st.ty = b.dataset.ty; }
      if (b.dataset.go && st.tab !== "cook") location.hash = "cook"; else { renderCook(); wireImages(document); }
      snap(); return;
    }
    if (b.dataset.done) {
      const id = b.dataset.done, was = !!store.done[id];
      was ? delete store.done[id] : (store.done[id] = 1); save();
      if (!was) { burst(b); toast(st.open[0] === "t" ? "Lesson learned. Nice." : "Marked cooked. Nice work."); }
      openSheet(st.open, true);
    }
  });
  let qt;
  $("#q").addEventListener("input", (e) => { st.q = e.target.value.trim(); clearTimeout(qt); qt = setTimeout(() => { renderCook(); wireImages(document); snap(); }, 120); });
  document.addEventListener("keydown", (e) => {
    if (cm.classList.contains("open")) { if (e.key === "ArrowRight") $("#cmNext").click(); if (e.key === "ArrowLeft") $("#cmPrev").click(); if (e.key === "Escape") closeCook(); return; }
    if (e.key === "Escape" && st.open) closeSheet();
  });

  function route() { const h = location.hash.slice(1); st.tab = TABS.includes(h) ? h : "learn"; if (st.open) { st.open = null; sheet.classList.remove("open"); document.body.style.overflow = ""; } render(); snap(); }
  addEventListener("hashchange", () => { route(); scrollTo(0, 0); });

  /* Scroll progress line and header edge */
  const prog = $("#prog"), bar = $("#bar");
  const onScroll = () => { const m = document.documentElement.scrollHeight - innerHeight; prog.style.transform = `scaleX(${m > 0 ? scrollY / m : 0})`; bar.classList.toggle("edge", scrollY > 4); };
  addEventListener("scroll", onScroll, { passive: true });
  sheet.addEventListener("scroll", () => { const m = sheet.scrollHeight - sheet.clientHeight; prog.style.transform = `scaleX(${m > 0 ? sheet.scrollTop / m : 0})`; }, { passive: true });

  /* Native shell (Capacitor): Android back button, status bar, splash screen */
  const Cap = window.Capacitor?.Plugins || {};
  try {
    Cap.App?.addListener("backButton", () => {
      if (cm.classList.contains("open")) closeCook();
      else if (st.open) closeSheet();
      else if (st.tab !== "learn") location.hash = "learn";
      else Cap.App.exitApp();
    });
    Cap.StatusBar?.setStyle({ style: matchMedia("(prefers-color-scheme: dark)").matches ? "DARK" : "LIGHT" });
    Cap.SplashScreen?.hide();
  } catch (e) {}
  if ("serviceWorker" in navigator && !window.Capacitor && location.protocol === "https:" && !/claude|claudeusercontent/.test(location.hostname)) {
    try { navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((r) => r.update()).catch(() => {}); } catch (e) {}
  }

  /* Markdown export of the full recipe list */
  addEventListener("claude:export", (e) => e.detail.setRows("#list", R.map((r) => ({ Recipe: r.n, Cuisine: CU[r.cu].n, Dessert: r.d ? "yes" : "no", Time: r.t, Serves: r.sv, Ingredients: r.ing.join("; "), Method: r.st.join(" "), Videos: yt(r.q), Calories: r.nu?.[0] ?? "", "Protein (g)": r.nu?.[1] ?? "", "Carbs (g)": r.nu?.[2] ?? "", "Fat (g)": r.nu?.[3] ?? "", Type: (r.k || []).map((k) => K[k]).join(", "), Photo: P[r.id]?.page || "", Cooked: store.done[r.id] ? "yes" : "no" }))));

  /* Keep the open recipe, cook-mode step, filter and search across reloads */
  function snap() { window.claude?.hot?.snapshot?.(() => ({ cu: st.cu, ty: st.ty, q: st.q, open: st.open, cookId: st.cookId, step: st.step })); }
  function start(d) {
    d = d || {};
    if (d.cu) st.cu = d.cu;
    if (d.ty) st.ty = d.ty;
    if (d.q) { st.q = d.q; $("#q").value = d.q; }
    route();
    if (d.open) openSheet(d.open);
    if (d.cookId) openCook(d.cookId, d.step || 0);
    onScroll();
  }
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
})();
