"""Deneme sayfasının verisini MedLock'tan üretir (şifreli depodan; çıktılar .gitignore'da, bu depoya KONMAZ).
Kullanım: MEDLOCK_PASS=... python3 veri.py <medlock klasörü> [deste-id] [test-id]"""
import base64, json, re, sys
repo, deste, test = (sys.argv[1:] + ["", "enzimlere-giris", "bk-enzim-den"][len(sys.argv) - 1:])[:3]
sys.path.insert(0, repo + "/tools")
from medlock import Vault
from make_engine import COZ_CSS
V = Vault(repo)
it = V.item(deste)
T = V.get_json(f"d/{it['x']}/t")
def temiz(t):  # yalnız arama ve model için (alan "m"): kaynakça satırı aramayı bozuyor; arkasında metin kalan slaytta (37) yalnız kaynakça atılır
    m = re.search(r"\s*İleri okuma\s*/\s*Referans", t)
    if m:
        k = t[m.start():]
        x = re.search(r"(k₁: .*→ E \+ P) bölümü\.(.*)$", k, re.S)
        t = t[:m.start()] + (" " + x[1] + "." + x[2] if x else "")
    return re.sub(r"(\s*•)+\s*", " • ", t).strip()
cx, sorular = {}, []
for t in V.cat["items"]:
    if t["k"] != "test" or not (t["id"] == test or (t.get("cx") and t["c"] == it["c"] and t["g"] == it["g"])): continue
    D = V.get_json(f"d/{t['x']}")["data"]
    if t["id"] == test:      # l/q2: öncüllü soru, p: şekil ya da paragraf
        sorular = [{**{k: q[k] for k in ("id", "t", "q", "o", "a", "e", "s", "l", "q2", "p") if q.get(k) is not None}, "cx": int("cx-" in q["id"])} for q in D]
    if t.get("cx"):
        for q in D:
            m = re.match(re.escape(it["t"]) + r", slayt ([\d, ]+)", q.get("s") or "")
            for p in re.findall(r"\d+", m[1]) if m else []: cx.setdefault(int(p), []).append(q["q"])
S = [{"p": i, "t": t, "m": temiz(t), "hv": [{"n": h["n"], "q": h.get("q") or 0} for h in it.get("hv", []) if h["p"] == i], "cx": cx.get(i, [])} for i, t in enumerate(T, 1)]
j = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
open("veri.json", "w", encoding="utf-8").write('{"coz":' + j(COZ_CSS) + ',\n"sorular":[\n' + ",\n".join(map(j, sorular)) + '\n],"slaytlar":[\n' + ",\n".join(map(j, S)) + "\n]}")
for a in range(0, it["n"], 20):
    json.dump({p: base64.b64encode(V.get(f"d/{it['x']}/{p}")).decode() for p in range(a + 1, min(a + 20, it["n"]) + 1)}, open(f"slayt-{a // 20}.json", "w"))
print(len(sorular), "soru", len(S), "slayt", sum(map(len, cx.values())), "çıkmış bağı")
