// Motorun ürettiği fiilleri Kur'an'daki fiillerle iskelet düzeyinde karşılaştırır.
// node scripts/validate_sarf.js [ayrıntı sayısı]
const fs = require("fs"), path = require("path");
const S = require("../js/sarf.js");
const dir = path.join(__dirname, "..", "data", "r");
const skel = (s) => s.normalize("NFC").replace(/\u0654/g, "ء")
  .replace(/[ً-ٰٟۖ-ۭـ]/g, "")
  .replace(/[ٱاآ]/g, "").replace(/[أإؤئء]/g, "ء").replace(/ى/g, "ي").replace(/\s/g, "");
const PGN = { "2D": "2MD", "3D": "3MD" };
let total = 0, ok = 0, byForm = {}, bad = [];
for (const f of fs.readdirSync(dir)) {
  const raw = fs.readFileSync(path.join(dir, f), "utf8");
  const d = JSON.parse(raw.slice(raw.indexOf(",") + 1, raw.lastIndexOf(")")));
  for (const [lemma, x] of Object.entries(d.l)) {
    if (x.c !== "V" || !x.vf) continue;
    for (const [key, text] of Object.entries(x.t)) {
      let [, tense, voice, pgn, mood] = key.split("|");
      pgn = PGN[pgn] || pgn;
      let gen;
      try {
        if (tense === "PERF") gen = S.perfect(d.root, x.vf, voice, x.b);
        else if (tense === "IMPF") gen = S.imperfect(d.root, x.vf, voice, mood === "SUBJ" ? "SUBJ" : mood === "JUS" ? "JUS" : "IND", x.b);
        else gen = S.imperative(d.root, x.vf, x.b);
      } catch (e) { gen = null; }
      const g = gen && gen[pgn];
      total++;
      const k = "VF" + x.vf;
      byForm[k] = byForm[k] || [0, 0];
      byForm[k][1]++;
      // Kur'an'daki fiil önüne bağlı harf (sa-, le-) almış olabilir: sonu eşleşmesi yeterli
      if (g && skel(text).endsWith(skel(g))) { ok++; byForm[k][0]++; }
      else bad.push([d.root, x.vf, (x.b || []).join(""), key, text, g]);
    }
  }
}
console.log(`Uyum: ${ok}/${total} (%${(100 * ok / total).toFixed(1)})`);
for (const k of Object.keys(byForm).sort()) console.log(k, byForm[k].join("/"));
const n = +(process.argv[2] || 40);
for (const b of bad.sort(() => Math.random() - 0.5).slice(0, n)) console.log(b.join("  "));
