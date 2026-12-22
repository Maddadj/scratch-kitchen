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
  const TABS = ["home", "cook", "learn", "cuisines", "path"];
  const $ = (s) => document.querySelector(s);
  const byId = (a, id) => a.find((x) => x.id === id);
  const yt = (q) => "https://www.youtube.com/results?search_query=" + encodeURIComponent(q);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- saved state (same key as earlier versions, so progress carries over) ---------- */
  let store = { done: {}, fav: {} };
  let prefs = { motion: "on", theme: "dark" };
  try { Object.assign(store, JSON.parse(localStorage.getItem("mise.v1") || "{}")); } catch (e) {}
  try { Object.assign(prefs, JSON.parse(localStorage.getItem("mise.prefs") || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem("mise.v1", JSON.stringify(store)); localStorage.setItem("mise.prefs", JSON.stringify(prefs)); } catch (e) {} };
  const applyPrefs = () => { document.documentElement.dataset.theme = prefs.theme === "light" ? "light" : "dark"; $('meta[name="theme-color"]').content = prefs.theme === "light" ? "#f7f7f5" : "#141210"; document.documentElement.dataset.motion = prefs.motion === "off" ? "off" : "on"; };
  applyPrefs();

  const st = { tab: "home", src: "house", lim: 60, cu: "all", ty: "all", tm: "0", lv: "0", sort: "best", q: "", g: "all", open: null, cookId: null, step: 0 };
  /* ---------- community cookbook: recipes from the Wikibooks Cookbook (CC BY-SA 4.0). library/index.json lists them; the full text loads in small files when a recipe is opened. ---------- */
  const LIB = [], libChunk = {};
  let libReady = null, libTried = false;
  const loadLib = () => libReady || (libReady = fetch("library/index.json").then((r) => r.json()).then((a) => { a.forEach(([id, n, cu, t, lv, k, b, c]) => LIB.push({ id, n, cu, t, lv, k: k ? [k] : [], b, c, lib: 1 })); return true; }).catch(() => { libReady = null; return false; }));
  const loadRecipe = (id) => { const e = byId(LIB, id); if (!e) return Promise.resolve(null); if (e.ing) return Promise.resolve(e); return (libChunk[e.c] || (libChunk[e.c] = fetch(`library/c${e.c}.json`).then((r) => r.json()))).then((ch) => { const f = ch[id]; if (!f) return null; Object.assign(e, { ing: f[0], st: f[1], sv: f[2], notes: f[3], url: "https://en.wikibooks.org/wiki/" + f[4], te: [], src: [], q: e.n + " recipe" }); return e; }).catch(() => { libChunk[e.c] = null; return null; }); };
  const rec = (id) => byId(R, id) || byId(LIB, id);
  const cuOf = (r) => CU[r.cu] || { n: "Community cookbook", c: "#c9a45c" };
  const ticks = {}; // ingredients ticked off, shared by the recipe page and cook mode

  /* ---------- building blocks ---------- */
  const photo = (r, cls = "") => {
    const p = P[r.id], c = cuOf(r).c; if (cls === "bare" && p) return `<div class="ph" style="--c:${c}"><img src="${p.f}" alt="" loading="lazy" decoding="async"></div>`;
    const ini = r.n.replace(/[^A-Za-zÀ-ÿ ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("");
    return `<div class="ph ${cls}" style="--c:${c}"><span class="ini" aria-hidden="true">${esc(ini)}</span>${p ? `<img src="${p.f}" alt="${esc(r.n)}, finished dish" loading="lazy" decoding="async">` : ""}</div>`;
  };
  const lessonPic = (t) => LP[t.id] || P[t.pr.find((r) => P[r])]; // lessons without their own photo borrow a practice dish
  const lphoto = (t) => {
    const p = lessonPic(t), c = "#c9a45c";
    const ini = t.n.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("");
    return `<div class="ph" style="--c:${c}"><span class="ini" aria-hidden="true">${esc(ini)}</span>${p ? `<img src="${p.f}" alt="${esc(t.n)}" loading="lazy" decoding="async">` : ""}</div>`;
  };
  const badge = (id, kind) => store.done[id] ? `<span class="badge ok">${kind === "t" ? "Learned" : "Cooked"} ✓</span>` : store.fav[id] ? `<span class="badge">Saved</span>` : "";
  const CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8Z"/></svg>';
  const rCard = (r, i = 0) => `<button class="card" data-open="r:${r.id}" style="--i:${Math.min(i, 8)}"><div class="pw">${badge(r.id, "r")}${photo(r)}</div><div class="bd"><h3>${esc(r.n)}</h3><p>${esc(r.b)}</p><div class="meta">${r.t ? `<span class="tm">${CLOCK}${r.t}</span>` : ""}${LV[r.lv] ? `<span>${LV[r.lv]}</span>` : ""}${r.lib ? "<span>Community</span>" : ""}</div></div></button>`;
  const lCard = (t, i = 0) => `<button class="card" data-open="t:${t.id}" style="--i:${Math.min(i, 8)}"><div class="pw">${badge(t.id, "t")}${lphoto(t)}<span class="play">${PLAY}</span></div><div class="bd"><h3>${esc(t.n)}</h3><p>${esc(t.why)}</p><div class="meta"><span class="tm">${CLOCK}${t.t}</span></div></div></button>`;
  const tCard = (t) => `<button class="tcard" data-open="t:${t.id}">${lphoto(t)}<div><h3>${esc(t.n)}</h3><p>${esc(t.why)}</p></div></button>`;
  /* Total minutes, waiting included, so "under 30 minutes" is honest about chilling and marinating. */
  const mins = (r) => { if (!r.t) return 9e9; if (/days/i.test(r.t)) return 2880; let m = 0; r.t.replace(/(\d+) hr/g, (_, n) => (m += n * 60)).replace(/(\d+) min/g, (_, n) => (m += +n)); return m + (/overnight/.test(r.t) ? 480 : /plus (?!\d)/.test(r.t) ? 120 : 0); };
  const hit = (txt) => !st.q || txt.toLowerCase().includes(st.q.toLowerCase());
  const recipeText = (r) => r.lib ? [r.n, r.b, CU[r.cu] ? CU[r.cu].n : "", (r.k || []).map((k) => K[k]).join(" ")].join(" ") : [r.n, r.b, CU[r.cu].n, (r.k || []).map((k) => K[k]).join(" "), r.d ? "dessert sweet" : "", r.ing.join(" "), r.te.map((i) => byId(T, i).n).join(" ")].join(" ");
  /* The first photo people see: rotate daily through a hand-picked set of the best-looking dishes. */
  const FEATURED = ["ratatouille", "paella", "shakshuka", "padthai", "cacio", "tiramisu", "tagine", "gambas", "baklava", "brulee", "carbonara", "greek", "basque", "coq", "hummus", "mapo", "souvlaki", "pannacotta"];
  const todayPick = () => { const n = Math.floor(Date.now() / 864e5); return byId(R, FEATURED[n % FEATURED.length]) || R[0]; };

  const WALL = ["ratatouille", "shakshuka", "padthai", "cacio", "tagine", "gambas", "baklava", "brulee", "carbonara", "greek", "basque", "hummus", "mapo", "souvlaki", "paella", "carnitas", "macncheese", "jollof"];
  const BEST = new Map([...new Set([...FEATURED, ...WALL])].map((id, i) => [id, i]));
  const best = (a, b) => (BEST.get(a.id) ?? 99) - (BEST.get(b.id) ?? 99);
  /* Cover photo for each kind of food on Home; cuisines pick their own best photo not already on the page. */
  const COVER = { breakfast: "shakshuka", soups: "onionsoup", salads: "greek", pasta: "carbonara", rice: "paella", seafood: "gambas", poultry: "butterchicken", meat: "carnitas", veg: "ratatouille", street: "souvlaki", baking: "focaccia", dessert: "brulee" };
  const faces = (list, n) => list.filter((r) => P[r.id]).sort(best).slice(0, n);
  const pathItems = () => WEEKS.flatMap((w) => [...w[1].map((i) => ["t", byId(T, i)]), ...w[2].map((i) => ["r", byId(R, i)])]);
  const nextUp = () => pathItems().find(([, x]) => !store.done[x.id]);

  /* ---------- views ---------- */
  const PAN = `<svg class="pan" viewBox="0 0 480 360" aria-hidden="true">
    <g>${[150, 185, 220, 255, 290].map((a, i) => `<path class="fl" style="--w:-${i * 0.13}s" d="M${a} 334c-18-16-8-30 0-46 8 16 18 30 0 46Z" fill="${i % 2 ? "#ffd23f" : "#ff7a1a"}"/>`).join("")}</g>
    <rect x="110" y="334" width="220" height="10" rx="5" fill="#8a8176"/>
    <g class="body"><rect x="330" y="246" width="150" height="17" rx="8" fill="#9a6238"/><path d="M96 238h250l-14 40q-6 16-24 16H134q-18 0-24-16Z" fill="#8a8176"/><path d="M96 238h250l-4 11H100Z" fill="#b9b1a4"/></g>
    <g class="bit" style="--w:-.02s;--dy:-150px;--dx:-14px;--r:190deg"><circle cx="150" cy="222" r="21" fill="#e8553a"/><circle cx="150" cy="222" r="14" fill="#ff8f73"/><g fill="#ffe3a8"><circle cx="145" cy="217" r="2.6"/><circle cx="156" cy="219" r="2.6"/><circle cx="149" cy="229" r="2.6"/></g></g>
    <g class="bit" style="--w:.05s;--dy:-190px;--dx:8px;--r:-220deg"><path d="M186 226q22-30 46-8-24 26-46 8Z" fill="#4fae5a"/><path d="M190 225q20-8 38-6" stroke="#2f7a3a" stroke-width="3" fill="none"/></g>
    <g class="bit" style="--w:.02s;--dy:-165px;--dx:20px;--r:260deg"><path d="M238 224a21 18 0 0 1 42 0Z" fill="#cf9f70"/><rect x="252" y="223" width="14" height="14" rx="4" fill="#f0dfc4"/></g>
    <g class="bit" style="--w:.08s;--dy:-135px;--dx:-8px;--r:-180deg"><path d="M290 232q-6-24 14-28t20 14" stroke="#f58b6b" stroke-width="13" stroke-linecap="round" fill="none"/></g>
    <g class="bit" style="--w:0s;--dy:-205px;--dx:-18px;--r:240deg"><rect x="172" y="206" width="24" height="24" rx="4" fill="#ffb81c"/></g>
    <g class="bit" style="--w:.06s;--dy:-180px;--dx:12px;--r:200deg"><circle cx="232" cy="222" r="9" fill="#7fc65a"/><circle cx="268" cy="214" r="8" fill="#7fc65a"/></g></svg>`;
  const PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';

  function renderHome() {
    const pick = todayPick(), nx = nextUp(), all = pathItems(), done = all.filter(([, x]) => store.done[x.id]).length;
    const off = prefs.motion === "off", day = Math.floor(Date.now() / 864e5);
    const quick = R.filter((r) => mins(r) <= 30 && P[r.id] && !r.d && !(r.k || []).includes("sauces")).sort(best), at = (day * 3) % quick.length;
    const used = new Set(Object.values(COVER));
    const tile = (attr, n, list, cover) => { const f = byId(R, cover) || faces(list, 99).find((r) => !used.has(r.id)) || faces(list, 1)[0]; if (f) used.add(f.id); return `<button class="tile" ${attr} data-go="1">${f ? photo(f, "bare") : ""}<span class="lb"><b>${n}</b><span class="n">${list.length} recipes</span></span></button>`; };
    const lane = (ids, d) => `<div class="lane"><div class="track" style="--d:${d}s">${[0, 1].map((c) => ids.map((id) => { const r = byId(R, id); return `<button data-open="r:${id}" tabindex="-1"${c ? ' aria-hidden="true"' : ""} aria-label="${esc(r.n)}"><img src="img/w/${id}.jpg" alt="" decoding="async"><span>${esc(r.n)}</span></button>`; }).join("")).join("")}</div></div>`;
    $("#v-home").innerHTML = `
      <div class="start"><canvas id="startFx" aria-hidden="true"></canvas><div class="mark"><span class="rule"></span><div class="word">Scratch<br>Kitchen</div><div class="sub">Recipes &amp; technique</div><div class="est">${R.length} classic dishes · ${T.length} techniques</div><span class="rule"></span></div></div>
      <div class="hero"><div class="wrap"><div class="copy enter"><h1 style="--i:0">Cook it from <em>scratch.</em></h1><p style="--i:2">${R.length} recipes from ${Object.keys(CU).length} cuisines and ${T.length} video lessons that teach the technique behind them.</p><div class="btns" style="--i:3"><a class="btn primary" href="#cook">Find a recipe</a><a class="btn ghost" href="#learn">Learn a technique</a></div></div>
        <div class="wall">${lane(WALL.slice(0, 6), 46)}${lane(WALL.slice(6, 12), 58)}${lane(WALL.slice(12), 50)}</div></div>
        <button class="pause" data-motion="${off ? "on" : "off"}" aria-label="${off ? "Play animations" : "Pause animations"}">${off ? PLAY : PAUSE}</button></div>
      <div class="wrap">
        <div class="sec rv"><div class="sec-h"><h2>What are you cooking?</h2><a class="more" href="#cook">All recipes</a></div><div class="tiles">${Object.entries(K).filter(([k]) => COVER[k]).map(([k, n]) => tile(`data-ty="${k}"`, n, R.filter((r) => (r.k || []).includes(k)), COVER[k])).join("")}</div></div>
        <div class="sec rv"><div class="pick">${photo(pick)}<div class="bd"><span class="day">Today's pick</span><h2>${esc(pick.n)}</h2><p>${esc(pick.b)}</p><div class="meta"><span class="tm">${CLOCK}${pick.t}</span><span>${LV[pick.lv]}</span><span>${CU[pick.cu].n}</span></div><button class="btn primary" data-open="r:${pick.id}">See the recipe</button></div></div></div>
        <div class="sec rv"><div class="sec-h"><div><h2>Ready in 30 minutes</h2></div><button class="more" data-quick="1" style="color:var(--cta);text-decoration:underline">See all ${R.filter((r) => mins(r) <= 30).length}</button></div><div class="rail">${[...quick, ...quick].slice(at, at + 8).map(rCard).join("")}</div></div>
      </div>
      <div class="band rv"><div class="wrap"><div class="copy"><h2>${done ? "Keep your path going" : `Learn to cook in ${WEEKS.length} weeks`}</h2><p>${done ? `${done} of ${all.length} done.${nx ? ` Next up: ${esc(nx[1].n)}.` : " You finished the whole path."}` : "Start with knife skills and finish with your own pastry. Each week pairs a few short lessons with dishes that use them."}</p>${done ? `<div class="bartrack"><i style="width:${(done / all.length) * 100}%"></i></div>` : ""}<div class="btns">${done && nx ? `<button class="btn" data-open="${nx[0]}:${nx[1].id}">Continue</button>` : `<a class="btn" href="#path">${done ? "See my path" : "Start week 1"}</a>`}</div></div>${PAN}</div></div>
      <div class="wrap">
        <div class="sec rv"><div class="sec-h"><h2>Cook around the world</h2><a class="more" href="#cuisines">About each cuisine</a></div><div class="tiles">${Object.entries(CU).map(([k, c]) => tile(`data-cu="${k}"`, c.n, R.filter((r) => r.cu === k))).join("")}</div></div>
      </div>`;
    startFx();
  }

  function renderLearn() {
    $("#groups").innerHTML = [["all", "All lessons"], ...GROUPS.map((g, i) => [String(i), g])].map(([k, n]) => `<button class="chip" data-g="${k}" aria-pressed="${st.g === k}">${n}</button>`).join("");
    $("#learnList").innerHTML = GROUPS.map((g, i) => (st.g !== "all" && st.g !== String(i)) ? "" : `<div class="sec" style="padding-top:26px"><div class="sec-h"><div><h2>${g}</h2><p>${GROUP_SUB[i]}</p></div></div><div class="grid enter">${T.filter((t) => t.g === i).map(lCard).join("")}</div></div>`).join("")
      + `<div class="sec rv"><div class="sec-h"><h2>Numbers worth memorizing</h2></div><div class="numbers">${[["3 : 1", "oil to acid in a vinaigrette"], ["1 : 1", "fat to flour by weight in a roux"], ["165°F", "chicken, safe internal temperature"], ["130°F", "beef, medium-rare"], ["325°F", "oven for a slow braise"], ["340°F", "sugar turns to amber caramel"]].map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join("")}</div></div>`;
  }

  const still = () => prefs.motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  let fxStop = null;
  function startFx() {
    if (fxStop) fxStop();
    const c = $("#startFx"); if (!c) return;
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

  const filtered = () => st.cu !== "all" || st.ty !== "all" || st.tm !== "0" || st.lv !== "0" || !!st.q;
  function renderCook(keep) {
    if (keep !== true) st.lim = 60;
    const lib = st.src === "lib";
    $("#srcSeg").innerHTML = `<button data-src="house" aria-pressed="${!lib}">Scratch Kitchen <small>${R.length}</small></button><button data-src="lib" aria-pressed="${lib}">Community cookbook <small>${LIB.length ? LIB.length.toLocaleString() : "3,700+"}</small></button>`;
    $("#libNote").hidden = !lib;
    if (lib && !LIB.length) { $("#count").textContent = "Loading the community cookbook…"; $("#list").innerHTML = ""; $("#lessonHits").innerHTML = ""; loadLib().then((ok) => { if (st.tab !== "cook" || st.src !== "lib") return; if (ok) { renderCook(); wireImages(document); } else $("#count").textContent = /claude/.test(location.hostname) ? "The community cookbook is only in the full app: maddadj.github.io/scratch-kitchen" : "The community cookbook could not load. Check your connection and try again."; }); }
    if (st.cu === "dessert") { st.cu = "all"; st.ty = "dessert"; }
    $("#types").innerHTML = [["all", "Everything"], ...Object.entries(K)].map(([k, n]) => `<button class="chip" data-ty="${k}" aria-pressed="${st.ty === k}">${n}</button>`).join("");
    const sel = (key, label, opts) => `<label><select data-sel="${key}" aria-label="${label}">${opts.map(([v, n]) => `<option value="${v}"${st[key] === v ? " selected" : ""}>${n}</option>`).join("")}</select></label>`;
    if (!$("#filters").contains(document.activeElement)) $("#filters").innerHTML = sel("cu", "Cuisine", [["all", "Any cuisine"], ...Object.entries(CU).map(([k, c]) => [k, c.n])]) + sel("tm", "Total time", [["0", "Any time"], ["30", "30 min or less"], ["60", "1 hour or less"], ["120", "2 hours or less"]]) + sel("lv", "Difficulty", [["0", "Any difficulty"], ["1", LV[1]], ["2", LV[2]], ["3", LV[3]]]) + sel("sort", "Sort by", [["best", "Sort: our picks first"], ["fast", "Sort: quickest first"], ["az", "Sort: A to Z"], ["cal", "Sort: fewest calories"]]);
    const by = { best, fast: (a, b) => mins(a) - mins(b), az: (a, b) => a.n.localeCompare(b.n), cal: (a, b) => (a.nu?.[0] ?? 9e9) - (b.nu?.[0] ?? 9e9) }[st.sort] || best;
    const ql = st.q.toLowerCase(), named = (r) => (ql && r.n.toLowerCase().includes(ql) ? 0 : 1);
    const rs = (lib ? LIB : R).filter((r) => (st.cu === "all" || r.cu === st.cu) && (st.ty === "all" || (r.k || []).includes(st.ty)) && (st.tm === "0" || mins(r) <= +st.tm) && (st.lv === "0" || r.lv === +st.lv) && hit(recipeText(r))).sort((a, b) => named(a) - named(b) || by(a, b));
    if (lib && !LIB.length) return;
    $("#count").textContent = `${rs.length.toLocaleString()} recipe${rs.length === 1 ? "" : "s"}${st.q ? ` for “${st.q}”` : ""}`;
    $("#clearBtn").hidden = !filtered();
    const ls = ql ? T.filter((t) => t.n.toLowerCase().includes(ql)).slice(0, 3) : [];
    $("#lessonHits").innerHTML = ls.length ? `<div class="tgrid" style="margin-bottom:16px">${ls.map(tCard).join("")}</div>` : "";
    const list = $("#list");
    list.classList.remove("enter"); void list.offsetWidth; list.classList.add("enter");
    const lim = lib ? st.lim : 9e9;
    list.innerHTML = rs.slice(0, lim).map(rCard).join("") + (rs.length > lim ? `<div class="empty"><button class="btn" data-more="1">Show more (${(rs.length - st.lim).toLocaleString()} left)</button></div>` : "") || '<div class="empty">No recipes match all of those filters.<br><button class="btn" data-clear="1">Clear filters</button></div>';
  }

  function renderCuisines() {
    $("#cuList").innerHTML = Object.entries(CU).map(([k, c]) => {
      const rs = R.filter((r) => r.cu === k), start = byId(R, c.start), f = faces(rs, 3);
      return `<div class="cucard rv" style="--c:${c.c}"><button class="cuhead" data-cu="${k}" data-go="1" aria-label="See all ${c.n} recipes">${f.map((r, i) => photo(r, "bare").replace('style="', `style="--w:${i * 5 - 5}s;`)).join("")}<span class="lb"><h2>${c.n}</h2>${rs.length} recipes</span></button><div class="bd"><p>${c.idea}</p><p class="pantry"><b>Pantry:</b> ${c.pantry}</p>${c.src.length ? `<p class="pantry"><b>Top-rated lists:</b> ${c.src.map((s) => `<a href="${S[s][1]}" target="_blank" rel="noopener">${esc(S[s][0].split(":")[0])}</a>`).join(", ")}</p>` : ""}<div class="btns"><button class="btn primary" data-cu="${k}" data-go="1">All recipes</button><button class="btn" data-open="r:${c.start}">Start with ${esc(start.n)}</button></div></div></div>`;
    }).join("");
  }

  function renderPath() {
    const all = pathItems(), n = all.filter(([, x]) => store.done[x.id]).length, pct = n / all.length, nx = nextUp(), C = 2 * Math.PI * 42;
    $("#ringBox").innerHTML = `<div class="ringwrap"><div class="ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="tr" cx="50" cy="50" r="42"/>${pct ? `<circle class="fg" cx="50" cy="50" r="42" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}"/>` : ""}</svg><b>${Math.round(pct * 100)}%</b></div><div class="tx"><h2 style="font-size:24px">${nx ? `Next up: ${esc(nx[1].n)}` : "Path complete"}</h2><p style="margin:5px 0 0;color:var(--muted)">${n} of ${all.length} done${nx ? ` · ${nx[0] === "t" ? "Lesson" : "Recipe"}, ${nx[1].t}` : ". Chef's whites earned."}</p></div>${nx ? `<button class="btn primary" data-open="${nx[0]}:${nx[1].id}">${n ? "Continue" : "Start"}</button>` : ""}</div>`;
    const row = (k, x) => `<li class="${store.done[x.id] ? "done" : ""}"><button class="tick" data-tick="${x.id}" aria-pressed="${!!store.done[x.id]}" aria-label="${esc(x.n)} done"><span class="box">${store.done[x.id] ? "✓" : ""}</span></button><button class="row" data-open="${k}:${x.id}"><span>${esc(x.n)}</span><small>${k === "t" ? "Lesson" : "Cook"}, ${x.t}</small></button></li>`;
    $("#weeks").innerHTML = WEEKS.map((w) => { const ids = [...w[1], ...w[2]], d = ids.filter((i) => store.done[i]).length; return `<div class="week"><div class="wh"><h3>${w[0]}</h3><span>${d} of ${ids.length}</span></div><div class="bartrack"><i style="width:${(d / ids.length) * 100}%"></i></div><ul>${w[1].map((i) => row("t", byId(T, i))).join("")}${w[2].map((i) => row("r", byId(R, i))).join("")}</ul></div>`; }).join("");
    const f = [...R, ...LIB].filter((r) => store.fav[r.id]);
    if (!LIB.length && !libTried && Object.keys(store.fav).some((id) => !byId(R, id))) { libTried = true; loadLib().then((ok) => { if (ok && st.tab === "path") { renderPath(); wireImages(document); } }); }
    $("#favs").innerHTML = f.map(rCard).join("") || '<p class="empty">Nothing saved yet. Tap the heart on any recipe.</p>';
    $("#settings").innerHTML = `
      <div class="setrow"><div><b>Appearance</b><small>Dark is the standard look.</small></div><div class="seg" role="group" aria-label="Appearance"><button data-theme-set="dark" aria-pressed="${prefs.theme !== "light"}">Dark</button><button data-theme-set="light" aria-pressed="${prefs.theme === "light"}">Light</button></div></div>
      <div class="setrow"><div><b>Animations</b><small>Turn off to remove all motion. Your phone's Reduce Motion setting is always respected.</small></div><div class="seg" role="group" aria-label="Animations"><button data-motion="on" aria-pressed="${prefs.motion !== "off"}">On</button><button data-motion="off" aria-pressed="${prefs.motion === "off"}">Off</button></div></div>
      <div class="setrow"><div><b>Reset progress</b><small>Clears cooked, learned and saved marks on this device.</small></div><button class="btn ghost" id="resetBtn">${st.confirmReset ? "Tap again to confirm" : "Reset"}</button></div>`;
    const cl = (n, p) => `<li>${esc(n)}: <a href="${p.page}" target="_blank" rel="noopener">${esc(p.by || "Wikimedia Commons")}</a>, ${esc(p.lic)}</li>`;
    $("#creditList").innerHTML = `<li>Community cookbook recipes: <a href="https://en.wikibooks.org/wiki/Cookbook:Table_of_Contents" target="_blank" rel="noopener">Wikibooks Cookbook contributors</a>, CC BY-SA 4.0, shortened and reformatted</li>` + (H ? cl("Opening screen", H) : "") + R.filter((r) => P[r.id]).map((r) => cl(r.n, P[r.id])).join("") + T.filter((t) => LP[t.id]).map((t) => cl("Lesson: " + t.n, LP[t.id])).join("");
  }

  let dirty = false; // set when progress changes while a recipe is open over the page
  function render() {
    dirty = false;
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("on", v.id === "v-" + st.tab));
    document.querySelectorAll(".tabs a,.topnav a").forEach((a) => a.getAttribute("href") === "#" + st.tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
    ({ home: renderHome, cook: renderCook, learn: renderLearn, cuisines: renderCuisines, path: renderPath })[st.tab]();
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
  function openSheet(key) {
    const [k, id] = key.split(":"), x = k === "t" ? byId(T, id) : rec(id);
    if (!x || (x.lib && !x.ing)) return;
    st.open = key;
    drawDock();
    const links = `<div class="links"><a class="btn" href="${yt(x.q)}" target="_blank" rel="noopener">▶ Watch how-to videos</a>${x.src.map((s) => `<a class="btn" href="${S[s][1]}" target="_blank" rel="noopener">${esc(S[s][0])}</a>`).join("")}</div>`;
    if (k === "r") {
      const p = P[id];
      $("#shInner").innerHTML = `<div class="shero">${photo(x)}<div class="tt"><h2 id="shTitle">${esc(x.n)}</h2><div class="meta">${[cuOf(x).n, x.t, LV[x.lv], x.sv ? "Serves " + esc(x.sv) : ""].filter(Boolean).map((v) => `<span>${v}</span>`).join("")}</div></div></div>
        <div class="sbody">${p ? `<div class="credit">Photo: <a href="${p.page}" target="_blank" rel="noopener">${esc(p.by || "Wikimedia Commons")}</a>, ${esc(p.lic)}. A typical version of the dish.</div>` : ""}${x.lib ? `<div class="credit">From the <a href="${esc(x.url)}" target="_blank" rel="noopener">Wikibooks Cookbook</a>, a free community collection, CC BY-SA 4.0. Shortened and reformatted; not tested by Scratch Kitchen.</div>` : ""}
          ${x.b ? `<p class="lead" style="margin-top:12px">${esc(x.b)}</p>` : ""}${links}
          <div class="cols"><div><div class="stick"><h3>Ingredients</h3><ul class="ing">${x.ing.map((s, i) => x.lib && s.endsWith(":") ? `<li class="grp"><b>${esc(s)}</b></li>` : `<li><label><input type="checkbox" data-ing="${id}:${i}"${ticks[id + ":" + i] ? " checked" : ""}><span>${esc(s)}</span></label></li>`).join("")}</ul></div></div><div><h3>Method</h3><ol class="steps">${x.st.map((s) => `<li><span>${esc(s)}</span></li>`).join("")}</ol></div></div>
          ${x.lib && x.notes.length ? `<h3>Notes and variations</h3><ul class="notes">${x.notes.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>` : ""}
          ${x.nu ? `<h3>Nutrition per serving</h3><div class="nutri"><div><b>${x.nu[0]}</b>calories</div><div><b>${x.nu[1]} g</b>protein</div><div><b>${x.nu[2]} g</b>carbs</div><div><b>${x.nu[3]} g</b>fat</div></div><div class="credit">Estimate for 1 of ${x.sv} servings${x.nu[4] ? ", " + esc(x.nu[4]) : ""}. Actual values vary with ingredients and portion size.</div>` : ""}
          ${x.te.length ? `<h3>Techniques in this dish</h3><div class="links" style="margin-top:0">${x.te.map((t) => `<button class="btn" data-open="t:${t}">${esc(byId(T, t).n)}</button>`).join("")}</div>` : ""}</div>`;
    } else {
      const lp = lessonPic(x);
      $("#shInner").innerHTML = (lp ? `<div class="shero">${lphoto(x)}<div class="tt"><h2 id="shTitle">${esc(x.n)}</h2><div class="meta"><span>${GROUPS[x.g]}</span><span>${x.t}</span></div></div></div>` : `<div class="theader"><div class="meta"><span>${GROUPS[x.g]}</span><span>${x.t}</span></div><h2 id="shTitle" style="margin-top:10px">${esc(x.n)}</h2></div>`) + `
        <div class="sbody">${lp ? `<div class="credit">Photo: <a href="${lp.page}" target="_blank" rel="noopener">${esc(lp.by)}</a>, ${esc(lp.lic)}.</div>` : ""}<p class="lead" style="margin-top:12px">${esc(x.why)}</p><div class="cols"><div><h3>Watch the lesson</h3><video class="lvid" controls playsinline loop muted preload="none" poster="video/${id}.jpg" src="video/${id}.mp4" aria-label="${esc(x.n)} lesson video: animated, silent, with on-screen text"></video></div><div>
          <h3>How to do it</h3><ol class="steps">${x.steps.map((s) => `<li><span>${esc(s)}</span></li>`).join("")}</ol>
          <h3>Most common mistake</h3><p class="callout">${esc(x.miss)}</p>${links.replace("▶ Watch how-to videos", "More videos on YouTube")}</div></div>
          <h3>Practice with</h3><div class="tgrid">${x.pr.map((r) => { const rr = byId(R, r); return `<button class="tcard" data-open="r:${r}">${photo(rr)}<div><h3>${esc(rr.n)}</h3><p>${esc(rr.b)}</p></div></button>`; }).join("")}</div></div>`;
    }
    wireImages(sheet);
    if (!sheet.classList.contains("open")) { sheet.classList.add("open"); document.body.style.overflow = "hidden"; $("#app").inert = true; }
    sheet.scrollTop = 0;
    const v = sheet.querySelector("video"); if (v && !still()) v.play().catch(() => {});
    setTimeout(() => $("#shBack").focus({ preventScroll: true }), 50);
  }
  function drawDock() {
    const [k, id] = st.open.split(":"), done = !!store.done[id], fav = $("#shFav");
    fav.hidden = k !== "r"; fav.setAttribute("aria-pressed", String(!!store.fav[id])); fav.setAttribute("aria-label", store.fav[id] ? "Remove from saved" : "Save recipe");
    $("#shDock").innerHTML = k === "r" ? `<button class="btn primary" data-cookmode="${id}">Start cooking</button><button class="btn ${done ? "on" : ""}" data-done="${id}">${done ? "Cooked ✓" : "Mark cooked"}</button>` : `<button class="btn ${done ? "on" : "primary"}" data-done="${id}">${done ? "Learned ✓" : "Mark as learned"}</button>`;
  }
  function hideSheet() { sheet.querySelectorAll("video").forEach((v) => v.pause()); st.open = null; sheet.classList.remove("open"); document.body.style.overflow = ""; $("#app").inert = false; prog.style.transform = "scaleX(0)"; if (opener?.isConnected && !dirty) opener.focus({ preventScroll: true }); }

  /* ---------- addresses: every recipe and lesson has its own link, and the browser Back button works ----------
     #cook is a page, #r/coq a recipe, #t/knife a lesson, #r/coq/cook its cook mode. */
  let opener = null;
  const depth = () => history.state?.d || 0;
  function go(hash) { try { history.pushState({ d: depth() + 1 }, "", "#" + hash); } catch (e) { return route(hash); } route(); }
  function back() { if (depth()) return history.back(); const up = st.cookId ? "r/" + st.cookId : st.tab; try { history.replaceState(null, "", "#" + up); } catch (e) {} route(up); }
  function route(h) {
    h = typeof h === "string" ? h : location.hash.slice(1);
    const m = h.match(/^([rt])\/(\w+)(\/cook)?$/), item = m && (m[1] === "t" ? byId(T, m[2]) : rec(m[2]));
    /* community recipes load on demand: fetch, then run this again */
    const again = (ok) => { if (ok && location.hash.slice(1) === h) route(); };
    if (m && m[1] === "r" && ((!item && !LIB.length && !libTried) || (item && item.lib && !item.ing))) { if (item) loadRecipe(item.id).then(again); else { libTried = true; loadLib().then(again); } if (shown === null) { shown = st.tab; render(); } return; }
    const tab = item ? st.tab : TABS.includes(h) ? h : "home", moved = tab !== shown;
    st.tab = tab;
    if (moved || (!item && dirty)) { shown = tab; render(); }
    if (moved && !item) scrollTo(0, 0);
    if (item) { const key = m[1] + ":" + m[2]; if (st.open !== key) openSheet(key); else drawDock(); if (m[3] && m[1] === "r") { if (st.cookId !== m[2]) openCook(m[2]); } else if (st.cookId) closeCook(); document.title = item.n + " | Scratch Kitchen"; }
    else { if (st.cookId) closeCook(); if (st.open) hideSheet(); document.title = "Scratch Kitchen"; }
    snap();
  }
  let shown = null;
  /* Open a dish: its photo grows out of the card into the page (where the browser supports it). */
  function openFrom(el, key) {
    const hash = key.replace(":", "/"), ph = el.querySelector(".ph"), src = ph?.querySelector("img.in");
    if (!st.open) opener = el;
    if (!document.startViewTransition || still() || !src || st.open) return go(hash);
    ph.style.viewTransitionName = "dish"; sheet.classList.add("vt");
    let big; const vt = document.startViewTransition(async () => {
      ph.style.viewTransitionName = ""; go(hash); big = sheet.querySelector(".shero .ph");
      const img = big?.querySelector("img"); if (!big) return; big.style.viewTransitionName = "dish";
      if (img) { img.style.transition = "none"; img.classList.add("in"); await Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 200))]); }
    });
    vt.finished.finally(() => { if (big) big.style.viewTransitionName = ""; sheet.classList.remove("vt"); });
  }

  /* ---------- cook mode ---------- */
  const cm = $("#cook");
  let wake = null;
  function openCook(id, step = 0) {
    const r = rec(id); if (!r || !r.st) return;
    st.cookId = id; st.step = Math.max(0, Math.min(step, r.st.length - 1));
    $("#cmName").textContent = r.n;
    cm.classList.add("open"); sheet.inert = true; showIng = false; dir = 40;
    drawCook();
    setTimeout(() => $("#cmNext").focus({ preventScroll: true }), 50);
    try { navigator.wakeLock?.request("screen").then((w) => (wake = w)).catch(() => {}); } catch (e) {}
    snap();
  }
  let dir = 40, showIng = false;
  const TIMER = CLOCK;
  /* Find times written in a step ("simmer 45 to 60 minutes") and offer a timer for the shorter one. */
  function stepTimes(s) {
    const o = [], re = /(^|[^\/\d.])(\d+(?:\.\d+)?)(?:\s*(?:to|–|-)\s*(\d+(?:\.\d+)?))?\s*(hour|minute|second)s?\b/g; let m;
    while ((m = re.exec(s))) { const u = m[4], sec = Math.round(m[2] * { hour: 3600, minute: 60, second: 1 }[u]), lab = `${m[2]} ${{ hour: "hr", minute: "min", second: "sec" }[u]}`; if (sec >= 20 && sec <= 14400 && !o.some((q) => q[0] === sec)) o.push([sec, lab]); }
    return o.slice(0, 3);
  }
  function drawCook() {
    const r = rec(st.cookId), n = r.st.length;
    $("#cmBars").innerHTML = r.st.map((_, i) => `<i class="${i <= st.step ? "d" : ""}${i === st.step ? " now" : ""}"></i>`).join("");
    $("#cmIng").setAttribute("aria-pressed", showIng); $("#cmIng").textContent = showIng ? "Back to step" : "Ingredients";
    $("#cmBody").innerHTML = showIng ? `<div class="cm-ing"><h3>Ingredients</h3><ul class="ing">${r.ing.map((s, i) => `<li><label><input type="checkbox" data-ing="${r.id}:${i}"${ticks[r.id + ":" + i] ? " checked" : ""}><span>${esc(s)}</span></label></li>`).join("")}</ul></div>`
      : `<div class="cm-step"><div class="cm-n">Step ${st.step + 1} of ${n}</div><div class="cm-txt" style="--from:${dir}px">${esc(r.st[st.step])}</div><div class="cm-tm">${stepTimes(r.st[st.step]).map(([s, l]) => `<button class="btn" data-timer="${s}">${TIMER}Start ${l} timer</button>`).join("")}</div></div>`;
    $("#cmBody").scrollTop = 0;
    $("#cmPrev").disabled = st.step === 0 && !showIng;
    $("#cmNext").textContent = showIng ? "Back to step" : st.step === n - 1 ? "Finish" : "Next step";
  }
  function closeCook() { cm.classList.remove("open"); st.cookId = null; showIng = false; sheet.inert = false; try { wake?.release(); } catch (e) {} wake = null; }

  /* one kitchen timer that keeps running while you move between steps */
  let tmr = null, audio = null;
  function startTimer(sec) { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) {} stopTimer(); tmr = { end: Date.now() + sec * 1000, total: sec, id: setInterval(tickTimer, 250) }; $("#timer").classList.remove("ring"); $("#timer").hidden = false; tickTimer(); }
  function stopTimer() { if (tmr) clearInterval(tmr.id); tmr = null; $("#timer").hidden = true; }
  function tickTimer() {
    const left = Math.max(0, Math.ceil((tmr.end - Date.now()) / 1000)), h = Math.floor(left / 3600), m = Math.floor(left / 60) % 60, p2 = (v) => String(v).padStart(2, "0");
    $("#tmTxt").textContent = left ? (h ? h + ":" + p2(m) : m) + ":" + p2(left % 60) : "Time's up";
    $("#tmFg").style.strokeDashoffset = 169.6 * (1 - left / tmr.total);
    if (left) return;
    clearInterval(tmr.id); $("#timer").classList.add("ring"); toast("Time's up");
    try { [0, 0.35, 0.7, 1.4, 1.75, 2.1].forEach((d) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d; o.frequency.value = 880; g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.3); }); } catch (e) {}
    try { window.Capacitor?.Plugins?.Haptics?.vibrate({ duration: 600 }); navigator.vibrate?.([300, 150, 300]); } catch (e) {}
  }
  $("#tmStop").onclick = stopTimer;
  $("#tmAdd").onclick = () => { if (!tmr) return; const left = Math.max(0, (tmr.end - Date.now()) / 1000); startTimer(Math.round(left + 60)); };
  $("#cmIng").onclick = () => { showIng = !showIng; dir = 0; drawCook(); };
  $("#cmClose").onclick = back;
  $("#cmPrev").onclick = () => { if (showIng) { showIng = false; drawCook(); return; } if (st.step > 0) { st.step--; dir = -40; drawCook(); snap(); } };
  $("#cmNext").onclick = (e) => {
    if (showIng) { showIng = false; dir = 0; drawCook(); return; }
    const r = rec(st.cookId), btn = e.currentTarget; if (btn.dataset.busy) return;
    if (st.step < r.st.length - 1) { st.step++; dir = 40; drawCook(); snap(); return; }
    btn.dataset.busy = 1; store.done[r.id] = 1; dirty = true; save(); burst(btn); toast("Nice work. " + r.n + " is marked cooked.");
    setTimeout(() => { delete btn.dataset.busy; if (st.cookId) back(); }, 650);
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
    const b = e.target.closest("[data-open],[data-cu],[data-ty],[data-done],[data-cookmode],[data-motion],[data-theme-set],[data-tick],[data-g],[data-timer],[data-quick],[data-clear],[data-src],[data-more],#clearBtn,#resetBtn,#shFav,#shBack,#shShare,#searchBtn");
    if (!b) return;
    if (b.id === "shBack") return back();
    if (b.id === "shShare") { const url = (window.Capacitor ? "https://maddadj.github.io/scratch-kitchen/" : location.href.split("#")[0]) + "#" + st.open.replace(":", "/"), title = $("#shTitle").textContent; if (navigator.share) navigator.share({ title, url }).catch(() => {}); else navigator.clipboard?.writeText(url).then(() => toast("Link copied"), () => toast(url)); return; }
    if (b.dataset.timer) return startTimer(+b.dataset.timer);
    if (b.dataset.src) { st.src = b.dataset.src; renderCook(); wireImages(document); snap(); return; }
    if (b.dataset.more) { st.lim += 60; const y = scrollY; renderCook(true); wireImages(document); scrollTo(0, y); return; }
    if (b.dataset.g) { st.g = b.dataset.g; renderLearn(); wireImages(document); return; }
    if (b.dataset.tick) { const id = b.dataset.tick; store.done[id] ? delete store.done[id] : (store.done[id] = 1); save(); if (store.done[id]) burst(b); renderPath(); wireImages(document); $(`[data-tick="${id}"]`)?.focus({ preventScroll: true }); return; }
    if (b.dataset.themeSet) { prefs.theme = b.dataset.themeSet; save(); applyPrefs(); renderPath(); wireImages(document); return; }
    if (b.id === "clearBtn" || b.dataset.clear) { resetFilters(); renderCook(); wireImages(document); snap(); return; }
    if (b.dataset.quick) { resetFilters(); st.src = "house"; st.tm = "30"; location.hash = "cook"; return; }
    if (b.id === "searchBtn") { location.hash = "cook"; setTimeout(() => $("#q").focus(), 60); return; }
    if (b.id === "shFav") { const id = st.open.split(":")[1]; store.fav[id] ? delete store.fav[id] : (store.fav[id] = 1); save(); dirty = true; drawDock(); toast(store.fav[id] ? "Saved to My path" : "Removed from saved"); return; }
    if (b.id === "resetBtn") { if (!st.confirmReset) { st.confirmReset = true; renderPath(); setTimeout(() => { st.confirmReset = false; if (st.tab === "path") renderPath(); }, 4000); return; } store = { done: {}, fav: {} }; st.confirmReset = false; save(); renderPath(); toast("Progress reset"); return; }
    if (b.dataset.motion) { prefs.motion = b.dataset.motion; save(); applyPrefs(); render(); return; }
    if (b.dataset.open) return openFrom(b, b.dataset.open);
    if (b.dataset.cookmode) return go("r/" + b.dataset.cookmode + "/cook");
    if (b.dataset.cu || b.dataset.ty) {
      if (b.dataset.go) { resetFilters(); st.src = "house"; st.cu = b.dataset.cu || "all"; st.ty = b.dataset.ty || "all"; }
      else { if (b.dataset.cu) st.cu = b.dataset.cu; if (b.dataset.ty) st.ty = b.dataset.ty; }
      if (b.dataset.go && st.tab !== "cook") location.hash = "cook"; else { renderCook(); wireImages(document); }
      snap(); return;
    }
    if (b.dataset.done) {
      const id = b.dataset.done, was = !!store.done[id];
      was ? delete store.done[id] : (store.done[id] = 1); save(); dirty = true;
      if (!was) { burst(b); toast(st.open[0] === "t" ? "Lesson learned. Nice." : "Marked cooked. Nice work."); }
      drawDock();
    }
  });
  function resetFilters() { Object.assign(st, { cu: "all", ty: "all", tm: "0", lv: "0", q: "" }); $("#q").value = ""; document.activeElement?.blur?.(); }
  document.addEventListener("change", (e) => {
    const d = e.target.dataset || {};
    if (d.ing) { if (e.target.checked) ticks[d.ing] = 1; else delete ticks[d.ing]; document.querySelectorAll(`[data-ing="${d.ing}"]`).forEach((n) => (n.checked = e.target.checked)); }
    if (d.sel) { st[d.sel] = e.target.value; renderCook(); wireImages(document); snap(); }
  });
  let qt;
  $("#q").addEventListener("input", (e) => { st.q = e.target.value.trim(); clearTimeout(qt); qt = setTimeout(() => { renderCook(); wireImages(document); snap(); }, 120); });
  document.addEventListener("keydown", (e) => {
    if (cm.classList.contains("open")) { if (e.key === "ArrowRight") $("#cmNext").click(); if (e.key === "ArrowLeft") $("#cmPrev").click(); if (e.key === "Escape") back(); return; }
    if (e.key === "Escape" && st.open) back();
  });

  addEventListener("hashchange", () => route());
  addEventListener("popstate", () => route());

  /* Scroll progress line and header edge */
  const prog = $("#prog"), bar = $("#bar");
  const onScroll = () => { const m = document.documentElement.scrollHeight - innerHeight; prog.style.transform = `scaleX(${m > 0 ? scrollY / m : 0})`; bar.classList.toggle("edge", scrollY > 4); };
  addEventListener("scroll", onScroll, { passive: true });
  sheet.addEventListener("scroll", () => { const m = sheet.scrollHeight - sheet.clientHeight; prog.style.transform = `scaleX(${m > 0 ? sheet.scrollTop / m : 0})`; }, { passive: true });

  /* Native shell (Capacitor): Android back button, status bar, splash screen */
  const Cap = window.Capacitor?.Plugins || {};
  try {
    Cap.App?.addListener("backButton", () => {
      if (st.cookId || st.open) back();
      else if (st.tab !== "home") location.hash = "home";
      else Cap.App.exitApp();
    });
    Cap.StatusBar?.setStyle({ style: prefs.theme === "light" ? "LIGHT" : "DARK" });
    Cap.SplashScreen?.hide();
  } catch (e) {}
  if ("serviceWorker" in navigator && !window.Capacitor && location.protocol === "https:" && !/claude|claudeusercontent/.test(location.hostname)) {
    try { navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((r) => r.update()).catch(() => {}); } catch (e) {}
  }

  /* Markdown export of the full recipe list */
  addEventListener("claude:export", (e) => e.detail.setRows("#list", R.map((r) => ({ Recipe: r.n, Cuisine: CU[r.cu].n, Dessert: r.d ? "yes" : "no", Time: r.t, Serves: r.sv, Ingredients: r.ing.join("; "), Method: r.st.join(" "), Videos: yt(r.q), Calories: r.nu?.[0] ?? "", "Protein (g)": r.nu?.[1] ?? "", "Carbs (g)": r.nu?.[2] ?? "", "Fat (g)": r.nu?.[3] ?? "", Type: (r.k || []).map((k) => K[k]).join(", "), Photo: P[r.id]?.page || "", Cooked: store.done[r.id] ? "yes" : "no" }))));

  /* Keep the open recipe, cook-mode step, filter and search across reloads */
  function snap() { window.claude?.hot?.snapshot?.(() => ({ src: st.src, cu: st.cu, ty: st.ty, tm: st.tm, lv: st.lv, sort: st.sort, q: st.q, open: st.open, cookId: st.cookId, step: st.step })); }
  function start(d) {
    d = d || {};
    if (d.src === "lib") st.src = "lib";
    if (d.cu) st.cu = d.cu;
    if (d.ty) st.ty = d.ty;
    for (const k of ["tm", "lv", "sort"]) if (d[k]) st[k] = d[k];
    if (d.q) { st.q = d.q; $("#q").value = d.q; }
    route();
    if (d.open && !st.open) go(d.open.replace(":", "/"));
    if (d.cookId && !st.cookId) { go("r/" + d.cookId + "/cook"); st.step = d.step || 0; drawCook(); }
    onScroll();
  }
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
})();
