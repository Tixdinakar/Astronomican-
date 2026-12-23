// Yardımcının çekirdeği: ekran, kayıt ve ders bilmez; deneme sayfası da MedLock da bunu kullanır.
// MedLock'a elle kopyalanmaz: MedLock'ta `python3 tools/yardimci.py cekirdek <bu depo>` app.js içindeki işaretli yere koyar. Ortak kurallar: Tixdinakar/Astronomican › UYUM.md
// Şıklar her yerde soruda yazıldığı sırayla (0–4) anılır. Ekrandaki harfi çağıran verir, çünkü Tekrar şıkları karıştırır; hazır metinlerde harf yazılmaz.
const YRD = (() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sade = h => String(h == null ? "" : h).replace(/<\/?[a-z!][^>]*>/gi, " ").replace(/\s+/g, " ").trim();

  /* imza: hazır anlatım hangi metne yazıldıysa o metnin özeti (FNV-1a, 32 bit). Soru ya da slayt sonradan değişirse imza tutmaz,
     eski anlatım gösterilmez. hazir.py'deki imza() ile birebir aynı olmalı */
  function fnv(s) {
    let h = 0x811c9dc5;
    for (const b of new TextEncoder().encode(s)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, "0");
  }
  const imza = q => fnv([q.p, q.q, ...(q.l || []), q.q2, ...q.o, String(q.a)].map(sade).join("\n"));
  const slaytImza = metin => fnv(sade(metin));

  /* hangi parçalar açılır: "a" baştan mantık, "d" doğru şık, "0".."4" yanlış şıklar.
     r: { sec: seçilen şık ya da null, om: { şık: "u" emin değil | "x" elendi } }, ek: elle açılanlar */
  function parcalar(q, r, ek) {
    const om = r.om || {}, L = [];
    if (om[q.a]) L.push("d");
    if (r.sec == null || r.sec < 0) L.push("a"); else if (r.sec !== q.a) L.push(String(r.sec));
    q.o.forEach((_, i) => { if (om[i] === "u" && i !== q.a) L.push(String(i)); });
    return [...new Set([...L, ...(ek || [])])];
  }
  function baslik(q, r, p, harf) {
    const om = r.om || {}, H = harf(q.a);
    if (p === "a") return "Mantığı";
    if (p === "d") return om[q.a] === "x" ? H + " doğruydu, elemiştin" : om[q.a] === "u" ? H + " doğru, emin değildin" : "Neden " + H + "?";
    return "Neden " + harf(+p) + " değil?" + (r.sec === +p ? " Seçmiştin" : om[p] === "u" ? " Emin değildin" : "");
  }
  const metni = (q, z, p) => p === "a" ? z.a : p === "d" ? z.d : (z.s || {})[p];

  /* metin → HTML: **kalın**, "- " madde, [s. 43] slayt, [atlas: Fossa infraspinata] 3D atlas.
     bag.s(no) ve bag.a(ad) düğmenin HTML'ini verir; vermezse (öyle bir slayt yok, atlas kapalı) yalnız yazı kalır */
  function bicim(t, bag) {
    const b = bag || {};
    const ic = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/\[s\.?\s*([\d,\s–-]+)\]/g, (m, n) => (n.match(/\d+/g) || []).map(p => (b.s && b.s(+p)) || "").filter(Boolean).join(" ") || m)
      .replace(/\[atlas:\s*([^\]]+)\]/g, (m, ad) => (b.a && b.a(ad.trim())) || ad.trim())
      .replace(/<\/button>(?=[.,;:)])/g, "</button>&#8288;");        // nokta düğmeden kopup alt satıra düşmesin
    let h = "", ul = false;
    for (const s of String(t || "").split("\n")) {
      const m = s.match(/^\s*[-•]\s+(.*)/);
      if (m) { if (!ul) h += "<ul>"; ul = true; h += "<li>" + ic(m[1]) + "</li>"; continue; }
      if (ul) { h += "</ul>"; ul = false; }
      if (s.trim()) h += "<p>" + ic(s) + "</p>";
    }
    return h + (ul ? "</ul>" : "");
  }

  /* soru anlatımı: { yok } ya da { ozet, h: açılan parçaların HTML'i, daha: [[parça, düğme adı]] } */
  function soru(q, r, z, ek, harf, bag) {
    if (!z || z.h !== imza(q)) return { yok: 1, eski: !!z };
    const P = parcalar(q, r, ek).filter(p => metni(q, z, p));
    return {
      parca: P, ozet: P.length > (ek || []).length ? "İşaretlerine göre açıldı." : "Temiz çözmüşsün. İstersen bir şıkka bak.",
      h: P.map(p => '<section class="yrs"><h3>' + esc(baslik(q, r, p, harf)) + "</h3>" + bicim(metni(q, z, p), bag) + "</section>").join("")
        + (z.i ? '<section class="yrs ip"><h3>Bir dahakine</h3>' + bicim(z.i, bag) + "</section>" : ""),
      daha: [["a", "Baştan anlat"], ...q.o.map((_, i) => [i === q.a ? "d" : String(i), harf(i), i])].filter(([p]) => !P.includes(p) && metni(q, z, p))
        .sort((x, y) => (x[2] == null ? -1 : 0) - (y[2] == null ? -1 : 0) || String(x[1]).localeCompare(String(y[1]))).map(([p, ad]) => [p, ad]),
    };
  }

  /* "ne sorulur" listesi yalnız kayıtlardan: hocanın vurgusu ve çıkmış (bu slayt, sonra ±2). S(no) → { hv: [{n, q}], cx: [kök] } ya da null.
     Hocanın "bunu sormam" dediği yer (q: -1) ayrı söylenir */
  function dayanak(p, S) {
    const L = [];
    for (const d of [0, -1, 1, -2, 2]) {
      const x = S(p + d); if (!x) continue;
      const yer = d ? " (yakındaki slayt " + (p + d) + ")" : "";
      (x.hv || []).forEach(h => { if (h.q === -1 && d) return; L.push({ c: h.q === -1 ? "n" : "h", d, t: (h.q === -1 ? "Hoca “bunu sormam” dedi" : h.q ? "Hoca derste soru olarak geleceğini söyledi" : "Hoca derste vurguladı") + yer + ": " + h.n }); });
      (x.cx || []).forEach(c => L.push({ c: "c", d, t: "Çıkmışta soruldu" + yer + ": " + sade(c) }));
    }
    return L;
  }
  function slayt(p, metin, z, S, bag) {
    const D = dayanak(p, S), bu = D.filter(x => !x.d), var_ = z && z.h === slaytImza(metin);
    return {
      yok: !var_,
      h: (var_ ? '<section class="yrs"><h3>Olay ne?</h3>' + bicim(z.o, bag) + '</section><section class="yrs"><h3>Neye dikkat?</h3>' + bicim(z.d, bag) + "</section>" : "")
        + '<section class="yrs ip"><h3>Ne sorulur?</h3>' + (D.length ? "<ul>" + (bu.length ? bu : D).map(x => "<li>" + esc(x.t) + "</li>").join("") + "</ul>" : "<p>Bu slayt ve çevresi için hoca vurgusu ya da çıkmış kaydı yok.</p>") + "</section>",
    };
  }

  /* MedLock'taki exE ile aynı: adımlı çözümde yalnız işaretlenen şıkkın tuzağı görünür */
  function aciklama(e, sec, dogru) {
    let n = 0;
    return String(e || "").replace(/<span class="ct" data-o="(\d)">[\s\S]*?<\/span>/g, (m, i) => dogru ? "" : sec == null || sec < 0 ? (n++ ? "" : m) : +i === +sec ? m : "");
  }
  return { surum: "0.3", esc, sade, imza, slaytImza, parcalar, baslik, bicim, soru, dayanak, slayt, aciklama };
})();
