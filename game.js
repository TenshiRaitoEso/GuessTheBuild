"use strict";
const $ = id => document.getElementById(id);
const CFG = window.GUESSER_CONFIG || {};
const REMOTE = !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);
const RARITIES = ["Ordinary","Unordinary","Special","Rare","Exclusive","Legendaire"];
const RARITY_MULT = {Ordinary:1/1.45,Unordinary:1.15/1.45,Special:1.3/1.45,Rare:1,Exclusive:1.6/1.45,Legendaire:1.75/1.45};
const ENV = new Set(["Radiation","Psy-emission","Bioinfection","Temperature"]);
const NO_PROTECT = new Set(["Frost","Vitality","BulletResistance","Heal Effectiveness"]);
const STAT_ORDER = ["Vitality","BulletResistance","MovementSpeed","RunningSpeed","CarryWeight","StaminaRegen","Heal Effectiveness","Radiation","Stamina","HealthRegen","Laceration protection","Explosion protection","Radiation protection","Thermal protection","Bio protection","Psy protection","Bleeding protection","Temperature","Bioinfection","Psy-emission","Resistance electricity","Resistance fire","Resistance chemical","PeriodicHealing","Frost","Bleeding","ReactBurns","ReactCheBurn","ReactElec","ReactLac"];
const CHOICES = 5, ROUNDS = 10;
let artifacts = [], containers = [], user = null, g = null;

const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const icon = p => p ? encodeURI(p) : "";

// ── Calcul des stats (port de BuildCalculator.ComputeTotalStats) ──
function totalStats(build, container) {
  const eff = container.Effectiveness ?? 1, inner = container.InnerProtection ?? 0, tot = {}, art = {};
  for (const [k, v] of Object.entries(container.Stats || {})) tot[k] = (tot[k] || 0) + v;
  for (const a of build) {
    const m = RARITY_MULT[a.rarity] ?? 1;
    for (const [k, v] of Object.entries(a.Bonus || {})) art[k] = (art[k] || 0) + v * (ENV.has(k) ? m : m * eff);
    for (const [k, v] of Object.entries(a.Malus || {})) art[k] = (art[k] || 0) - v * m;
  }
  for (const [k, v] of Object.entries(art)) tot[k] = (tot[k] || 0) + (!NO_PROTECT.has(k) && v < 0 ? v * (1 - inner) : v);
  return tot;
}

// ── Manche (port de NewGuesserRound_Click) ──
function newRound() {
  const valid = containers.filter(c => c.ArtifactSlots > 0);
  const c = valid[rnd(valid.length)];
  const rarity = RARITIES[rnd(RARITIES.length)];
  const build = shuffle(artifacts).slice(0, Math.max(2, Math.min(c.ArtifactSlots, artifacts.length))).map(a => ({...a, rarity}));
  const hidden = rnd(build.length), ids = new Set(build.map(a => a.Id));
  const decoys = shuffle(artifacts.filter(a => !ids.has(a.Id))).slice(0, CHOICES - 1);
  g.round = {c, build, hidden, rarity, choices: shuffle([...decoys, build[hidden]]), done: false};
  render();
}

function tile(a, cls = "", tag = "div") {
  const el = document.createElement(tag); el.className = "tile " + cls;
  if (!a) el.innerHTML = "<b>?</b><i>Slot mystère</i>";
  else el.innerHTML = `<img src="${icon(a.IconPath)}" alt=""><span></span>`, el.querySelector("span").textContent = a.Name;
  return el;
}

function render(picked) {
  const r = g.round;
  $("progress").textContent = `Manche ${g.n}/${ROUNDS}`;
  $("score").textContent = `Score : ${g.score}  •  Série : ${g.streak}`;
  $("summary").textContent = `Container : ${r.c.Name}  •  Slots : ${r.build.length}  •  Rareté : ${r.rarity}`;
  $("build").replaceChildren(...r.build.map((a, i) => i === r.hidden && !r.done ? tile(null, "hidden") : tile(a)));
  const hid = r.build[r.hidden];
  $("choices").replaceChildren(...r.choices.map(a => {
    const cls = r.done ? (a.Id === hid.Id ? "good" : a.Id === picked ? "bad" : "") : "";
    const b = tile(a, cls, "button"); b.disabled = r.done; b.onclick = () => answer(a.Id); return b;
  }));
  const st = Object.entries(totalStats(r.build, r.c)).filter(([, v]) => Math.abs(v) >= 0.001)
    .sort((x, y) => ((STAT_ORDER.indexOf(x[0]) + 1) || 1e9) - ((STAT_ORDER.indexOf(y[0]) + 1) || 1e9) || x[0].localeCompare(y[0]));
  $("stats").replaceChildren(...st.map(([k, v]) => { const d = document.createElement("div"); d.className = v >= 0 ? "pos" : "neg"; d.textContent = `${k} : ${+v.toFixed(2)}`; return d; }));
  $("giveUp").hidden = r.done; $("next").hidden = !r.done;
  $("next").textContent = g.n >= ROUNDS ? "Terminer" : "Manche suivante";
}

function answer(id) {
  const r = g.round, hid = r.build[r.hidden]; if (r.done) return;
  r.done = true; g.answered++;
  const fb = $("feedback");
  if (id === hid.Id) {
    g.streak++; g.correct++; g.best = Math.max(g.best, g.streak);
    const pts = 100 + 25 * (g.streak - 1); g.score += pts;
    fb.className = "pos"; fb.textContent = `✔ Correct ! C'était ${hid.Name} (+${pts})`;
  } else {
    g.streak = 0; fb.className = "neg"; fb.textContent = `✘ Raté — l'artefact manquant était ${hid.Name}.`;
  }
  render(id);
}
$("giveUp").onclick = () => { const r = g.round; r.done = true; g.answered++; g.streak = 0; $("feedback").className = "muted"; $("feedback").textContent = `C'était ${r.build[r.hidden].Name}.`; render(); };
$("next").onclick = () => { if (g.n >= ROUNDS) return finish(); g.n++; $("feedback").textContent = ""; newRound(); };

function startGame() {
  g = {n: 1, score: 0, streak: 0, best: 0, correct: 0, answered: 0};
  $("end").hidden = true; $("game").hidden = false; $("feedback").textContent = ""; newRound();
}
async function finish() {
  $("game").hidden = true; $("end").hidden = false;
  $("result").textContent = "Enregistrement du score…";
  let msg = `Score : ${g.score} — ${g.correct}/${ROUNDS} bonnes réponses, meilleure série ${g.best}.`;
  try { const s = await api.submit(g); msg += ` Ton record : ${s.best_score}.`; } catch (e) { msg += ` (Score non enregistré : ${e.message})`; }
  $("result").textContent = msg; loadLeaderboard();
}
$("again").onclick = startGame;

// ── Comptes + classement : Supabase (RPC) ou mode local ──
const hash = async (u, p) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`guesser:${u.toLowerCase()}:${p}`)))].map(b => b.toString(16).padStart(2, "0")).join("");
async function rpc(name, body) {
  const r = await fetch(`${CFG.SUPABASE_URL}/rest/v1/rpc/${name}`, {method: "POST", headers: {"Content-Type": "application/json", apikey: CFG.SUPABASE_ANON_KEY, Authorization: "Bearer " + CFG.SUPABASE_ANON_KEY}, body: JSON.stringify(body)});
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.message || "Erreur serveur"); return j;
}
const LS = {get: () => JSON.parse(localStorage.getItem("guesser_players") || "{}"), set: v => localStorage.setItem("guesser_players", JSON.stringify(v))};
const api = REMOTE ? {
  login: (u, h) => rpc("join_or_login", {p_user: u, p_hash: h}),
  submit: gm => rpc("submit_game", {p_user: user.name, p_hash: user.hash, p_score: gm.score, p_correct: gm.correct, p_answered: gm.answered, p_streak: gm.best}),
  board: () => rpc("leaderboard", {})
} : {
  async login(u, h) { const d = LS.get(), k = u.toLowerCase(); if (!d[k]) d[k] = {username: u, hash: h, best_score: 0, games: 0, correct: 0, answered: 0, best_streak: 0}; if (d[k].hash !== h) throw new Error("Mot de passe incorrect"); LS.set(d); return d[k]; },
  async submit(gm) { const d = LS.get(), p = d[user.name.toLowerCase()]; p.best_score = Math.max(p.best_score, gm.score); p.games++; p.correct += gm.correct; p.answered += gm.answered; p.best_streak = Math.max(p.best_streak, gm.best); LS.set(d); return p; },
  async board() { return Object.values(LS.get()).sort((a, b) => b.best_score - a.best_score).map(({hash, ...p}) => p); }
};

async function loadLeaderboard() {
  const tb = document.querySelector("#lb tbody");
  try {
    const rows = await api.board();
    tb.replaceChildren(...rows.map((p, i) => { const tr = document.createElement("tr"); if (user && p.username.toLowerCase() === user.name.toLowerCase()) tr.className = "me";
      [i + 1, p.username, p.best_score, p.games, p.answered ? Math.round(100 * p.correct / p.answered) + " %" : "–", p.best_streak].forEach(v => { const td = document.createElement("td"); td.textContent = v; tr.append(td); }); return tr; }));
  } catch (e) { tb.innerHTML = `<tr><td colspan="6">Classement indisponible : ${e.message}</td></tr>`; }
}

$("loginBtn").onclick = async () => {
  const u = $("u").value.trim(), p = $("p").value; $("loginErr").textContent = "";
  if (!/^[\p{L}\p{N}_-]{3,20}$/u.test(u)) return $("loginErr").textContent = "Pseudo : 3 à 20 lettres, chiffres, - ou _.";
  if (p.length < 4) return $("loginErr").textContent = "Mot de passe trop court.";
  try { const h = await hash(u, p); const s = await api.login(u, h); user = {name: s.username || u, hash: h};
    $("user").textContent = "👤 " + user.name; $("login").hidden = true; loadLeaderboard(); startGame();
  } catch (e) { $("loginErr").textContent = e.message; }
};

(async () => {
  $("modeNote").textContent = REMOTE ? "" : "Mode local : le classement n'est visible que dans ce navigateur (voir README pour activer le classement en ligne).";
  [artifacts, containers] = await Promise.all(["data/artifacts.json", "data/containers.json"].map(f => fetch(f).then(r => r.json())));
  const seen = new Set(); artifacts = artifacts.filter(a => !seen.has(a.Id) && seen.add(a.Id));
  loadLeaderboard();
})();
