"use strict";
const $ = id => document.getElementById(id), C = GuesserCore;
const STAT_ORDER = ["Vitality","BulletResistance","MovementSpeed","RunningSpeed","CarryWeight","StaminaRegen","Heal Effectiveness","Radiation","Stamina","HealthRegen","Laceration protection","Explosion protection","Radiation protection","Thermal protection","Bio protection","Psy protection","Bleeding protection","Temperature","Bioinfection","Psy-emission","Resistance electricity","Resistance fire","Resistance chemical","PeriodicHealing","Frost","Bleeding","ReactBurns","ReactCheBurn","ReactElec","ReactLac"];
const CFG = window.GUESSER_CONFIG || {};
const SB_URL = (CFG.SUPABASE_URL || "").trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, ""), SB_KEY = (CFG.SUPABASE_ANON_KEY || "").trim();
const jwtRole = k => { try { return JSON.parse(atob(k.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role; } catch (e) { return ""; } };
const SB_SECRET = SB_KEY.startsWith("sb_secret_") || jwtRole(SB_KEY) === "service_role";
const REMOTE = !!(SB_URL && SB_KEY) && !SB_SECRET;
const setStatus = m => { const el = $("status"); el.textContent = m || ""; el.hidden = !m; };
const RAR = {Ordinary: {n: "Ordinary", c: "#9ca3af"}, Unordinary: {n: "Unordinary", c: "#22a447"}, Special: {n: "Special", c: "#3b82f6"}, Rare: {n: "Rare", c: "#a855f7"}, Exclusive: {n: "Exclusive", c: "#ef4444"}, Legendaire: {n: "Légendaire", c: "#ffd700"}};
let data, g = null, user = null;
try { user = JSON.parse(localStorage.getItem("guesser_user")); } catch (e) {}
const hash = async (u, p) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`guesser:${u.toLowerCase()}:${p}`)))].map(b => b.toString(16).padStart(2, "0")).join("");
function showUser(s) {
  $("login").hidden = !REMOTE || !!user; const box = $("user"); box.replaceChildren(); if (!user) return;
  const sp = document.createElement("span"); sp.textContent = `👤 ${user.name}` + (s ? ` · Total : ${s.total_score} · Record : ${s.best_score} · ${s.games} parties` : "");
  const b = document.createElement("button"); b.className = "ghost"; b.textContent = "Déconnexion";
  b.onclick = () => { user = null; localStorage.removeItem("guesser_user"); showUser(); loadLeaderboard(); }; box.append(sp, b);
}
async function saveGame() {
  const msg = $("saveMsg");
  if (!user) { g.pending = true; msg.className = "muted"; msg.textContent = "Connecte-toi (en haut de la page) pour ajouter cette partie à ton score total."; $("login").scrollIntoView?.(); return; }
  msg.className = "muted"; msg.textContent = "Enregistrement…";
  try {
    const s = await rpc("submit_game", {p_user: user.name, p_hash: user.hash, p_results: g.bits}); g.pending = false;
    msg.className = "pos"; msg.textContent = `✔ Partie enregistrée (+${s.score}). Score total : ${s.total_score}.`; showUser(s); loadLeaderboard();
  } catch (e) {
    msg.className = "err"; msg.textContent = e.message;
    if (/Authentification|Mot de passe/.test(e.message)) { user = null; localStorage.removeItem("guesser_user"); g.pending = true; showUser(); }
  }
}
$("loginBtn").onclick = async () => {
  const u = $("u").value.trim(), p = $("p").value, err = $("loginErr"); err.textContent = "";
  if (!/^[A-Za-z0-9_-]{3,20}$/.test(u)) return err.textContent = "Pseudo : 3 à 20 caractères (lettres sans accent, chiffres, - ou _).";
  if (p.length < 4) return err.textContent = "Mot de passe : 4 caractères minimum.";
  try {
    const h = await hash(u, p), s = await rpc("join_or_login", {p_user: u, p_hash: h});
    user = {name: s.username, hash: h}; localStorage.setItem("guesser_user", JSON.stringify(user)); $("p").value = "";
    showUser(s); loadLeaderboard(); if (g && g.pending) saveGame();
  } catch (e) { err.textContent = e.message; }
};
async function rpc(name, body) {
  const headers = {"Content-Type": "application/json", apikey: SB_KEY};
  if (SB_KEY.startsWith("eyJ")) headers.Authorization = "Bearer " + SB_KEY; // les nouvelles clés "publishable" ne sont pas des JWT
  let r; try { r = await fetch(`${SB_URL}/rest/v1/rpc/${name}`, {method: "POST", headers, body: JSON.stringify(body)}); }
  catch (e) { throw new Error("Impossible de joindre Supabase : vérifie SUPABASE_URL dans config.js (" + SB_URL + ")."); }
  const j = await r.json().catch(() => ({}));
  if (r.ok) return j;
  if (j.code === "PGRST202" || r.status === 404) throw new Error("Fonction SQL introuvable : exécute supabase_setup.sql dans Supabase (SQL Editor), puis réessaie.");
  if (r.status === 401 || r.status === 403 || /api key|jwt/i.test(j.message || "")) throw new Error("Clé refusée par Supabase : utilise la clé « anon public » (ou « publishable ») du projet. (" + (j.message || r.status) + ")");
  throw new Error(j.message || j.hint || "Erreur Supabase (HTTP " + r.status + ")");
}

function repo() {
  const c = (window.GUESSER_CONFIG || {}).GITHUB_REPO; if (c) return c;
  const h = location.hostname; if (!h.endsWith(".github.io")) return "";
  return h.split(".")[0] + "/" + (location.pathname.split("/")[1] || h);
}

function tile(a, cls = "", tag = "div") {
  const el = document.createElement(tag); el.className = "tile " + cls;
  if (!a) el.innerHTML = "<b>?</b><i>Slot mystère</i>";
  else { el.innerHTML = `<img src="${encodeURI(a.IconPath || "")}" alt=""><span></span>`; el.querySelector("span").textContent = a.Name; }
  return el;
}

function render(picked) {
  const r = g.round, s = g.s, hid = r.build[r.hidden];
  $("progress").textContent = `Manche ${g.n}/${C.ROUNDS}`;
  $("score").textContent = `Score : ${s.score}  •  Série : ${s.streak}`;
  $("game").style.setProperty("--rar", RAR[r.rarity].c);
  const info = $("info"); info.replaceChildren();
  if (r.c.IconPath) { const im = document.createElement("img"); im.src = encodeURI(r.c.IconPath); im.alt = ""; info.append(im); }
  const tx = document.createElement("div"), nm = document.createElement("b"), meta = document.createElement("div"), bd = document.createElement("span");
  nm.textContent = r.c.Name; meta.className = "muted"; meta.textContent = `${r.build.length} slots • Rareté : `; bd.className = "badge"; bd.textContent = RAR[r.rarity].n;
  meta.append(bd); tx.append(nm, meta); info.append(tx);
  $("build").replaceChildren(...r.build.map((a, i) => i === r.hidden && !r.done ? tile(null, "hidden") : tile(a)));
  $("choices").replaceChildren(...r.choices.map((a, i) => {
    const b = tile(a, r.done ? (a.Id === hid.Id ? "good" : i === picked ? "bad" : "") : "", "button");
    b.disabled = r.done; b.onclick = () => answer(i); return b;
  }));
  const st = Object.entries(C.totalStats(r.build, r.c)).filter(([, v]) => Math.abs(v) >= 0.001)
    .sort((x, y) => ((STAT_ORDER.indexOf(x[0]) + 1) || 1e9) - ((STAT_ORDER.indexOf(y[0]) + 1) || 1e9) || x[0].localeCompare(y[0]));
  $("stats").replaceChildren(...st.map(([k, v]) => { const d = document.createElement("div"); d.className = v >= 0 ? "pos" : "neg"; d.textContent = `${k} : ${+v.toFixed(2)}`; return d; }));
  $("giveUp").hidden = r.done; $("next").hidden = !r.done;
  $("next").textContent = g.n >= C.ROUNDS ? "Terminer" : "Manche suivante";
}

function answer(i) {
  const r = g.round; if (r.done) return;
  const before = g.s.score, ok = i === "-" ? false : r.choices[i].Id === r.build[r.hidden].Id;
  r.done = true; g.answers.push(i); g.bits += ok ? "1" : "0"; C.applyAnswer(g.s, ok);
  const fb = $("feedback"), name = r.build[r.hidden].Name;
  if (ok) { fb.className = "pos"; fb.textContent = `✔ Correct ! C'était ${name} (+${g.s.score - before})`; }
  else { fb.className = i === "-" ? "muted" : "neg"; fb.textContent = i === "-" ? `C'était ${name}.` : `✘ Raté — l'artefact manquant était ${name}.`; }
  render(i);
}
$("giveUp").onclick = () => answer("-");
$("next").onclick = () => { if (g.n >= C.ROUNDS) return finish(); g.n++; $("feedback").textContent = ""; g.round = g.game.nextRound(); render(); };

function startGame() {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0], game = C.createGame(seed, data);
  g = {seed, game, n: 1, s: C.newState(), answers: [], bits: "", round: game.nextRound()};
  $("start").hidden = $("end").hidden = true; $("game").hidden = false; $("feedback").textContent = ""; render();
}

function finish() {
  $("game").hidden = true; $("end").hidden = false;
  const s = g.s; $("result").textContent = `Score : ${s.score} — ${s.correct}/${C.ROUNDS} bonnes réponses, meilleure série ${s.best}.`;
  $("saveMsg").textContent = ""; if (REMOTE) saveGame();
  const body = "Ne modifie pas ce message, il est vérifié automatiquement.\n\n```json\n" + JSON.stringify({seed: g.seed, a: g.answers.join(",")}) + "\n```";
  const r = repo(), a = $("submit");
  a.hidden = !r; $("noRepo").hidden = !!r;
  if (r) a.href = `https://github.com/${r}/issues/new?title=${encodeURIComponent("[score] " + s.score)}&body=${encodeURIComponent(body)}`;
}
$("again").onclick = startGame; $("startBtn").onclick = startGame;

async function loadLeaderboard() {
  const tb = document.querySelector("#lb tbody"), me = user ? user.name.toLowerCase() : "", key = $("sortBy").value;
  let rows = [], failed = false;
  try { const lb = await (await fetch("leaderboard.json?t=" + Date.now())).json(); rows.push(...Object.values(lb.players).map(p => ({...p, total_score: p.total_score ?? p.best_score, verified: true}))); } catch (e) { failed = !REMOTE; }
  if (REMOTE) try { rows.push(...await rpc("leaderboard", {})); setStatus(""); } catch (e) { failed = true; setStatus(e.message); }
  rows.sort((a, b) => b[key] - a[key] || b.total_score - a.total_score);
  tb.replaceChildren(...rows.map((p, i) => { const tr = document.createElement("tr"); if (!p.verified && p.username.toLowerCase() === me) tr.className = "me";
    [i + 1, (p.verified ? "✔ " : "") + p.username, p.total_score, p.best_score, p.games, p.answered ? Math.round(100 * p.correct / p.answered) + " %" : "–", p.best_streak].forEach((v, k) => { const td = document.createElement("td"); td.textContent = v; if (k >= 4) td.className = "xtra"; tr.append(td); }); tr.title = `${p.games} parties • précision ${p.answered ? Math.round(100 * p.correct / p.answered) : 0} % • meilleure série ${p.best_streak}`; return tr; }));
  if (!rows.length) tb.innerHTML = `<tr><td colspan="4" class="muted">${failed ? "Classement indisponible." : "Aucun score pour l'instant."}</td></tr>`;
}
$("sortBy").onchange = loadLeaderboard;

(async () => {
  try {
    const [a, c] = await Promise.all(["data/artifacts.json", "data/containers.json"].map(f => fetch(f).then(r => { if (!r.ok) throw new Error(f + " : HTTP " + r.status); return r.json(); })));
    data = C.prepare(a, c); $("startBtn").disabled = false; $("startBtn").textContent = "Jouer";
  } catch (e) { $("startBtn").textContent = "Indisponible"; $("loadErr").textContent = "Données non chargées (" + e.message + "). Ouvre la page via GitHub Pages ou un serveur web, pas en double-cliquant sur index.html."; }
  if (!REMOTE && (SB_URL || SB_KEY)) setStatus(SB_SECRET ? "Cette clé est une clé SECRÈTE (service_role) : ne la publie jamais. Utilise la clé « anon public » / « publishable » dans config.js." : !SB_URL ? "SUPABASE_URL est vide dans config.js (ex : https://xxxx.supabase.co)." : "SUPABASE_ANON_KEY est vide dans config.js.");
  showUser(); loadLeaderboard();
})();
