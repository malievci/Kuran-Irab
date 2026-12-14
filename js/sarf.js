/* Sarf motoru: kök + bab bilgisinden fiil çekimlerini ve türemiş isimleri kural ile üretir.
 * Tarayıcıda window.Sarf, Node'da module.exports olarak kullanılır.
 *
 * Gösterim: kelime, {c: harf, v: hareke, s: şedde, r: kök rolü} parçalarından oluşan bir dizidir.
 * Hareke: "a" fetha, "i" kesra, "u" damme, "0" sükûn, "" hareke yok (uzatma harfi / sessiz elif).
 */
(function (root) {
  "use strict";

  const MARK = { a: "َ", i: "ِ", u: "ُ", "0": "ْ", "": "" };
  const SHADDA = "ّ";
  const WEAK = "وي";
  const LONG_OF = { a: "ا", i: "ي", u: "و" };

  // 14 sîga, geleneksel sırayla
  const SIGA = [
    ["3MS", "هُوَ", "Müfred müzekker gâib"],
    ["3MD", "هُمَا", "Tesniye müzekker gâib"],
    ["3MP", "هُمْ", "Cemi müzekker gâib"],
    ["3FS", "هِيَ", "Müfred müennes gâibe"],
    ["3FD", "هُمَا", "Tesniye müennes gâibe"],
    ["3FP", "هُنَّ", "Cemi müennes gâibe"],
    ["2MS", "أَنْتَ", "Müfred müzekker muhâtab"],
    ["2MD", "أَنْتُمَا", "Tesniye müzekker muhâtab"],
    ["2MP", "أَنْتُمْ", "Cemi müzekker muhâtab"],
    ["2FS", "أَنْتِ", "Müfred müennes muhâtaba"],
    ["2FD", "أَنْتُمَا", "Tesniye müennes muhâtaba"],
    ["2FP", "أَنْتُنَّ", "Cemi müennes muhâtaba"],
    ["1S", "أَنَا", "Nefs-i mütekellim"],
    ["1P", "نَحْنُ", "Mütekellim maa'l-gayr"],
  ];

  // Kalıp çözücü: "Fa E~a L" -> parçalar. F/E/L/Q kök harfleri, diğerleri Arapça harf.
  function pat(str, R) {
    return str.split(" ").filter(Boolean).map((t) => {
      let c = t[0], rest = t.slice(1), s = false, r = "";
      if ("FELQ".includes(c)) { r = c; c = R[c]; }
      if (rest[0] === "~") { s = true; rest = rest.slice(1); }
      return { c, v: rest, s, r };
    });
  }

  // ---- Fiil kalıpları ----
  // Mâzî (malum / meçhul) gövdesi, L harfinin harekesi eklerle verilir.
  const PERF = {
    1: ["Fa E# L", "Fu Ei L"],
    2: ["Fa E~a L", "Fu E~i L"],
    3: ["Fa ا Ea L", "Fu و Ei L"],
    4: ["أa F0 Ea L", "أu F0 Ei L"],
    5: ["تa Fa E~a L", "تu Fu E~i L"],
    6: ["تa Fa ا Ea L", "تu Fu و Ei L"],
    7: ["اi ن0 Fa Ea L", "اu ن0 Fu Ei L"],
    8: ["اi F0 تa Ea L", "اu F0 تu Ei L"],
    9: ["اi F0 Ea La L", null],
    10: ["اi س0 تa F0 Ea L", "اu س0 تu F0 Ei L"],
    11: ["Fa E0 La Q", "Fu E0 Li Q"], // dörtlü mücerred (fa'lele)
    12: ["تa Fa E0 La Q", "تu Fu E0 Li Q"], // dörtlü mezîd (tefa'lele)
  };
  // Muzâri gövdesi (önekten sonra) ve önek harekesi
  const IMPF = {
    1: ["F0 E# L", "F0 Ea L", "a"],
    2: ["Fa E~i L", "Fa E~a L", "u"],
    3: ["Fa ا Ei L", "Fa ا Ea L", "u"],
    4: ["F0 Ei L", "F0 Ea L", "u"],
    5: ["تa Fa E~a L", "تa Fa E~a L", "a"],
    6: ["تa Fa ا Ea L", "تa Fa ا Ea L", "a"],
    7: ["ن0 Fa Ei L", "ن0 Fa Ea L", "a"],
    8: ["F0 تa Ei L", "F0 تa Ea L", "a"],
    9: ["F0 Ea Li L", null, "a"],
    10: ["س0 تa F0 Ei L", "س0 تa F0 Ea L", "a"],
    11: ["Fa E0 Li Q", "Fa E0 La Q", "u"],
    12: ["تa Fa E0 La Q", "تa Fa E0 La Q", "a"],
  };

  // Mâzî ekleri: [L harekesi, ek]
  const PERF_SUF = {
    "3MS": ["a", ""], "3MD": ["a", "ا"], "3MP": ["u", "و ا"],
    "3FS": ["a", "ت0"], "3FD": ["a", "تa ا"], "3FP": ["0", "نa"],
    "2MS": ["0", "تa"], "2MD": ["0", "تu مa ا"], "2MP": ["0", "تu م0"],
    "2FS": ["0", "تi"], "2FD": ["0", "تu مa ا"], "2FP": ["0", "تu ن~a"],
    "1S": ["0", "تu"], "1P": ["0", "نa ا"],
  };
  // Muzâri önekleri ve ekleri (merfû, mansûb, meczûm)
  const IMPF_PRE = {
    "3MS": "ي", "3MD": "ي", "3MP": "ي", "3FS": "ت", "3FD": "ت", "3FP": "ي",
    "2MS": "ت", "2MD": "ت", "2MP": "ت", "2FS": "ت", "2FD": "ت", "2FP": "ت", "1S": "أ", "1P": "ن",
  };
  const SING = { IND: ["u", ""], SUBJ: ["a", ""], JUS: ["0", ""] };
  const IMPF_SUF = {
    S: SING,
    D: { IND: ["a", "ا نi"], SUBJ: ["a", "ا"], JUS: ["a", "ا"] },
    MP: { IND: ["u", "و نa"], SUBJ: ["u", "و ا"], JUS: ["u", "و ا"] },
    FP: { IND: ["0", "نa"], SUBJ: ["0", "نa"], JUS: ["0", "نa"] },
    FS2: { IND: ["i", "ي نa"], SUBJ: ["i", "ي"], JUS: ["i", "ي"] },
  };
  function impfSufGroup(p) {
    if (p === "2FS") return "FS2";
    if (p.endsWith("D")) return "D";
    if (p.endsWith("MP")) return "MP";
    if (p.endsWith("FP")) return "FP";
    return "S";
  }

  // ---- Ses kuralları ----
  function lastIdx(w, r) { for (let i = w.length - 1; i >= 0; i--) if (w[i].r === r) return i; return -1; }

  function applyRules(w, ctx) {
    const { R, form, voice, tense } = ctx;
    const weakE = WEAK.includes(R.E) && !WEAK.includes(R.L) && [1, 4, 7, 8, 10].includes(form);
    const weakL = WEAK.includes(R.L) && form <= 10;

    // İfti'âl (8.) bâbında te harfinin benzeşmesi
    if (form === 8) {
      const fi = w.findIndex((t) => t.r === "F"), ti = fi + 1;
      const F = R.F;
      if (w[ti] && w[ti].c === "ت" && !w[ti].r) {
        if ("صضطظ".includes(F)) w[ti].c = "ط";
        else if ("دذز".includes(F)) w[ti].c = "د";
        if (F === "و" || F === "ي" || F === "ت" || (F === "ء" && R.E === "خ" && R.L === "ذ")) w[fi].c = "ت";
        if (F === "ذ" || F === "د") w[fi].c = "د";
        if (F === "ط") w[fi].c = "ط";
        if (w[fi].c === w[ti].c) { w[ti].s = true; w.splice(fi, 1); }
      }
    }

    // Muzaaf (orta ve son harf aynı): ikisi de harekeli ise idgam
    if ((R.E === R.L && !WEAK.includes(R.E) && [1, 3, 4, 6, 7, 8, 10].includes(form)) || form === 9) {
      const li = lastIdx(w, "L"), ei = li - 1;
      if (ei >= 0 && w[ei].r && w[ei].v && w[ei].v !== "0" && w[li].v && w[li].v !== "0") {
        const prev = w[ei - 1];
        if (prev && prev.v === "0") prev.v = w[ei].v;
        w[li].s = true;
        w.splice(ei, 1);
      }
    }

    // رأى: muzâride (1. bâb) ve if'âl bâbında hemze düşer: yer'â -> yerâ, er'â -> erâ
    if (R.F === "ر" && R.E === "ء" && R.L === "ي" && (form === 4 || (form === 1 && tense !== "PERF"))) {
      const ei = w.findIndex((t) => t.r === "E");
      if (ei > 0) { w[ei - 1].v = w[ei].v; w.splice(ei, 1); }
    }

    // Misâl (ilk harf vav): 1. bâb malum muzâride vav düşer
    if (form === 1 && R.F === "و" && voice === "ACT" && tense !== "PERF" && ctx.dropW) {
      const fi = w.findIndex((t) => t.r === "F");
      if (fi >= 0) w.splice(fi, 1);
    }

    // Ecvef (orta harf illetli)
    if (weakE) {
      const ei = w.findIndex((t) => t.r === "E");
      const prev = w[ei - 1], e = w[ei];
      let longFrom = null;
      if (prev && prev.v === "0" && e.v && e.v !== "0") { // nakil: yakwulu -> yakûlu
        prev.v = e.v; e.c = LONG_OF[e.v]; e.v = ""; e.r = "e"; longFrom = "naql";
      } else if (prev && prev.v === "a" && e.v && e.v !== "0") { // kavele -> kâle
        e.c = "ا"; e.v = ""; e.r = "e"; longFrom = "perf";
      } else if (prev && prev.v === "u" && e.v === "i") { // kuvile -> kîle
        prev.v = "i"; e.c = "ي"; e.v = ""; e.r = "e";
      }
      // Kapalı hecede uzatma harfi düşer: kâl+tu -> kultu, yekûl -> yekul
      const ni = w.findIndex((t) => t.r === "e");
      if (ni >= 0) {
        const nx = w[ni + 1];
        const closed = nx && (nx.v === "0" || (nx.v === "" && !nx.r && ni + 2 >= w.length) || nx.s);
        if (nx && nx.r === "L" && (nx.v === "0" || nx.v === "")) {
          if (form === 1 && tense === "PERF" && voice === "ACT" && longFrom === "perf") {
            w[ni - 1].v = R.E === "و" && ctx.pv === "a" ? "u" : "i";
          }
          w.splice(ni, 1);
        } else if (closed && nx.r === "L") {
          w.splice(ni, 1);
        }
      }
    }

    // Nâkıs (son harf illetli)
    if (weakL) {
      const li = lastIdx(w, "L");
      const L = w[li], P = w[li - 1], N = w[li + 1];
      const keepW = form === 1 && voice === "ACT" && ((tense === "PERF" && ctx.pv === "a") || (tense !== "PERF" && ctx.iv === "u"));
      if (L.c === "و" && !keepW) L.c = "ي";
      if (L.c === "و" && P && P.v === "i") L.c = "ي";
      const pv = P ? P.v : "";
      const X = L.v;
      const end = !N;
      const nLongW = N && N.c === "و" && N.v === "" && !N.r;
      const nLongY = N && N.c === "ي" && N.v === "" && !N.r;
      if (pv === "a") {
        if (end && X !== "0") { L.c = L.c === "و" ? "ا" : "ى"; L.v = ""; }
        else if (end && X === "0") w.splice(li, 1);
        else if (X === "a" && N.c === "ت" && (N.v === "0" || (w[li + 2] && w[li + 2].c === "ا"))) w.splice(li, 1);
        else if (X === "u" && nLongW) { w.splice(li, 1); N.v = "0"; }
        else if (X === "i" && nLongY) { w.splice(li, 1); N.v = "0"; }
      } else if (pv === "u" || pv === "i") {
        if (end && X === "u") L.v = "";
        else if (end && X === "0") w.splice(li, 1);
        else if (end && X === "a") { /* yed'uve, yermiye */ }
        else if (X === "u" && nLongW) { w.splice(li, 1); P.v = "u"; }
        else if (X === "i" && nLongY) { w.splice(li, 1); P.v = "i"; }
        else if (X === "0") { L.v = ""; if (pv === "u" && L.c === "ي") L.c = "و"; }
      }
    }
    // Aynı iki ünsüz yan yana (ilki sükûnlu): idgam -> kün+nâ = künnâ, mit+tüm = müttüm
    for (let i = 0; i < w.length - 1; i++) {
      const a = w[i], b = w[i + 1];
      if (a.c === b.c && a.v === "0" && !"اوي".includes(a.c) && b.v !== "0" && !b.s) {
        b.s = true; w.splice(i, 1); i--;
      }
    }
    return w;
  }

  // ---- Yazıma dönüştürme (hemze kürsüsü vb.) ----
  function render(w) {
    let out = "";
    for (let i = 0; i < w.length; i++) {
      const t = w[i], p = w[i - 1], n = w[i + 1];
      let c = t.c;
      if (c === "ء" || c === "أ" && t.r) {
        c = hamzaSeat(w, i);
      }
      // kelime başında iki hemze: أُءْ -> أُو , إِءْ -> إِي
      if (i === 0 && "أإ".includes(c) && n && n.c === "ء" && n.v === "0" && t.v !== "a") {
        out += c + MARK[t.v] + (t.v === "u" ? "و" : "ي"); i++; continue;
      }
      // أَ + ا  ya da  أَ + ءْ  -> آ
      if ((c === "أ") && t.v === "a" && n && ((n.c === "ا" && n.v === "") || ((n.c === "ء") && n.v === "0"))) {
        out += "آ"; i++; continue;
      }
      // uzatma harflerinde sükûn yazılmaz
      let v = t.v;
      if (v === "0" && p && ((c === "و" && p.v === "u") || (c === "ي" && p.v === "i"))) v = "";
      if (c === "و" && v === "0" && p && p.v === "i") { c = "ي"; v = ""; }
      out += c + (t.s ? SHADDA : "") + MARK[v || ""];
    }
    return out.normalize("NFC");
  }

  function hamzaSeat(w, i) {
    const t = w[i], p = w[i - 1], n = w[i + 1];
    if (i === 0) return t.v === "i" ? "إ" : "أ";
    const pv = p.v, isLongP = p.v === "" && "اوي".includes(p.c);
    if (t.v === "0") return pv === "u" ? "ؤ" : pv === "i" ? "ئ" : "أ";
    if (!n) {
      if (pv === "0" || isLongP) return "ء";
      return pv === "u" ? "ؤ" : pv === "i" ? "ئ" : "أ";
    }
    if (t.v === "i" || pv === "i" || (p.c === "ي" && (isLongP || pv === "0"))) return "ئ";
    if (t.v === "u" || pv === "u") return isLongP ? "ء" : "ؤ";
    if (isLongP) return "ء";
    return "أ";
  }

  function clone(a) { return a.map((t) => ({ ...t })); }
  function roleMap(root) {
    const r = [...root].map((c) => ("أإآ".includes(c) ? "ء" : c === "ى" ? "ي" : c));
    return r.length === 4 ? { F: r[0], E: r[1], L: r[2], Q: r[3] } : { F: r[0], E: r[1], L: r[2] };
  }
  function fixForm(form, root) {
    form = +form;
    if ([...root].length === 4) return form === 2 || form === 5 ? 12 : 11;
    return form;
  }

  // ---- Çekim ----
  function perfect(root, form, voice, bab) {
    const R = roleMap(root); form = fixForm(form, root);
    const tpl = PERF[form] && PERF[form][voice === "PASS" ? 1 : 0];
    if (!tpl) return null;
    const pv = (bab && bab[0]) || "a";
    const res = {};
    for (const [p] of SIGA) {
      let w = pat(tpl.replace("#", pv), R);
      const [lv, suf] = PERF_SUF[p];
      w[w.length - 1].v = lv;
      w = w.concat(pat(suf, R));
      res[p] = render(applyRules(w, { R, form, voice, tense: "PERF", pv, iv: bab && bab[1] }));
    }
    return res;
  }

  function imperfectWords(root, form, voice, mood, bab) {
    const R = roleMap(root); form = fixForm(form, root);
    const spec = IMPF[form]; if (!spec) return null;
    const tpl = spec[voice === "PASS" ? 1 : 0]; if (!tpl) return null;
    const iv = (bab && bab[1]) || "u", pv = (bab && bab[0]) || "a";
    const dropW = form === 1 && R.F === "و" && (iv === "i" || (pv === "a" && iv === "a"));
    const preV = voice === "PASS" ? "u" : spec[2];
    const res = {};
    for (const [p] of SIGA) {
      let w = [{ c: IMPF_PRE[p], v: preV, s: false, r: "" }].concat(pat(tpl.replace("#", iv), R));
      const [lv, suf] = IMPF_SUF[impfSufGroup(p)][mood];
      w[w.length - 1].v = lv;
      w = w.concat(pat(suf, R));
      res[p] = applyRules(w, { R, form, voice, tense: "IMPF", pv, iv, dropW });
    }
    return res;
  }

  function imperfect(root, form, voice, mood, bab) {
    const ws = imperfectWords(root, form, voice, mood, bab);
    if (!ws) return null;
    const res = {};
    for (const p in ws) res[p] = render(ws[p]);
    return res;
  }

  function imperative(root, form, bab) {
    const ws = imperfectWords(root, form, "ACT", "JUS", bab);
    if (!ws) return null;
    const f = fixForm(form, root), iv = (bab && bab[1]) || "u", R0 = roleMap(root);
    const res = {};
    for (const [p] of SIGA) {
      if (p[0] !== "2") continue;
      const w = clone(ws[p]).slice(1);
      if (w[0].v === "0") {
        if (f === 4) w.unshift({ c: "أ", v: "a", s: false, r: "" });
        else w.unshift({ c: "ا", v: f === 1 && iv === "u" ? "u" : "i", s: false, r: "" });
      }
      // أخذ، أكل، أمر: خُذْ، كُلْ، مُرْ
      if (f === 1 && R0.F === "ء" && ["خذ", "كل", "مر"].includes(R0.E + R0.L) && w[0].c === "ا") w.splice(0, 2);
      res[p] = render(w);
    }
    return res;
  }

  // ---- Türemiş isimler ----
  function derived(root, form, bab) {
    const R = roleMap(root); form = fixForm(form, root);
    const out = {};
    const mk = (s, ctx) => render(applyRules(pat(s, R), Object.assign({ R, form, voice: "ACT", tense: "N" }, ctx)));
    if (form === 1) {
      out.fail = WEAK.includes(R.E) && !WEAK.includes(R.L) ? render(pat("Fa ا ءi Lu", R)) : mk("Fa ا Ei Lu", {});
      out.meful = mk("مa F0 Eu و Lu", {});
      if (WEAK.includes(R.E) && !WEAK.includes(R.L)) out.meful = render(pat(R.E === "و" ? "مa Fu و Lu" : "مa Fi ي Lu", R));
      out.masdar = null; // birinci bâbın masdarı semâîdir
    } else if (form <= 12) {
      const act = imperfectWords(root, form, "ACT", "IND", bab), pas = imperfectWords(root, form, "PASS", "IND", bab);
      const toM = (ws) => { if (!ws) return null; const w = clone(ws["3MS"]); w[0] = { c: "م", v: "u", s: false, r: "" }; return render(w); };
      out.fail = toM(act); out.meful = toM(pas);
      const MAS = { 2: "تa F0 Ei ي Lu", 3: "مu Fa ا Ea La ةu", 4: "إi F0 Ei ا Lu", 5: "تa Fa E~u Lu", 6: "تa Fa ا Eu Lu",
        7: "اi ن0 Fi Ei ا Lu", 8: "اi F0 تi Ei ا Lu", 9: "اi F0 Ei ل ا Lu", 10: "اi س0 تi F0 Ei ا Lu", 11: "Fa E0 La Qa ةu", 12: "تa Fa E0 Lu Qu" };
      if (WEAK.includes(R.E) && !WEAK.includes(R.L)) { MAS[4] = "إi Fa ا La ةu"; MAS[10] = "اi س0 تi Fa ا La ةu"; }
      out.masdar = MAS[form] ? render(pat(MAS[form], R)) : null;
    }
    for (const k in out) if (out[k]) out[k] = out[k].replace(/\u064f$/, "\u064c");
    return out;
  }

  // İsim çekimi (düzenli): tekil, ikil, sâlim çoğul; [merfû, mansûb, mecrûr]
  function nounTable(stemText, fem) {
    const bare = stemText.replace(/[ً-ْ]+$/, "");
    const base = fem ? bare.replace(/[ةه]$/, "").replace(/[\u064b-\u0652]+$/, "") : bare;
    const d = fem ? "َتَ" : "َ";
    return {
      S: [bare + "ٌ", bare + "ً" + (fem ? "" : "ا"), bare + "ٍ"],
      D: [base + d + "انِ", base + d + "يْنِ", base + d + "يْنِ"],
      P: fem ? [base + "َاتٌ", base + "َاتٍ", base + "َاتٍ"] : [base + "ُونَ", base + "ِينَ", base + "ِينَ"],
    };
  }

  const api = { SIGA, perfect, imperfect, imperative, derived, nounTable, render, pat };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Sarf = api;
})(typeof window !== "undefined" ? window : globalThis);
