// Lancé par l'Action : rejoue la partie soumise dans l'issue et met à jour docs/leaderboard.json.
const fs = require("fs"), path = require("path");
// Le site est dans docs/ (recommandé) ou directement à la racine du dépôt.
const root = path.join(__dirname, "../..");
const docs = fs.existsSync(path.join(root, "docs", "core.js")) ? path.join(root, "docs") : root;
const core = require(path.join(docs, "core.js"));
const out = msg => { fs.writeFileSync("result.txt", msg); console.log(msg); };
try {
  const user = process.env.ISSUE_USER; if (!user) throw new Error("auteur inconnu");
  const m = (process.env.ISSUE_BODY || "").match(/\{[^{}]*\}/); if (!m) throw new Error("aucune donnée de partie trouvée dans l'issue");
  const sub = JSON.parse(m[0]);
  const answers = String(sub.a).split(",").map(x => x.trim());
  const rd = f => JSON.parse(fs.readFileSync(path.join(docs, "data", f), "utf8").replace(/^\uFEFF/, ""));
  const data = core.prepare(rd("artifacts.json"), rd("containers.json"));
  const lbPath = path.join(docs, "leaderboard.json");
  const lb = JSON.parse(fs.readFileSync(lbPath, "utf8"));
  if (lb.seeds.includes(sub.seed)) throw new Error("cette partie (graine) a déjà été soumise");
  const s = core.verify(sub.seed, answers, data);
  const p = lb.players[user.toLowerCase()] ||= {username: user, total_score: 0, best_score: 0, games: 0, correct: 0, answered: 0, best_streak: 0};
  p.username = user; p.total_score = (p.total_score ?? 0) + s.score; p.best_score = Math.max(p.best_score, s.score); p.games++; p.correct += s.correct; p.answered += s.answered; p.best_streak = Math.max(p.best_streak, s.best);
  lb.seeds.push(sub.seed);
  fs.writeFileSync(lbPath, JSON.stringify(lb, null, 1) + "\n");
  out(`✅ Partie vérifiée : **${s.score} points** (${s.correct}/${s.answered}, meilleure série ${s.best}). Ton record : ${p.best_score}. Le classement sera mis à jour d'ici une minute.`);
} catch (e) { out(`❌ Score refusé : ${e.message}`); process.exitCode = 1; }
