/* Quranic Arabic Corpus etiketlerini Türkçe i'rab açıklamasına çevirir. */
(function (root) {
  "use strict";

  const P_TAGS = {
    P: "Harf-i cerr", CONJ: "Atıf harfi", DET: "Harf-i tarif (ال)", NEG: "Nefy harfi", REM: "İsti'nâf harfi",
    EMPH: "Te'kîd lâmı", RES: "İstisnâ / hasr edatı", SUB: "Masdar harfi", CERT: "Tahkîk harfi (قد)",
    ACC: "Nasb harfi (inne ve kardeşleri)", COND: "Şart edatı", FUT: "İstikbâl harfi (سَ)", VOC: "Nidâ harfi",
    RSLT: "Cevap/netice fâsı", PRO: "Nehy lâmı / harfi", PRP: "Ta'lîl lâmı", CIRC: "Hâl vavı", SUP: "Zâid harf",
    PREV: "Kâffe (engelleyici) mâ", INTG: "İstifhâm harfi", CAUS: "Sebebiyet harfi", EXP: "İstisnâ harfi",
    AMD: "İstidrâk harfi", ANS: "Cevap harfi", INC: "İbtidâ harfi", INT: "Tefsîr harfi", EXH: "Tahdîd harfi",
    SUR: "Mufâcee harfi", AVR: "Redd harfi (كَلَّا)", INL: "Hurûf-ı mukatta'a", EQ: "Teswiye hemzesi",
    IMPV: "Emir lâmı", RET: "İdrâb harfi (بَلْ)", EXL: "Tafsîl harfi (أَمَّا)", COM: "Maiyyet vavı", T: "Zaman zarfı",
    LOC: "Mekân zarfı", ADDR: "Hitap harfi", ATT: "Tenbîh harfi", DIST: "Bu'd lâmı", EXP2: "",
  };
  const N_KIND = {
    PN: "Özel isim (alem)", PRON: "Zamir", DEM: "İşaret ismi", REL: "İsm-i mevsûl", ADJ: "Sıfat", T: "Zaman zarfı",
    LOC: "Mekân zarfı", ACT_PCPL: "İsm-i fâil", PASS_PCPL: "İsm-i mef'ûl", VN: "Masdar", INTG: "İstifhâm ismi",
    COND: "Şart ismi", NV: "İsm-i fiil",
  };
  const CASE = { NOM: "merfû", ACC: "mansûb", GEN: "mecrûr" };
  const MOOD = { IND: "merfû", SUBJ: "mansûb", JUS: "meczûm" };
  const PERSON = {
    "1S": "1. tekil", "1P": "1. çoğul", "2MS": "2. tekil eril", "2FS": "2. tekil dişil", "2D": "2. ikil", "2MD": "2. ikil eril",
    "2FD": "2. ikil dişil", "2MP": "2. çoğul eril", "2FP": "2. çoğul dişil", "3MS": "3. tekil eril", "3FS": "3. tekil dişil",
    "3D": "3. ikil", "3MD": "3. ikil eril", "3FD": "3. ikil dişil", "3MP": "3. çoğul eril", "3FP": "3. çoğul dişil",
    MS: "tekil eril", FS: "tekil dişil", MD: "ikil eril", FD: "ikil dişil", MP: "çoğul eril", FP: "çoğul dişil",
    M: "eril", F: "dişil", P: "çoğul",
  };
  const FORM_NAME = {
    1: "Sülâsî mücerred", 2: "Tef'îl (fa''ale)", 3: "Mufâ'ale (fâ'ale)", 4: "İf'âl (ef'ale)", 5: "Tefa''ul (tefa''ale)",
    6: "Tefâ'ul (tefâ'ale)", 7: "İnfi'âl (infa'ale)", 8: "İfti'âl (ifte'ale)", 9: "İf'ilâl (if'alle)", 10: "İstif'âl (istef'ale)",
    11: "Rubâî mücerred (fa'lele)", 12: "Rubâî mezîd (tefa'lele)",
  };
  const VOWEL_NAME = { a: "fetha", i: "kesra", u: "damme" };
  const BAB_NAME = { au: "nasara (fe'ale–yef'ulu)", ai: "darabe (fe'ale–yef'ilu)", aa: "fetaha (fe'ale–yef'alu)",
    ia: "alime (fe'ile–yef'alu)", uu: "kerume (fe'ule–yef'ulu)", ii: "hasibe (fe'ile–yef'ilu)" };

  function tags(str) {
    const d = {};
    for (const t of str.split("|")) { const i = t.indexOf(":"); if (i < 0) d[t] = true; else d[t.slice(0, i)] = t.slice(i + 1); }
    return d;
  }
  function pgnOf(d) { return Object.keys(d).find((k) => PERSON[k]) || ""; }

  /** Kelimenin segmentleri için i'rab satırları.
   *  segs: [[metin, sınıf, etiketler]], prev: önceki kelimenin segmentleri (bağlam için) */
  function describe(segs, prev) {
    const parsed = segs.map(([t, c, g]) => ({ t, c, d: tags(g) }));
    const lines = [];
    const prevLast = prev && prev.length ? tags(prev[prev.length - 1][2]) : {};
    const prevAll = prev ? prev.map((s) => ({ c: s[1], d: tags(s[2]) })) : [];
    let afterPrep = prevAll.length && prevAll[prevAll.length - 1].c === "P" && prevAll[prevAll.length - 1].d.P;
    let afterInna = prevAll.some((s) => s.c === "P" && s.d.ACC);
    let verbSeen = false, nounSeen = false, prepSeen = false;

    parsed.forEach((s, i) => {
      const d = s.d, pgn = pgnOf(d);
      let role = "", detail = [];
      if (s.c === "P") {
        role = (Object.keys(P_TAGS).find((k) => d[k] && k !== "PREF") && P_TAGS[Object.keys(P_TAGS).find((k) => d[k] && k !== "PREF")]) || "Harf";
        detail.push("mebnî");
        if (d.P) prepSeen = true;
      } else if (s.c === "V") {
        verbSeen = true;
        const form = +d.VF || 1;
        if (d.PERF) { role = "Fiil-i mâzî"; detail.push("mebnî"); }
        else if (d.IMPV) { role = "Fiil-i emir"; detail.push("mebnî"); }
        else { role = "Fiil-i muzâri"; detail.push(MOOD[d.MOOD] || "merfû"); if (d.MOOD === "SUBJ") detail.push("(nasb edatıyla)"); if (d.MOOD === "JUS") detail.push("(cezm edatıyla ya da cevap olarak)"); }
        detail.push(d.PASS ? "meçhul" : "malum");
        if (pgn) detail.push(PERSON[pgn]);
        detail.push(FORM_NAME[form] + " bâbı");
      } else {
        const kind = Object.keys(N_KIND).find((k) => d[k]);
        if (d.PRON && d.SUFF) {
          const pv = i > 0 ? parsed[i - 1] : null;
          const noSubj = pv && pv.c === "V" && (pv.d.PERF ? ["3MS", "3FS"] : ["3MS", "3FS", "2MS", "1S", "1P"]).includes(pgn);
          if (pv && pv.c === "V" && pgnOf(pv.d) === pgn && !noSubj) {
            role = pv.d.PASS ? "Nâib-i fâil (muttasıl zamir)" : "Fâil (muttasıl zamir)"; detail.push("mebnî, mahallen merfû");
          } else if (verbSeen) { role = "Mef'ûl bih (muttasıl zamir)"; detail.push("mebnî, mahallen mansûb"); }
          else if (prepSeen && !nounSeen) { role = "Mecrûr zamir (harf-i cerr ile)"; detail.push("mebnî, mahallen mecrûr"); }
          else if (parsed.some((p, j) => j < i && p.c === "P" && p.d.ACC)) { role = "İnne'nin ismi (zamir)"; detail.push("mebnî, mahallen mansûb"); }
          else { role = "Muzâfun ileyh (muttasıl zamir)"; detail.push("mebnî, mahallen mecrûr"); }
          if (pgn) detail.push(PERSON[pgn]);
        } else {
          role = kind ? N_KIND[kind] : "İsim";
          if (d.PRON || d.DEM || d.REL) detail.push("mebnî");
          if (d.NOM || d.ACC || d.GEN) {
            const c = d.NOM ? "NOM" : d.ACC ? "ACC" : "GEN";
            let why = "";
            if (c === "GEN" && (prepSeen || afterPrep)) why = "harf-i cerr ile mecrûr";
            else if (c === "GEN" && d.ADJ) why = "mevsûfuna tâbi sıfat";
            else if (c === "GEN") why = "muzâfun ileyh (muhtemel)";
            else if (c === "ACC" && afterInna && !verbSeen) why = "inne ve kardeşlerinin ismi (muhtemel)";
            detail.push(CASE[c] + (why ? " — " + why : ""));
            detail.push("alâmeti: " + caseSign(s, c, d));
          }
          if (d.INDEF) detail.push("nekre (tenvinli)");
          else if (parsed.some((p, j) => j < i && p.d.DET)) detail.push("marife (ال ile)");
          if (d.VF && (d.ACT_PCPL || d.PASS_PCPL || d.VN)) detail.push(FORM_NAME[+d.VF] + " bâbından");
          if (pgn && !(d.PRON || d.DEM || d.REL) || (d.PRON || d.DEM || d.REL) && pgn) detail.push(PERSON[pgn]);
          nounSeen = true;
        }
      }
      lines.push({ text: s.t, cls: s.c, role, detail: detail.join(", "), root: d.ROOT || "", lemma: d.LEM || "" });
    });
    return lines;
  }

  function caseSign(s, c, d) {
    const pg = pgnOf(d);
    if (pg === "MP" && !d.PRON && /[ون]َ?$|ونَ|ينَ|و$|ي$/.test(s.t)) return c === "NOM" ? "vav (cem-i müzekker sâlim)" : "ye (cem-i müzekker sâlim)";
    if ((pg === "MD" || pg === "FD") && /ا|ي/.test(s.t.slice(-4))) return c === "NOM" ? "elif (tesniye)" : "ye (tesniye)";
    if (pg === "FP" && /ٰت|ات/.test(s.t) && c !== "NOM") return "kesra (cem-i müennes sâlim)";
    const last = s.t.replace(/[ۖ-ٰۭ]/g, "").slice(-2);
    if (/[ٌُ]/.test(last)) return "damme";
    if (/[ًَ]/.test(last)) return c === "GEN" ? "fetha (gayr-i munsarif)" : "fetha";
    if (/[ٍِ]/.test(last)) return "kesra";
    return c === "NOM" ? "takdîrî damme" : c === "ACC" ? "takdîrî fetha" : "takdîrî kesra";
  }

  function babText(vf, b) {
    let s = FORM_NAME[vf] || "";
    if (+vf === 1 && b) {
      const k = b[0] + b[1];
      s += ": " + (BAB_NAME[k] || `mâzî ${VOWEL_NAME[b[0]]}, muzâri ${VOWEL_NAME[b[1]]}`) + " bâbı";
      if (b[2]) s += " (Kur'an'da " + (b[2].includes("i") ? "muzârisi" : "mâzîsi") + " geçmediği için tahmin)";
    }
    return s;
  }

  const api = { describe, tags, babText, PERSON, CASE, FORM_NAME, N_KIND };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Irab = api;
})(typeof window !== "undefined" ? window : globalThis);
