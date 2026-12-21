// Renders the animated lesson videos into www/video/<lesson>.mp4 plus a poster .jpg.
//   npm i --no-save @napi-rs/canvas     (ffmpeg must be installed)
//   node scripts/videos/render.cjs            all lessons, using every CPU core
//   node scripts/videos/render.cjs knife wok  only these lessons
//   node scripts/videos/render.cjs --sheet out.png knife   one still per scene, for checking
const { createCanvas, GlobalFonts, loadImage } = require("@napi-rs/canvas");
const { spawn } = require("node:child_process"), fs = require("node:fs"), path = require("node:path"), os = require("node:os");
const ROOT = path.join(__dirname, "../.."), WWW = path.join(ROOT, "www");
global.window = {}; require(path.join(WWW, "data.js"));
const D = window.MISE_DATA, SB = require("./storyboard.cjs"), K = require("./scenes.cjs");
GlobalFonts.registerFromPath(path.join(WWW, "fonts/bricolage-grotesque-latin-800-normal.woff2"), "Bri");
GlobalFonts.registerFromPath(path.join(WWW, "fonts/figtree-latin-600-normal.woff2"), "Fig");
GlobalFonts.registerFromPath(path.join(WWW, "fonts/cormorant-garamond-latin-600-italic.woff2"), "Cor");
const W = 720, H = 1280, FPS = 30, { SAF, TOM, INK, CREAM, seg, out, back, clamp } = K;

function plan(t) {
  const b = SB[t.id]; if (!b) throw Error("no storyboard: " + t.id);
  if (b.steps.length !== t.steps.length) throw Error(t.id + ": storyboard has " + b.steps.length + " steps, lesson has " + t.steps.length);
  const words = (s) => s.split(" ").length, L = [{ k: "intro", d: 3.6 }];
  b.steps.forEach((s, i) => L.push({ k: "step", i, s, d: Math.min(8.5, 3.8 + words(s[0] + " " + s[1]) * 0.24) }));
  L.push({ k: "miss", s: b.miss, d: Math.min(8, 3.8 + words(b.miss[0] + " " + b.miss[1]) * 0.24) }, { k: "end", d: 4.2 });
  let a = 0; L.forEach((l) => { l.a = a; a += l.d; }); return { L, total: a, n: b.steps.length };
}
function wrap(x, s, max) { const o = []; let l = ""; for (const w of s.split(" ")) { const n = l ? l + " " + w : w; if (x.measureText(n).width > max && l) { o.push(l); l = w; } else l = n; } o.push(l); return o; }
function lines(x, s, y, size, font, color, max, gap, u) { x.font = `${size}px ${font}`; const ls = wrap(x, s, max); ls.forEach((l, i) => { const v = out(clamp(u * 1.6 - i * 0.18)); K.alpha(v, () => K.txt(l, 48, y + i * size * gap + (1 - v) * 26, size, color, "left", font)); }); return y + ls.length * size * gap; }

function frame(x, t, P, T, photos) {
  K.set(x); let l = P.L[0]; for (const c of P.L) if (T >= c.a) l = c;
  const lt = T - l.a, p = clamp(lt / (l.d - 0.7)), bad = l.k === "miss";
  x.globalAlpha = 1; x.fillStyle = INK; x.fillRect(0, 0, W, H);
  if (l.k === "step" || bad) {
    const [head, cap, sc, o] = l.s, enter = out(seg(lt, 0, 0.45)), leave = seg(lt, l.d - 0.25, l.d);
    K.rr(0, 0, W, 850, 0, bad ? "#33140e" : "#262019"); K.circ(360, 470, 330 * (0.9 + enter * 0.1), bad ? "#47190f" : "#332a20");
    x.save(); x.beginPath(); x.rect(0, 0, W, 850); x.clip();
    K.alpha(enter * (1 - leave), () => { x.translate((1 - enter) * 90 - leave * 60, 158); K.SC[sc](lt, p, o); });
    x.restore();
    if (bad) { const u = back(seg(lt, 0.7, 1.05)); if (u > 0) K.at(610, 250, 0, u, () => { K.circ(0, 0, 56, TOM); K.ln([[-22, -22], [22, 22]], 14, "#fff"); K.ln([[22, -22], [-22, 22]], 14, "#fff"); }); }
    K.rr(0, 850, W, 7, 0, bad ? TOM : SAF);
    K.alpha(1 - leave, () => {
      if (bad) K.txt("Common mistake", 48, 912, 32, "#ff8264", "left");
      else K.txt(`Step ${l.i + 1} of ${P.n}`, 48, 912, 32, SAF, "left");
      const y = lines(x, head, 984, 62, "Bri", CREAM, 630, 1.06, seg(lt, 0.05, 0.6));
      lines(x, cap, y + 14, 35, "Fig", "#cfc8ba", 624, 1.32, seg(lt, 0.3, 1));
    });
  } else if (l.k === "intro") {
    const u = out(seg(lt, 0, 0.6)), leave = seg(lt, l.d - 0.3, l.d);
    K.rr(0, 0, W, 850, 0, "#262019"); K.circ(360, 470, 330 * u, "#c4321a");
    K.alpha(1 - leave, () => { x.save(); x.beginPath(); x.arc(360, 470, 296 * u, 0, 7); x.clip(); const z = 1 + lt * 0.035, im = photos.lesson, s = Math.max(600 / im.width, 600 / im.height) * z; x.drawImage(im, 360 - (im.width * s) / 2, 470 - (im.height * s) / 2, im.width * s, im.height * s); x.restore(); });
    for (let i = 0; i < 12; i++) { const g = i * 0.5236 + lt * 0.25, r = 356 * back(seg(lt, 0.2, 0.9)); K.circ(360 + Math.cos(g) * r, 470 + Math.sin(g) * r, i % 3 ? 6 : 11, SAF); }
    K.rr(0, 850, W, 7, 0, SAF);
    K.alpha(1 - leave, () => { K.txt(D.GROUPS[t.g], 48, 912, 32, SAF, "left"); const y = lines(x, t.n, 992, t.n.length > 24 ? 66 : 80, "Bri", CREAM, 630, 1.04, seg(lt, 0.1, 0.8)); lines(x, `${P.n} steps and one mistake to avoid`, y + 12, 34, "Fig", "#cfc8ba", 624, 1.3, seg(lt, 0.5, 1.2)); });
  } else {
    K.txt("Now cook it", 48, 170, 72, CREAM, "left"); K.txt("These recipes use what you just learned", 48, 238, 33, "#cfc8ba", "left", "Fig");
    const ps = photos.dishes, ph = ps.length > 2 ? 270 : 390;
    ps.forEach((d, i) => { const u = out(seg(lt, 0.2 + i * 0.2, 0.9 + i * 0.2)), y = 300 + i * (ph + 22); x.save(); x.translate((1 - u) * W, 0); x.beginPath(); x.roundRect(48, y, 624, ph, 24); x.clip(); x.fillStyle = "#332a20"; x.fillRect(48, y, 624, ph); if (d.im) { const s = Math.max(624 / d.im.width, ph / d.im.height) * (1.02 + lt * 0.018); x.drawImage(d.im, 360 - (d.im.width * s) / 2, y + ph / 2 - (d.im.height * s) / 2, d.im.width * s, d.im.height * s); } const g = x.createLinearGradient(0, y + ph - 130, 0, y + ph); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.85)"); x.fillStyle = g; x.fillRect(48, y + ph - 130, 624, 130); K.txt(d.n, 72, y + ph - 38, d.n.length > 28 ? 32 : 40, "#fff", "left"); x.restore(); });
    K.txt("Scratch Kitchen", 48, 1226, 38, CREAM, "left", "Cor"); K.txt("© 2026 J Seven Industries LLC", 672, 1228, 21, "#a59e90", "right", "Fig");
  }
  const n = P.L.length, w = (W - 96 - (n - 1) * 7) / n; P.L.forEach((c, i) => { K.rr(48 + i * (w + 7), 40, w, 7, 4, "rgba(246,239,226,.25)"); K.rr(48 + i * (w + 7), 40, w * clamp((T - c.a) / c.d), 7, 4, c.k === "miss" ? TOM : SAF); });
}
async function photosFor(t) { global.window.MISE_PHOTOS || require(path.join(WWW, "photos.js")); const f = path.join(WWW, "img/l-" + t.id + ".jpg"); const im = (q) => (fs.existsSync(q) ? loadImage(q) : null); const has = t.pr.filter((r) => fs.existsSync(path.join(WWW, "img", r + ".jpg"))).slice(0, 3), dishes = await Promise.all(has.map(async (r) => ({ n: D.R.find((q) => q.id === r).n, im: await im(path.join(WWW, "img", r + ".jpg")) }))); return { lesson: (await im(f)) || dishes[0].im, dishes }; }

async function render(id) {
  const t = D.T.find((q) => q.id === id), P = plan(t), ph = await photosFor(t), c = createCanvas(W, H), x = c.getContext("2d"), dst = path.join(WWW, "video", id);
  const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${W}x${H}`, "-r", FPS, "-i", "-", "-c:v", "libx264", "-threads", "1", "-preset", "medium", "-tune", "animation", "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart", dst + ".mp4"], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((r, j) => ff.on("close", (k) => (k ? j(Error("ffmpeg " + k)) : r())));
  for (let i = 0; i < P.total * FPS; i++) { frame(x, t, P, i / FPS, ph); if (!ff.stdin.write(Buffer.from(c.data()))) await new Promise((r) => ff.stdin.once("drain", r)); }
  ff.stdin.end(); await done; frame(x, t, P, 1.8, ph); fs.writeFileSync(dst + ".jpg", c.toBuffer("image/jpeg", 78));
}
async function sheet(file, ids) { // rows of lessons, one cell per scene
  const S = 0.3, cols = 9, o = createCanvas(cols * W * S, ids.length * H * S), ox = o.getContext("2d");
  for (const [r, id] of ids.entries()) { const t = D.T.find((q) => q.id === id), P = plan(t), ph = await photosFor(t); P.L.forEach((l, i) => { const c = createCanvas(W, H); frame(c.getContext("2d"), t, P, l.a + l.d * (+process.env.AT || 0.6), ph); ox.drawImage(c, i * W * S, r * H * S, W * S - 4, H * S - 4); }); }
  fs.writeFileSync(file, o.toBuffer("image/png"));
}
(async () => {
  const a = process.argv.slice(2), all = D.T.map((t) => t.id);
  if (a[0] === "--sheet") return sheet(a[1], a.length > 2 ? a.slice(2) : all);
  if (a[0] === "--one") return render(a[1]);
  const q = a.length ? a : all; let n = 0; const total = q.length, run = () => new Promise((r, j) => { const id = q.shift(); if (!id) return r(); spawn(process.execPath, [__filename, "--one", id], { stdio: "inherit" }).on("close", (c) => { if (c) return j(Error(id + " failed")); console.log(`${++n}/${total} ${id}`); run().then(r, j); }); });
  await Promise.all(Array.from({ length: Math.max(1, os.cpus().length) }, run));
})().catch((e) => { console.error(e); process.exit(1); });
