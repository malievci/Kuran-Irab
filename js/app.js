/* Kur'an i'rab ve sarf sayfası: metin gösterimi, kelime paneli, çekim tabloları, geçiş listeleri. */
(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const el = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
    return e;
  };
  const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
  const arNum = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[d]);
  const rootFile = (r) => [...r].map((c) => (c.codePointAt(0) - 0x600).toString(16).padStart(2, "0")).join("");

  const state = { surahs: [], cur: 0, cache: new Map(), roots: new Map(), sel: null };

  // Veri dosyaları KuranData("anahtar", {...}) çağıran .js dosyalarıdır: <script> ile yüklenir,
  // böylece sayfa hem GitHub Pages'te hem de dosyaya çift tıklanınca (file://) çalışır.
  const pending = new Map();
  window.KuranData = (key, data) => { const p = pending.get(key); if (p) { pending.delete(key); p.resolve(data); } };
  function loadData(key) {
    return new Promise((resolve, reject) => {
      pending.set(key, { resolve });
      const sc = document.createElement("script");
      sc.src = `data/${key}.js`;
      sc.onload = () => { sc.remove(); if (pending.has(key)) { pending.delete(key); reject(new Error(key + " okunamadı")); } };
      sc.onerror = () => { sc.remove(); pending.delete(key); reject(new Error(`data/${key}.js bulunamadı`)); };
      document.head.append(sc);
    });
  }
  function surahData(n) {
    if (!state.cache.has(n)) state.cache.set(n, loadData(`s/${String(n).padStart(3, "0")}`));
    return state.cache.get(n);
  }
  function rootData(r) {
    if (!state.roots.has(r)) state.roots.set(r, loadData(`r/${rootFile(r)}`));
    return state.roots.get(r);
  }

  // ---------- Okuma alanı ----------
  async function showSurah(n, ayah, word) {
    n = Math.min(114, Math.max(1, n));
    const reader = $("#reader");
    if (!$("#treeView").hidden) { $("#treeView").hidden = true; $("#reader").hidden = false; }
    if (state.cur !== n) {
      state.cur = n;
      $("#surah").value = n;
      reader.innerHTML = '<div class="loading">Yükleniyor…</div>';
      const d = await surahData(n);
      const [no, ar, tr, count, place] = state.surahs[n - 1];
      const box = el("div", { class: "mushaf" });
      box.append(el("div", { class: "surah-head" },
        el("span", { class: "surah-title" }, "سُورَةُ " + ar),
        el("div", { class: "surah-meta" }, `${no}. ${tr} Sûresi · ${count} âyet · ${place}`)));
      if (d.b) {
        const b = el("div", { class: "bismillah" });
        d.b.forEach((w, i) => b.append(wordSpan(w, 1, 1, i + 1, "bism"), " "));
        box.append(b);
      }
      for (const [v, meal, words] of d.v) {
        const t = el("div", { class: "ayah-text" });
        words.forEach((w, i) => t.append(wordSpan(w, n, v, i + 1), " "));
        t.append(el("span", { class: "end", "data-v": v, title: "Âyet ağacını aç" }, "۝" + arNum(v)));
        box.append(el("div", { class: "ayah", id: `a${v}` }, t, meal ? el("p", { class: "meal" }, el("b", null, v + "."), meal) : null));
      }
      reader.replaceChildren(box);
      $("#ayah").max = count;
    }
    if (ayah) {
      const a = document.getElementById("a" + ayah);
      if (a) {
        a.scrollIntoView({ block: "center" });
        a.classList.remove("flash"); void a.offsetWidth; a.classList.add("flash");
        $("#ayah").value = ayah;
        if (word) {
          const w = a.querySelector(`.w[data-w="${word}"]:not(.bism)`);
          if (w) { w.classList.add("hit"); setTimeout(() => w.classList.remove("hit"), 2500); }
        }
      }
    } else reader.scrollTop = 0;
  }

  function wordSpan(w, s, v, i, extra) {
    return el("span", { class: "w" + (extra ? " " + extra : ""), "data-s": s, "data-v": v, "data-w": i, title: meaningText(w[1]) }, w[0]);
  }
  const meaningText = (m) => (m && m[0] === "~" ? m.slice(1) + " (İng.)" : m || "");

  // ---------- Kelime paneli ----------
  async function openWord(s, v, wi, spanEl, segIdx) {
    document.querySelectorAll(".w.sel").forEach((x) => x.classList.remove("sel"));
    if (spanEl) spanEl.classList.add("sel");
    $("#panel").classList.add("open");
    const d = await surahData(s);
    const verse = d.v.find((x) => x[0] === v);
    const words = verse[2];
    const w = words[wi - 1], prev = wi > 1 ? words[wi - 2][2] : null;
    const body = $("#panelBody");
    const [, , trName] = state.surahs[s - 1];
    body.replaceChildren(
      el("div", { class: "word-head" }, el("span", { class: "big" }, w[0]), el("span", { class: "loc" }, `${trName} ${s}:${v} · ${wi}. kelime`)),
      el("div", { class: "meaning" }, meaningText(w[1]) || "—", el("small", null, w[1] && w[1][0] === "~" ? "Türkçe kelime meali yok; İngilizce karşılığı" : "kelime meali")),
    );
    // İ'rab
    body.append(el("h3", null, "İ'rab"));
    const segBox = el("div", { class: "segs" });
    for (const [j, l] of Irab.describe(w[2], prev).entries()) {
      segBox.append(el("div", { class: "seg " + l.cls + (j === segIdx ? " on" : "") }, el("span", { class: "ar" }, l.text),
        el("div", null, el("div", { class: "role" }, l.role), el("div", { class: "det" }, l.detail))));
    }
    body.append(segBox);

    // Kök ve sarf
    const stem = w[2].map(([t, c, g]) => ({ t, c, d: Irab.tags(g) })).find((x) => x.d.ROOT);
    if (!stem) {
      body.append(el("p", { class: "note" }, "Bu kelime kökten türemiş değil (harf, zamir veya mebnî isim); çekim tablosu yoktur."));
      return;
    }
    const R = await rootData(stem.d.ROOT);
    const lemma = R.l[stem.d.LEM];
    const curKey = keyOf(stem.c, stem.d);
    const facts = el("dl", { class: "facts" },
      el("dt", null, "Kök"), el("dd", { class: "ar" }, [...R.root].join(" ")),
      el("dt", null, "Lemma"), el("dd", { class: "ar" }, stem.d.LEM),
      el("dt", null, "Tür"), el("dd", null, stem.c === "V" ? "Fiil" : (Object.keys(Irab.N_KIND).find((k) => stem.d[k]) ? Irab.N_KIND[Object.keys(Irab.N_KIND).find((k) => stem.d[k])] : "İsim")));
    if (lemma.vf) facts.append(el("dt", null, "Bâb"), el("dd", null, Irab.babText(lemma.vf, lemma.b)));
    body.append(el("h3", null, "Kök ve sarf"), facts);

    const lemmaCount = Object.values(lemma.f).reduce((a, b) => a + b.length, 0);
    const rootCount = Object.values(R.l).reduce((a, L) => a + Object.values(L.f).reduce((x, y) => x + y.length, 0), 0);
    const formCount = Object.keys(lemma.f).length;
    body.append(el("div", { class: "summary" },
      `Bu kelime (${stem.d.LEM}) Kur'an'da ${lemmaCount} kez, ${formCount} farklı sîga/halde geçer. `,
      `Kök (${R.root}) toplam ${rootCount} kez, ${Object.keys(R.l).length} farklı kelimede geçer.`));

    const occBox = el("div");
    const showOcc = (title, locs) => renderOcc(occBox, title, locs, `${s}:${v}:${wi}`);

    if (stem.c === "V") body.append(verbTables(R.root, lemma, curKey, showOcc));
    else body.append(nounTables(stem, lemma, curKey, showOcc));
    body.append(occBox);
    body.append(relatedLemmas(R, stem.d.LEM, showOcc));
    showOcc(`“${stem.d.LEM}” kelimesinin bu sîgada geçtiği yerler`, lemma.f[curKey] || []);
  }

  function keyOf(c, d) {
    const pgn = Object.keys(d).find((k) => Irab.PERSON[k]) || "";
    if (c === "V") {
      const tense = d.PERF ? "PERF" : d.IMPV ? "IMPV" : "IMPF";
      return `V|${tense}|${d.PASS ? "PASS" : "ACT"}|${pgn}|${d.MOOD || ""}`;
    }
    const kind = ["ACT_PCPL", "PASS_PCPL", "VN"].find((k) => d[k]) || "";
    const cs = ["NOM", "ACC", "GEN"].find((k) => d[k]) || "";
    return `N|${kind}|${pgn}|${cs}`;
  }

  // Corpus bazen ikil zamirde cinsiyet vermez (2D, 3D)
  function locsFor(lemma, key) {
    let out = lemma.f[key] || [];
    const alt = key.replace(/\|([23])[MF]D\|/, "|$1D|");
    if (alt !== key && lemma.f[alt]) out = out.concat(lemma.f[alt]);
    return out;
  }
  function textFor(lemma, key) {
    return lemma.t[key] || lemma.t[key.replace(/\|([23])[MF]D\|/, "|$1D|")] || "";
  }
  function isCur(curKey, key) {
    return curKey === key || curKey === key.replace(/\|([23])[MF]D\|/, "|$1D|") && key.includes("MD|");
  }

  function formCell(gen, key, lemma, curKey, showOcc, label) {
    const locs = locsFor(lemma, key);
    const cur = isCur(curKey, key);
    const td = el("td", { class: "f" + (cur ? " cur" : "") + (locs.length ? " seen" : "") });
    if (locs.length) {
      td.append(el("span", { class: "badge", title: "Kur'an'da geçme sayısı" }, String(locs.length)));
      td.title = "Kur'an'daki yazılışı: " + textFor(lemma, key) + " — tıklayınca geçtiği yerler";
      td.addEventListener("click", () => showOcc(label, locs));
    }
    td.append(gen || "—");
    if (locs.length) td.append(el("span", { class: "qf" }, textFor(lemma, key)));
    return td;
  }

  function verbTables(root, lemma, curKey, showOcc) {
    const wrap = el("div");
    const vf = lemma.vf || "1", b = lemma.b;
    const [, curT, curVoice, , curMood] = curKey.split("|");
    const tabs = [
      { id: "PERF", name: "Mâzî" },
      { id: "IND", name: "Muzâri merfû" },
      { id: "SUBJ", name: "Muzâri mansûb" },
      { id: "JUS", name: "Muzâri meczûm" },
      { id: "IMPV", name: "Emir" },
    ];
    const curTab = curT === "PERF" ? "PERF" : curT === "IMPV" ? "IMPV" : curMood || "IND";
    const has = (id) => Object.keys(lemma.f).some((k) => {
      const [, t, , , m] = k.split("|");
      return id === "PERF" ? t === "PERF" : id === "IMPV" ? t === "IMPV" : t === "IMPF" && m === id;
    });
    const bar = el("div", { class: "tabs" });
    const holder = el("div");
    const show = (id) => {
      bar.querySelectorAll(".tab").forEach((t) => t.classList.toggle("on", t.dataset.id === id));
      holder.replaceChildren(el("div", { class: "tbl-wrap" }, buildVerbTable(root, vf, b, id, lemma, curKey, showOcc)));
    };
    for (const t of tabs) {
      bar.append(el("button", { class: "tab", "data-id": t.id, onclick: () => show(t.id), title: has(t.id) ? "Kur'an'da bu zamanda kullanım var" : "" },
        t.name, t.id === curTab ? el("span", { class: "dot" }) : null));
    }
    wrap.append(el("h3", null, "Fiil çekimi (14 sîga)"), bar, holder,
      el("p", { class: "note" }, "Yeşil: âyetteki kullanım. Mavi sayı: Kur'an'da o sîganın geçme sayısı (altında Kur'an'daki yazılışı); tıklayınca geçtiği yerler. Çekimler kural ile üretilmiştir."));
    show(curTab);

    const der = Sarf.derived(root, vf, b);
    wrap.append(el("h3", null, "Türemiş isimler"), el("div", { class: "derived" },
      el("div", null, el("span", { class: "ar" }, der.fail || "—"), el("small", null, "İsm-i fâil")),
      el("div", null, el("span", { class: "ar" }, der.meful || "—"), el("small", null, "İsm-i mef'ûl")),
      el("div", null, el("span", { class: "ar" }, der.masdar || "semâî"), el("small", null, "Masdar"))));
    return wrap;
  }

  function buildVerbTable(root, vf, b, id, lemma, curKey, showOcc) {
    const t = el("table", { class: "siga" });
    let cols;
    if (id === "PERF") cols = [["ACT", Sarf.perfect(root, vf, "ACT", b)], ["PASS", Sarf.perfect(root, vf, "PASS", b)]];
    else if (id === "IMPV") cols = [["ACT", Sarf.imperative(root, vf, b)]];
    else cols = [["ACT", Sarf.imperfect(root, vf, "ACT", id, b)], ["PASS", Sarf.imperfect(root, vf, "PASS", id, b)]];
    t.append(el("tr", null, el("th", null, "#"), el("th", null, "Sîga"), el("th", null, ""),
      ...cols.map(([v]) => el("th", null, v === "ACT" ? "Malum" : "Meçhul"))));
    Sarf.SIGA.forEach(([p, pron, name], i) => {
      if (id === "IMPV" && p[0] !== "2") return;
      const tense = id === "PERF" ? "PERF" : id === "IMPV" ? "IMPV" : "IMPF";
      const mood = tense === "IMPF" ? id : "";
      const cells = cols.map(([voice, forms]) => {
        const key = `V|${tense}|${voice}|${p}|${mood}`;
        return formCell(forms ? forms[p] : null, key, lemma, curKey, showOcc, `${name} — ${id === "PERF" ? "mâzî" : id === "IMPV" ? "emir" : "muzâri"} ${voice === "PASS" ? "meçhul" : "malum"}`);
      });
      const tr = el("tr", null, el("td", null, String(i + 1)), el("td", null, name), el("td", { class: "pr" }, pron), ...cells);
      if (cells.some((c) => c.classList.contains("cur"))) tr.classList.add("cur");
      t.append(tr);
    });
    return t;
  }

  function nounTables(stem, lemma, curKey, showOcc) {
    const wrap = el("div");
    const d = stem.d;
    const kind = ["ACT_PCPL", "PASS_PCPL", "VN"].find((k) => d[k]) || "";
    const isAdj = !!(d.ADJ || d.ACT_PCPL || d.PASS_PCPL);
    const keys = Object.keys(lemma.f);
    if (!keys.some((k) => /\|(NOM|ACC|GEN)$/.test(k))) {
      wrap.append(el("p", { class: "note" }, "Bu kelime mebnîdir veya Kur'an'da hal eki almadan geçer; hal tablosu yoktur."));
      return wrap;
    }
    const lemText = stem.d.LEM;
    const genders = isAdj ? ["M", "F"] : [(Object.keys(d).find((k) => /^[MF][SDP]?$/.test(k)) || "M")[0]];
    const curG = ((curKey.split("|")[2] || "M")[0] === "F") ? "F" : "M";
    const bar = el("div", { class: "tabs" }), holder = el("div");
    const show = (g) => {
      bar.querySelectorAll(".tab").forEach((t) => t.classList.toggle("on", t.dataset.id === g));
      holder.replaceChildren(buildNounTable(lemText, kind, g, isAdj, lemma, curKey, showOcc, genders.length === 1, !!d.PN));
    };
    if (genders.length > 1) for (const g of genders) bar.append(el("button", { class: "tab", "data-id": g, onclick: () => show(g) }, g === "M" ? "Müzekker" : "Müennes", g === curG ? el("span", { class: "dot" }) : null));
    wrap.append(el("h3", null, "İsim çekimi (hal ve sayı)"), bar, holder,
      el("p", { class: "note" }, "Tekil ve ikil kural ile üretilir; çoğul, sâlim çoğul alan sıfat ve ism-i fâil/mef'ûl için üretilir, diğerlerinde (kırık çoğul) yalnız Kur'an'daki biçim gösterilir."));
    show(genders.length > 1 ? curG : genders[0]);
    return wrap;
  }

  function buildNounTable(lemText, kind, g, isAdj, lemma, curKey, showOcc, anyGender, isProper) {
    const fem = g === "F";
    const base = fem && isAdj ? lemText.replace(/[ً-ْ]+$/, "") + "َة" : lemText;
    const gen = Sarf.nounTable(base, fem && /[ةه]$/.test(base));
    const t = el("table", { class: "siga cases" });
    t.append(el("tr", null, el("th", null, ""), el("th", null, "Merfû"), el("th", null, "Mansûb"), el("th", null, "Mecrûr")));
    const rows = [["S", "Müfred"], ["D", "Tesniye"], ["P", "Cemi"]];
    for (const [num, name] of rows) {
      const tr = el("tr", null, el("td", null, name));
      ["NOM", "ACC", "GEN"].forEach((c, ci) => {
        // Bu hücreye düşen tüm Kur'an anahtarları (cinsiyetsiz "M"/"F" tekil sayılır)
        const match = Object.keys(lemma.f).filter((k) => {
          const [, kk, pgn, cs] = k.split("|");
          if (cs !== c || kk !== kind) return false;
          const gg = pgn[0] === "F" ? "F" : "M", nn = pgn.length <= 1 ? "S" : pgn[1];
          return (anyGender || gg === g) && nn === num;
        });
        const locs = match.flatMap((k) => lemma.f[k]);
        const cur = match.includes(curKey);
        let txt = !isProper && gen[num] && (num !== "P" || isAdj) ? gen[num][ci] : null;
        const td = el("td", { class: "f" + (cur ? " cur" : "") + (locs.length ? " seen" : "") + (!txt && !locs.length ? " empty" : "") });
        if (locs.length) {
          td.append(el("span", { class: "badge" }, String(locs.length)));
          td.addEventListener("click", () => showOcc(`${name} ${Irab.CASE[c]}`, locs));
        }
        td.append(txt || (locs.length ? "" : "—"));
        if (locs.length) td.append(el("span", { class: "qf" }, [...new Set(match.map((k) => lemma.t[k]))].join(" · ")));
        tr.append(td);
      });
      if (tr.querySelector(".cur")) tr.classList.add("cur");
      t.append(tr);
    }
    return t;
  }

  function relatedLemmas(R, curLem, showOcc) {
    const others = Object.entries(R.l).filter(([l]) => l !== curLem);
    if (!others.length) return null;
    const box = el("div", { class: "tabs" });
    for (const [l, x] of others.sort((a, b) => count(b[1]) - count(a[1]))) {
      box.append(el("button", { class: "tab", onclick: () => showOcc(`“${l}” kelimesinin tüm geçişleri`, Object.values(x.f).flat()) },
        el("span", { class: "ar", style: "font-size:17px" }, l), " ", String(count(x))));
    }
    return el("div", null, el("h3", null, "Aynı kökten diğer kelimeler"), box);
  }
  const count = (x) => Object.values(x.f).reduce((a, b) => a + b.length, 0);

  // Geçiş listesi
  async function renderOcc(box, title, locs, selfLoc) {
    const list = el("ol");
    const head = el("div", { class: "occ-head" }, el("span", null, title), el("b", null, String(locs.length)));
    box.replaceChildren(el("div", { class: "occ" }, head, list));
    if (!locs.length) { list.append(el("li", null, "Kur'an'da bu biçim geçmiyor.")); return; }
    let shown = 0;
    const PAGE = 25;
    const more = el("button", { class: "more" }, "Daha fazla göster");
    const addPage = async () => {
      more.remove();
      const slice = locs.slice(shown, shown + PAGE);
      shown += slice.length;
      for (const loc of slice) {
        const [s, v, w] = loc.split(":").map(Number);
        const d = await surahData(s);
        const words = d.v.find((x) => x[0] === v)[2];
        const from = Math.max(0, w - 4), to = Math.min(words.length, w + 3);
        const snip = el("div", { class: "snip" });
        if (from > 0) snip.append("… ");
        for (let i = from; i < to; i++) snip.append(i === w - 1 ? el("mark", null, words[i][0]) : words[i][0], " ");
        if (to < words.length) snip.append("…");
        // Paneli koruyarak âyete git ve kelimeyi vurgula
        list.append(el("li", { onclick: () => nav(`#${s}:${v}`, { hit: w }) },
          el("div", { class: "ref" }, `${state.surahs[s - 1][2]} ${s}:${v}` + (loc === selfLoc ? " · (bu âyet)" : "")), snip));
      }
      if (shown < locs.length) box.querySelector(".occ").append(more);
    };
    more.addEventListener("click", addPage);
    addPage();
  }

  // ---------- Gezinme ve tarayıcı geçmişi ----------
  // Geçmiş adımları: sûre (#2) → âyet (#2:6) → ağaç (#t2:6). Geri tuşu bu sırayla geri döner.
  // Kelime seçimi geçmişe adım eklemez.
  function nav(hash, data, replace) {
    if (location.hash !== hash || replace) history[replace ? "replaceState" : "pushState"](data || null, "", hash);
    route(true);
  }
  function go(s, v, w) {
    nav(`#${s}` + (v ? `:${v}` : "") + (w ? `:${w}` : ""));
  }

  // ---------- Âyet ağacı ----------
  // Kök: âyet; dallar: kelimeler; onların dalları: harf/ek parçaları (sağdan sola).
  async function openTree(s, v) {
    const d = await surahData(s);
    const verse = d.v.find((x) => x[0] === v);
    if (!verse) return;
    const [, , trName] = state.surahs[s - 1];
    const words = verse[2];
    const kids = el("ul", { class: "t-kids" });
    words.forEach((w, i) => {
      const lines = Irab.describe(w[2], i ? words[i - 1][2] : null);
      const segKids = el("ul", { class: "t-kids" });
      if (lines.length > 1) {
        lines.forEach((l, j) => segKids.append(el("li", null,
          el("div", { class: "t-node seg " + l.cls, "data-s": s, "data-v": v, "data-w": i + 1, "data-seg": j },
            el("span", { class: "t-ar" }, l.text), el("span", { class: "t-txt" }, el("span", { class: "t-lbl" }, l.role))))));
      }
      const main = lines.find((l) => l.root) || lines[0] || {};
      kids.append(el("li", null,
        el("div", { class: "t-node word " + (main.cls || ""), "data-s": s, "data-v": v, "data-w": i + 1 },
          el("span", { class: "t-ar" }, w[0]),
          el("span", { class: "t-txt" }, el("span", { class: "t-lbl" }, meaningText(w[1])),
            lines.length === 1 ? el("span", { class: "t-role" }, main.role) : null)),
        lines.length > 1 ? segKids : null));
    });
    const tree = el("div", { class: "tree" },
      el("ul", { class: "t-root" }, el("li", null,
        el("div", { class: "t-node root" }, el("span", { class: "t-ar" }, "۝" + arNum(v)),
          el("span", { class: "t-txt" }, el("span", { class: "t-lbl" }, `${trName} ${s}:${v}`), el("span", { class: "t-role" }, `${words.length} kelime`))),
        kids)));
    $("#treeTitle").textContent = `${trName} ${s}:${v} — Âyet ağacı`;
    $("#treeMeal").textContent = verse[1] || "";
    $("#treeBody").replaceChildren(tree);
    $("#treeView").hidden = false;
    $("#reader").hidden = true;
    $("#treeView").scrollTop = 0;
  }
  // Metinden ağaç açılışı: önce âyet adımı, sonra ağaç adımı eklenir
  function showTree(s, v) {
    if (location.hash !== `#${s}:${v}`) history.pushState(null, "", `#${s}:${v}`);
    nav(`#t${s}:${v}`, { tree: true });
  }
  function closeTree() {
    const m = location.hash.match(/^#t(\d+):(\d+)/);
    if (history.state && history.state.tree) history.back();
    else if (m) nav(`#${m[1]}:${m[2]}`);
  }

  async function route(force) {
    if (!force && location.hash === state.lastHash) return; // popstate + hashchange birlikte gelebilir
    state.lastHash = location.hash;
    const t = location.hash.match(/^#t(\d+):(\d+)(?::(\d+))?/);
    if (t) {
      await showSurah(+t[1], +t[2]);
      await openTree(+t[1], +t[2]);
      if (t[3]) $(`#treeBody .t-node.word[data-w="${t[3]}"]`)?.click();
      return;
    }
    const m = location.hash.match(/^#(\d+)(?::(\d+))?(?::(\d+))?/);
    const s = m ? +m[1] : 1, v = m && m[2] ? +m[2] : 0, w = m && m[3] ? +m[3] : 0;
    await showSurah(s, v, w || (history.state && history.state.hit));
    if (w) {
      const span = document.querySelector(`#a${v} .w[data-w="${w}"]:not(.bism)`);
      openWord(s, v, w, span);
    }
  }

  // ---------- Başlangıç ----------
  async function init() {
    const prefs = JSON.parse(localStorage.getItem("kuran-prefs") || "{}");
    const save = () => localStorage.setItem("kuran-prefs", JSON.stringify(prefs));
    if (prefs.dark) document.documentElement.classList.add("dark");
    if (prefs.noMeal) { document.body.classList.add("no-meal"); $("#showMeal").checked = false; }
    if (prefs.size) { $("#fontSize").value = prefs.size; document.documentElement.style.setProperty("--q-size", prefs.size + "px"); }

    state.surahs = await loadData("surahs");
    const sel = $("#surah");
    for (const [n, ar, tr] of state.surahs) sel.append(el("option", { value: n }, `${n}. ${tr} — ${ar}`));

    sel.addEventListener("change", () => go(+sel.value, 0));
    $("#ayah").addEventListener("change", (e) => go(state.cur, +e.target.value || 1));
    $("#prev").addEventListener("click", () => go(Math.max(1, state.cur - 1)));
    $("#next").addEventListener("click", () => go(Math.min(114, state.cur + 1)));
    $("#showMeal").addEventListener("change", (e) => { document.body.classList.toggle("no-meal", !e.target.checked); prefs.noMeal = !e.target.checked; save(); });
    $("#fontSize").addEventListener("input", (e) => { document.documentElement.style.setProperty("--q-size", e.target.value + "px"); prefs.size = e.target.value; save(); });
    $("#theme").addEventListener("click", () => { prefs.dark = document.documentElement.classList.toggle("dark"); save(); });
    $("#aboutBtn").addEventListener("click", () => $("#about").showModal());
    $("#panelClose").addEventListener("click", () => $("#panel").classList.remove("open"));
    $("#treeClose").addEventListener("click", closeTree);
    $("#treeBody").addEventListener("click", (e) => {
      const n = e.target.closest(".t-node[data-w]");
      if (!n) return;
      document.querySelectorAll(".t-node.on").forEach((x) => x.classList.remove("on"));
      n.closest("li").querySelector(".t-node").classList.add("on");
      const span = document.querySelector(`#a${n.dataset.v} .w[data-w="${n.dataset.w}"]:not(.bism)`);
      openWord(+n.dataset.s, +n.dataset.v, +n.dataset.w, span, n.dataset.seg ? +n.dataset.seg : null);
      history.replaceState(history.state, "", `#t${n.dataset.s}:${n.dataset.v}:${n.dataset.w}`);
      state.lastHash = location.hash;
    });
    $("#reader").addEventListener("click", (e) => {
      const end = e.target.closest(".end");
      if (end) { showTree(state.cur, +end.dataset.v); return; }
      const w = e.target.closest(".w");
      if (w) openWord(+w.dataset.s, +w.dataset.v, +w.dataset.w, w);
    });
    window.addEventListener("popstate", () => route());
    window.addEventListener("hashchange", () => route());
    route();
  }
  init().catch((e) => { $("#reader").textContent = "Veri yüklenemedi: " + e.message; });
})();
