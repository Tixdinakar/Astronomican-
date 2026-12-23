"""Hazır anlatımlar (hazir.json). Ders içeriğidir: herkese açık depoda yalnız şifreli durur (hazir.enc, MedLock veri anahtarıyla).
MEDLOCK_PASS=... python3 hazir.py <medlock klasörü> ac | kilitle | imzala | denetle
  imzala   her anlatıma, yazıldığı soru/slayt metninin imzasını koyar (yalnız anlatımı o metne göre gözden geçirdiysen)
  denetle  eskiyen (metni sonradan değişmiş) anlatım, şık harfi, olmayan slayt ya da atlas adı, eksik şık var mı
Biçim: {v: 2, deste, sorular: {id: {h, a, d, s: {"0".."4"}, i}}, slaytlar: {no: {h, o, d}}} — şıklar soruda yazıldığı sırayla, metinde harf yok."""
import gzip, hashlib, hmac, json, os, re, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
sade = lambda h: re.sub(r"\s+", " ", re.sub(r"</?[a-z!][^>]*>", " ", str(h or ""), flags=re.I)).strip()


def fnv(s):
    h = 0x811C9DC5
    for b in s.encode(): h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


def imza(q):          # cekirdek.js'teki imza() ile birebir aynı olmalı
    return fnv("\n".join(sade(x) for x in [q.get("p"), q["q"], *(q.get("l") or []), q.get("q2"), *q["o"], str(q["a"])]))


def slayt_imza(metin): return fnv(sade(metin))


def kaynak(V, H):
    it = V.item(H["deste"]); S = V.get_json(f"d/{it['x']}/t"); Q = {}
    for t in V.cat["items"]:
        if t["k"] == "test" and t["c"] == it["c"]:
            for q in V.get_json("d/" + t["x"])["data"]: Q.setdefault(q["id"], q)
    return it, S, Q


HARF = re.compile(r"(?<![\w'’”\"(/+])[A-E](?=['’](?:y?[ıiuü]|n[ıiuü]n|[dt][ae]n?)\b| şıkk| seçene|\)|\s+(?:de|da|ile)\s)|\b(?:ilk|ikinci|üçüncü|dördüncü|beşinci|son) (?:şık|seçenek)")


def denetle(V, H, medlock):
    it, S, Q = kaynak(V, H); L = []
    adres = {}
    try: sys.path.insert(0, medlock + "/tools"); from atlas_adlar import ADLAR as adres
    except ImportError: pass
    for i, z in H["sorular"].items():
        q = Q.get(i)
        if not q: L.append(f"{i}: soru artık yok"); continue
        if z.get("h") != imza(q): L.append(f"{i}: soru metni değişmiş, anlatımı gözden geçir (sonra imzala)")
        eksik = [k for k in range(len(q["o"])) if k != q["a"] and str(k) not in z["s"]]
        if eksik or not z.get("a") or not z.get("d"): L.append(f"{i}: eksik parça {eksik}")
        ortada = sade(q["q"]) + " ".join(map(sade, q["o"]))
        for p, t in [("a", z["a"]), ("d", z["d"]), ("i", z.get("i", "")), *z["s"].items()]:
            for m in HARF.finditer(t):
                if m[0][0] in "ABCDE" and re.search(r"\b" + m[0][0] + r"['’]", ortada): continue   # sorunun kendi harfi ("A'nın kcat/Km değeri")
                L.append(f"{i} {p}: şık harfi ya da sırası: …{t[max(0, m.start() - 20):m.end() + 25]}…")
    for p, z in H["slaytlar"].items():
        if int(p) > len(S): L.append(f"slayt {p}: destede yok"); continue
        if z.get("h") != slayt_imza(S[int(p) - 1]): L.append(f"slayt {p}: slayt metni değişmiş, anlatımı gözden geçir")
    hepsi = [(i, t) for i, z in H["sorular"].items() for t in [z["a"], z["d"], z.get("i", ""), *z["s"].values()]] + [("slayt " + p, z["o"] + " " + z["d"]) for p, z in H["slaytlar"].items()]
    for i, t in hepsi:
        for m in re.finditer(r"\[s\.?\s*([\d,\s–-]+)\]", t):
            for n in re.findall(r"\d+", m[1]):
                if not 1 <= int(n) <= len(S): L.append(f"{i}: slayt {n} yok")
        for m in re.finditer(r"\[atlas:\s*([^\]]+)\]", t):
            if adres and m[1].strip().lower() not in adres: L.append(f"{i}: atlasta '{m[1]}' yok")
    return L


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[2] not in ("ac", "kilitle", "imzala", "denetle"): sys.exit(__doc__)
    sys.path.insert(0, sys.argv[1] + "/tools")
    from medlock import Vault
    V = Vault(sys.argv[1]); K = V.dek; yol = os.path.dirname(os.path.abspath(__file__)) + "/"
    if sys.argv[2] == "ac":
        c = open(yol + "hazir.enc", "rb").read()
        open(yol + "hazir.json", "wb").write(gzip.decompress(AESGCM(K).decrypt(c[:12], c[12:], b"hazir"))); sys.exit()
    H = json.load(open(yol + "hazir.json", encoding="utf-8"))
    if sys.argv[2] == "imzala":
        it, S, Q = kaynak(V, H)
        for i, z in H["sorular"].items():
            if i in Q: z["h"] = imza(Q[i])
        for p, z in H["slaytlar"].items(): z["h"] = slayt_imza(S[int(p) - 1])
        json.dump(H, open(yol + "hazir.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1); print("imzalandı", len(H["sorular"]), "soru", len(H["slaytlar"]), "slayt")
    L = denetle(V, H, sys.argv[1])
    print("\n".join(L) or "hazır anlatımlar temiz")
    if sys.argv[2] == "kilitle":
        if L: sys.exit("önce yukarıdakileri düzelt")
        b = gzip.compress(open(yol + "hazir.json", "rb").read(), 9, mtime=0)
        iv = hmac.new(K, b"yardimci-hazir" + hashlib.sha256(b).digest(), "sha256").digest()[:12]
        open(yol + "hazir.enc", "wb").write(iv + AESGCM(K).encrypt(iv, b, b"hazir")); print("hazir.enc yazıldı")
