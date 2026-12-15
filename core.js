// Logique du jeu partagée navigateur / Node (l'Action GitHub rejoue les parties avec ce même fichier).
(function (root, factory) { if (typeof module === "object" && module.exports) module.exports = factory(); else root.GuesserCore = factory(); })(this, function () {
  const RARITIES = ["Ordinary","Unordinary","Special","Rare","Exclusive","Legendaire"];
  const MULT = {Ordinary:1/1.45,Unordinary:1.15/1.45,Special:1.3/1.45,Rare:1,Exclusive:1.6/1.45,Legendaire:1.75/1.45};
  const ENV = new Set(["Radiation","Psy-emission","Bioinfection","Temperature"]);
  const NO_PROTECT = new Set(["Frost","Vitality","BulletResistance","Heal Effectiveness"]);
  const CHOICES = 5, ROUNDS = 10;

  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function prepare(artifacts, containers) {
    const seen = new Set();
    return {artifacts: artifacts.filter(a => !seen.has(a.Id) && seen.add(a.Id)), containers: containers.filter(c => c.ArtifactSlots > 0)};
  }

  function totalStats(build, container) {
    const eff = container.Effectiveness ?? 1, inner = container.InnerProtection ?? 0, tot = {}, art = {};
    for (const [k, v] of Object.entries(container.Stats || {})) tot[k] = (tot[k] || 0) + v;
    for (const a of build) {
      const m = MULT[a.rarity] ?? 1;
      for (const [k, v] of Object.entries(a.Bonus || {})) art[k] = (art[k] || 0) + v * (ENV.has(k) ? m : m * eff);
      for (const [k, v] of Object.entries(a.Malus || {})) art[k] = (art[k] || 0) - v * m;
    }
    for (const [k, v] of Object.entries(art)) tot[k] = (tot[k] || 0) + (!NO_PROTECT.has(k) && v < 0 ? v * (1 - inner) : v);
    return tot;
  }

  // Une partie = une graine. Les manches ne dépendent que de la graine, jamais des réponses.
  function createGame(seed, data) {
    const rng = mulberry32(seed), rnd = n => Math.floor(rng() * n);
    const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    return {nextRound() {
      const c = data.containers[rnd(data.containers.length)], rarity = RARITIES[rnd(RARITIES.length)];
      const build = shuffle(data.artifacts).slice(0, Math.max(2, Math.min(c.ArtifactSlots, data.artifacts.length))).map(a => ({...a, rarity}));
      const hidden = rnd(build.length), ids = new Set(build.map(a => a.Id));
      const decoys = shuffle(data.artifacts.filter(a => !ids.has(a.Id))).slice(0, CHOICES - 1);
      return {c, build, hidden, rarity, choices: shuffle([...decoys, build[hidden]])};
    }};
  }

  // Score d'une réponse : 100 + 25 par bonne réponse consécutive précédente.
  function applyAnswer(s, correct) {
    s.answered++;
    if (correct) { s.streak++; s.correct++; s.best = Math.max(s.best, s.streak); s.score += 100 + 25 * (s.streak - 1); } else s.streak = 0;
    return s;
  }
  const newState = () => ({score: 0, streak: 0, best: 0, correct: 0, answered: 0});

  // answers : tableau de 10 index de choix (0-4) ou "-" (abandon)
  function verify(seed, answers, data) {
    if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) throw new Error("graine invalide");
    if (!Array.isArray(answers) || answers.length !== ROUNDS || !answers.every(a => a === "-" || (Number.isInteger(+a) && +a >= 0 && +a < CHOICES))) throw new Error("réponses invalides");
    const g = createGame(seed, data), s = newState();
    answers.forEach(a => { const r = g.nextRound(); applyAnswer(s, a !== "-" && r.choices[+a].Id === r.build[r.hidden].Id); });
    return s;
  }
  return {RARITIES, CHOICES, ROUNDS, prepare, totalStats, createGame, applyAnswer, newState, verify};
});
