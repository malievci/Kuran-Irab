import sys, collections
sys.stdout.reconfigure(encoding="utf-8")
raw = sys.argv[1]
words = collections.Counter()
for line in open(f"{raw}/morphology.txt", encoding="utf-8"):
    s, v, w, _ = line.split("\t")[0].split(":")
    words[(int(s), int(v))] = max(words[(int(s), int(v))], int(w))
bad = 0
for line in open(f"{raw}/quran-uthmani.txt", encoding="utf-8"):
    if not line.strip() or line.startswith("#"):
        continue
    s, v, t = line.rstrip("\n").split("|")
    toks = t.split()
    if v == "1" and s not in ("1", "9"):
        toks = toks[4:]
    toks = [x for x in toks if any(c.isalpha() for c in x)]
    if len(toks) != words[(int(s), int(v))]:
        bad += 1
        if bad <= 5:
            print(s, v, len(toks), words[(int(s), int(v))], toks[:8])
print("mismatched verses:", bad, "total morph words:", sum(words.values()))
