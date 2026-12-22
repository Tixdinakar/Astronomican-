"""hazir.json (ders içeriği) herkese açık depoda yalnız şifreli durur: hazir.enc (MedLock veri anahtarıyla).
MEDLOCK_PASS=... python3 hazir.py <medlock klasörü> kilitle | ac"""
import gzip, hashlib, hmac, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
sys.path.insert(0, sys.argv[1] + "/tools")
from medlock import Vault
K = Vault(sys.argv[1]).dek
if sys.argv[2] == "kilitle":
    b = gzip.compress(open("hazir.json", "rb").read(), 9, mtime=0)
    iv = hmac.new(K, b"yardimci-hazir" + hashlib.sha256(b).digest(), "sha256").digest()[:12]
    open("hazir.enc", "wb").write(iv + AESGCM(K).encrypt(iv, b, b"hazir"))
else:
    c = open("hazir.enc", "rb").read()
    open("hazir.json", "wb").write(gzip.decompress(AESGCM(K).decrypt(c[:12], c[12:], b"hazir")))
