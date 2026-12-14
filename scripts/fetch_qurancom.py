"""quran.com API'den Türkçe kelime meali (wbw) ve Diyanet âyet mealini (id 77) indirir.
Kullanım: python -I scripts/fetch_qurancom.py raw
Çıktı: raw/qurancom/NNN.json  ->  {"ayet": {"1": {"words": [...], "meal": "..."}}}
"""
import json, os, re, sys, time, urllib.request

out = os.path.join(sys.argv[1], "qurancom")
os.makedirs(out, exist_ok=True)
API = "https://api.quran.com/api/v4/verses/by_chapter/{c}?words=true&language=tr&translations=77&per_page=50&page={p}&word_fields=text_uthmani"


def get(url):
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "kuran-irab-builder"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception as e:  # ağ hatasında tekrar dene
            print("retry", url, e)
            time.sleep(2 + attempt * 3)
    raise SystemExit("failed: " + url)


for c in range(1, 115):
    path = os.path.join(out, f"{c:03}.json")
    if os.path.exists(path):
        continue
    ayet, page = {}, 1
    while page:
        d = get(API.format(c=c, p=page))
        for v in d["verses"]:
            # Türkçesi olmayan kelimelerde API İngilizce verir: başına "~" konur
            words = [("" if w["translation"]["language_name"] == "turkish" else "~") + (w["translation"]["text"] or "")
                     for w in v["words"] if w["char_type_name"] == "word"]
            meal = v["translations"][0]["text"] if v.get("translations") else ""
            meal = re.sub(r"<sup[^>]*>.*?</sup>", "", meal)  # dipnot işaretlerini kaldır
            ayet[str(v["verse_number"])] = {"words": words, "meal": meal}
        page = d["pagination"]["next_page"]
        time.sleep(0.3)
    json.dump({"ayet": ayet}, open(path, "w", encoding="utf-8"), ensure_ascii=False)
    print(c, len(ayet))
