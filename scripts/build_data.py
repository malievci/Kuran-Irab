"""Ham verilerden sitenin JSON dosyalarını üretir.

Kullanım: python -I scripts/build_data.py raw data

Girdi (raw/):
  quran-uthmani.txt     Tanzil Uthmani metni (değiştirilmeden gösterilir)
  morphology.txt        Quranic Arabic Corpus morfolojisi (segment başına satır)
  qurancom/NNN.json     Türkçe kelime meali + Diyanet âyet meali
  chapters_tr.json      Sure adları

Çıktı (data/):
  surahs.json           [[no, arapça ad, türkçe ad, âyet sayısı, mekki/medeni], ...]
  s/NNN.json            {"b": besmele kelimeleri, "v": [[âyet no, meal, [kelime, ...]], ...]}
                        kelime = [metin, anlam, [[segment metni, sınıf, etiketler], ...]]
  r/<kök>.json          kökün tüm lemmaları, her biçimin (özellik anahtarı) geçtiği yerler
"""
import collections, html, json, os, re, sys

RAW, OUT = sys.argv[1], sys.argv[2]
sys.stdout.reconfigure(encoding="utf-8")

def root_file(root):
    """Kök dosya adı: harflerin Unicode kodunun son iki hanesi (Windows'ta büyük/küçük harf çakışmasın diye)."""
    return "".join(f"{ord(ch) - 0x600:02x}" for ch in root)


# Corpus'ta tek kelime sayılan ama Tanzil'de boşlukla ayrılan kelimeler
MERGES = {(2, 181), (8, 6), (13, 37), (37, 130)}


def load_morph():
    words = collections.defaultdict(list)  # (s,v,w) -> segments
    for line in open(os.path.join(RAW, "morphology.txt"), encoding="utf-8"):
        loc, text, cls, tags = line.rstrip("\n").split("\t")
        s, v, w, _ = map(int, loc.split(":"))
        words[(s, v, w)].append([text, cls, tags])
    return words


def tags_dict(tags):
    d = {}
    for t in tags.split("|"):
        k, _, val = t.partition(":")
        d[k] = val if val else True
    return d


def stem(segs):
    """Kelimenin asıl (kök taşıyan) segmenti."""
    for seg in segs:
        d = tags_dict(seg[2])
        if "ROOT" in d or ("LEM" in d and seg[1] in "VN" and "PREF" not in d and "SUFF" not in d):
            return seg, d
    return None, None


NO_SUBJ_SUFFIX = {"3MS", "3FS"}
NO_SUBJ_SUFFIX_IMPF = {"3MS", "3FS", "2MS", "1S", "1P"}


def full_form(segs, seg, d):
    """Fiilin özne zamiriyle birlikte yazımı (kafar + û -> kaferû); nesne zamirleri katılmaz."""
    text = seg[0]
    if seg[1] != "V":
        return text
    k = segs.index(seg)
    pgn = next((t for t in d if t[:1] in "123"), "")
    skip = NO_SUBJ_SUFFIX_IMPF if ("IMPF" in d or "IMPV" in d) else NO_SUBJ_SUFFIX
    if k + 1 < len(segs) and pgn not in skip:
        nd = tags_dict(segs[k + 1][2])
        if "PRON" in nd and "SUFF" in nd and pgn in nd:
            text += segs[k + 1][0]
    return text


def feature_key(cls, d):
    """Çekim tablosundaki hücreyi belirleyen anahtar."""
    pgn = next((k for k in d if k[:1] in "123" or k in ("MS", "MD", "MP", "FS", "FD", "FP", "M", "F", "MS")), "")
    if cls == "V":
        tense = "PERF" if "PERF" in d else "IMPV" if "IMPV" in d else "IMPF"
        voice = "PASS" if "PASS" in d else "ACT"
        mood = d.get("MOOD", "")
        return f"V|{tense}|{voice}|{pgn}|{mood}"
    kind = next((k for k in ("ACT_PCPL", "PASS_PCPL", "VN") if k in d), "")
    case = next((k for k in ("NOM", "ACC", "GEN") if k in d), "")
    return f"N|{kind}|{pgn}|{case}"


FATHA, DAMMA, KASRA = "\u064e", "\u064f", "\u0650"
VOWEL = {FATHA: "a", DAMMA: "u", KASRA: "i"}
LONG = {"ا": "a", "و": "u", "ي": "i", "ى": "a"}
NORM = str.maketrans({"ٱ": "ا", "أ": "ء", "إ": "ء", "ؤ": "ء", "ئ": "ء", "ى": "ي"})


def pairs(text):
    """Metni (harf, hareke) çiftlerine ayırır."""
    out = []
    for ch in text:
        if "\u0621" <= ch <= "\u064a" or ch == "ٱ":
            out.append([ch.translate(NORM), ""])
        elif ch in VOWEL and out:
            out[-1][1] = VOWEL[ch]
    return out


def e_vowel(root, text, after_prefix):
    """Orta harfin (ayn'ül-fiil) harekesini bulur."""
    root = root.translate(NORM)
    p = pairs(text)[1 if after_prefix else 0:]
    F, E, L = root
    for i, (ch, v) in enumerate(p):
        if ch == E and i + 1 < len(p) and (p[i + 1][0] == L or L in "وي" or E == L):
            if i and p[i - 1][0] != F and E not in "وي" and after_prefix and F != "و":
                continue
            if E in "وي" and p[i - 1][0] == F and not v:
                return LONG.get(ch, "")
            return v
        if ch == F and E in "وي" and i + 1 < len(p) and p[i + 1][0] in LONG and p[i + 1][0] != E:
            return LONG[p[i + 1][0]]
    return ""


def bab(root, lemma, forms):
    """Birinci bab fiil için [mâzî harekesi, muzâri harekesi, tahmin edilenler ("m": mâzî, "i": muzâri)]."""
    lp = pairs(lemma)
    is_perf = lp and lp[0][0] == root.translate(NORM)[0] and lp[0][1] != "u"
    pv = e_vowel(root, lemma, False) if is_perf else ""
    if is_perf and root[1] in "وي" and pv in ("a", ""):
        pv = "a"
    iv = ""
    for key, text in forms.items():
        if "|IMPF|ACT|" in key:
            iv = e_vowel(root, text, True)
            if iv:
                break
    guess = ""
    if not pv and iv:
        guess += "m"
        pv = "i" if iv == "a" and not (set(root[1:]) & set("ءأهعحغخ")) else "a"
    if not iv:
        guess += "i"
        if pv == "i":
            iv = "a"
        elif pv == "u":
            iv = "u"
        elif set(root[1:]) & set("ءأهعحغخ") and root[1] not in "وي" and root[2] not in "وي":
            iv = "a"
        elif root[2] in "يى" or root[1] == "ي" or root[0] == "و":
            iv = "i"
        else:
            iv = "u"
    pv = pv or "a"
    if root[1] in "وي" and pv == "a" and iv == "a":
        pv = "i"  # hâfe / yehâfu
    return [pv, iv, guess]


def write_js(obj, path, key):
    """Veriyi <script> ile yüklenebilen bir JS dosyası olarak yazar (file:// altında da çalışsın diye)."""
    with open(path, "w", encoding="utf-8") as f:
        f.write(f"KuranData({json.dumps(key)},")
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        f.write(");\n")


def main():
    morph = load_morph()
    chapters = json.load(open(os.path.join(RAW, "chapters_tr.json"), encoding="utf-8"))["chapters"]
    os.makedirs(os.path.join(OUT, "s"), exist_ok=True)
    os.makedirs(os.path.join(OUT, "r"), exist_ok=True)

    surahs = [[c["id"], c["name_arabic"], c["translated_name"]["name"], c["verses_count"],
               "Mekkî" if c["revelation_place"] == "makkah" else "Medenî"] for c in chapters]
    write_js(surahs, os.path.join(OUT, "surahs.js"), "surahs")

    verses = collections.defaultdict(dict)
    bism = None
    for line in open(os.path.join(RAW, "quran-uthmani.txt"), encoding="utf-8"):
        if not line.strip() or line.startswith("#"):
            continue
        s, v, t = line.rstrip("\n").split("|")
        verses[int(s)][int(v)] = t

    bism_tr = json.load(open(os.path.join(RAW, "qurancom", "001.json"), encoding="utf-8"))["ayet"]["1"]["words"]
    roots = collections.defaultdict(lambda: collections.defaultdict(lambda: {"c": "", "vf": "", "f": collections.defaultdict(list), "t": {}}))
    problems = 0

    for s in range(1, 115):
        qc = json.load(open(os.path.join(RAW, "qurancom", f"{s:03}.json"), encoding="utf-8"))["ayet"]
        out_v = []
        b = None
        for v in sorted(verses[s]):
            toks = verses[s][v].split()
            if v == 1 and s not in (1, 9):
                b_toks, toks = toks[:4], toks[4:]
                b = [[t, bism_tr[i], morph[(1, 1, i + 1)]] for i, t in enumerate(b_toks)]
            meanings = qc.get(str(v), {}).get("words", [])
            meal = html.unescape(re.sub(r"<[^>]+>", "", qc.get(str(v), {}).get("meal", "")))
            # Tanzil'de ayrı yazılan durak işaretlerini (ۖ ۗ ۚ ...) önceki kelimeye ekle
            units, lead = [], ""
            for t in toks:
                if any(ch.isalpha() for ch in t):
                    units.append(lead + t)
                    lead = ""
                elif not units:  # âyet başındaki ۞ gibi işaretler sonraki kelimeye
                    lead += t + " "
                else:
                    units[-1] += " " + t
            if (s, v) in MERGES:
                i = next(i for i in range(len(units) - 1)
                         if units[i].split()[0] in ("بَعْدَ", "إِلْ") and units[i + 1].split()[0] in ("مَا", "يَاسِينَ"))
                units[i:i + 2] = [units[i] + " " + units[i + 1]]
                if len(meanings) == len(units) + 1:
                    meanings[i:i + 2] = [meanings[i] + " " + meanings[i + 1]]
            if len(meanings) != len(units):
                problems += 1
                print("anlam sayısı uyuşmuyor", s, v, len(units), len(meanings))
                meanings = (meanings + [""] * len(units))[: len(units)]
            words = []
            for i, t in enumerate(units):
                segs = morph.get((s, v, i + 1))
                if segs is None:
                    problems += 1
                    print("morfoloji yok", s, v, i + 1)
                    segs = []
                words.append([t, meanings[i], segs])
                seg, d = stem(segs)
                if seg and "ROOT" in d:
                    lem = roots[d["ROOT"]][d["LEM"]]
                    lem["c"] = seg[1]
                    if "VF" in d:
                        lem["vf"] = d["VF"]
                    key = feature_key(seg[1], d)
                    lem["f"][key].append(f"{s}:{v}:{i + 1}")
                    lem["t"].setdefault(key, full_form(segs, seg, d))
            out_v.append([v, meal, words])
        write_js({"b": b, "v": out_v}, os.path.join(OUT, "s", f"{s:03}.js"), f"s/{s:03}")

    names = {}
    for root, lemmas in roots.items():
        for lemma, lem in lemmas.items():
            if lem["c"] == "V" and lem["vf"] == "1" and len(root) == 3:
                lem["b"] = bab(root, lemma, lem["t"])
        fn = root_file(root)
        assert names.setdefault(fn, root) == root, (fn, root)
        write_js({"root": root, "l": lemmas}, os.path.join(OUT, "r", fn + ".js"), "r/" + fn)
    print("sure:", 114, "kök:", len(roots), "sorun:", problems)


if __name__ == "__main__":
    main()
