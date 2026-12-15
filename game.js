"use strict";
const $ = id => document.getElementById(id), C = GuesserCore;
const STAT_ORDER = ["Vitality","BulletResistance","MovementSpeed","RunningSpeed","CarryWeight","StaminaRegen","Heal Effectiveness","Radiation","Stamina","HealthRegen","Laceration protection","Explosion protection","Radiation protection","Thermal protection","Bio protection","Psy protection","Bleeding protection","Temperature","Bioinfection","Psy-emission","Resistance electricity","Resistance fire","Resistance chemical","PeriodicHealing","Frost","Bleeding","ReactBurns","ReactCheBurn","ReactElec","ReactLac"];
let data, g = null;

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
  $("summary").textContent = `Container : ${r.c.Name}  •  Slots : ${r.build.length}  •  Rareté : ${r.rarity}`;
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
  r.done = true; g.answers.push(i); C.applyAnswer(g.s, ok);
  const fb = $("feedback"), name = r.build[r.hidden].Name;
  if (ok) { fb.className = "pos"; fb.textContent = `✔ Correct ! C'était ${name} (+${g.s.score - before})`; }
  else { fb.className = i === "-" ? "muted" : "neg"; fb.textContent = i === "-" ? `C'était ${name}.` : `✘ Raté — l'artefact manquant était ${name}.`; }
  render(i);
}
$("giveUp").onclick = () => answer("-");
$("next").onclick = () => { if (g.n >= C.ROUNDS) return finish(); g.n++; $("feedback").textContent = ""; g.round = g.game.nextRound(); render(); };

function startGame() {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0], game = C.createGame(seed, data);
  g = {seed, game, n: 1, s: C.newState(), answers: [], round: game.nextRound()};
  $("start").hidden = $("end").hidden = true; $("game").hidden = false; $("feedback").textContent = ""; render();
}

function finish() {
  $("game").hidden = true; $("end").hidden = false;
  const s = g.s; $("result").textContent = `Score : ${s.score} — ${s.correct}/${C.ROUNDS} bonnes réponses, meilleure série ${s.best}.`;
  const body = "Ne modifie pas ce message, il est vérifié automatiquement.\n\n```json\n" + JSON.stringify({seed: g.seed, a: g.answers.join(",")}) + "\n```";
  const r = repo(), a = $("submit");
  a.hidden = !r; $("noRepo").hidden = !!r;
  if (r) a.href = `https://github.com/${r}/issues/new?title=${encodeURIComponent("[score] " + s.score)}&body=${encodeURIComponent(body)}`;
}
$("again").onclick = startGame; $("startBtn").onclick = startGame;

async function loadLeaderboard() {
  const tb = document.querySelector("#lb tbody");
  try {
    const lb = await (await fetch("leaderboard.json?t=" + Date.now())).json();
    const rows = Object.values(lb.players).sort((a, b) => b.best_score - a.best_score);
    tb.replaceChildren(...rows.map((p, i) => { const tr = document.createElement("tr");
      [i + 1, p.username, p.best_score, p.games, p.answered ? Math.round(100 * p.correct / p.answered) + " %" : "–", p.best_streak].forEach(v => { const td = document.createElement("td"); td.textContent = v; tr.append(td); }); return tr; }));
    if (!rows.length) tb.innerHTML = '<tr><td colspan="6" class="muted">Aucun score pour l\'instant.</td></tr>';
  } catch (e) { tb.innerHTML = '<tr><td colspan="6">Classement indisponible.</td></tr>'; }
}

(async () => {
  try {
    const [a, c] = await Promise.all(["data/artifacts.json", "data/containers.json"].map(f => fetch(f).then(r => { if (!r.ok) throw new Error(f + " : HTTP " + r.status); return r.json(); })));
    data = C.prepare(a, c); $("startBtn").disabled = false; $("startBtn").textContent = "Jouer";
  } catch (e) { $("startBtn").textContent = "Indisponible"; $("loadErr").textContent = "Données non chargées (" + e.message + "). Ouvre la page via GitHub Pages ou un serveur web, pas en double-cliquant sur index.html."; }
  loadLeaderboard();
})();
