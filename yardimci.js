// Çalışma yardımcısı, deneme 0.2: hazır akıl. Anlatımlar hazir.json'da; işaretlere göre anında açılır, yapay zekâ çağrısı yok.
{
const SURUM = "0.2";
const $ = id => document.getElementById(id), HARF = "ABCDE";
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const duz = h => new DOMParser().parseFromString(String(h || "").replace(/<br\s*\/?>/g, " "), "text/html").body.textContent.trim();
const yeni = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const cap = ad => window.claude?.use ? window.claude.use(ad).catch(() => null) : Promise.resolve(null);
const DB = cap("db");

let Q = [], S = [], H = {}, bak = "S", cur = 0, sl = 1, donulecek = false;
const R = {}, O = {};      // R: soru cevapları, O: konuşma oturumları ("q:<id>" / "s:<no>")
try { Object.assign(R, JSON.parse(localStorage.getItem("yrd.r") || "{}")); } catch (e) {}
const sakla = () => { try { localStorage.setItem("yrd.r", JSON.stringify(R)); } catch (e) {} };
const cevap = q => R[q.id] || (R[q.id] = { om: {}, sec: null, bitti: false, sure: 0, kid: yeni() });
const oturum = k => O[k] || (O[k] = { kid: yeni(), ac: [], oy: null, not: "" });
const anahtar = () => bak === "S" ? "q:" + Q[cur].id : "s:" + sl;

/* ---------- kayıt (Claude'un okuduğu rapor) ---------- */
const kuyruk = {};
function yaz(id, veri) {
  const v = JSON.parse(JSON.stringify(Object.assign({ v: SURUM, at: new Date().toISOString() }, veri)));
  kuyruk[id] = (kuyruk[id] || Promise.resolve()).then(async () => { const db = await DB; if (db) await db.doc("kayit/" + id).set(v); }).catch(() => {});
}
function yazSoru(q) {
  const r = cevap(q);
  yaz(r.kid, { tur: "soru", soru: q.id, konu: q.t, secim: r.sec, dogru: q.a, sonuc: r.sec === q.a, isaret: r.om, sure: r.sure });
}
function yazOturum(k) {
  const o = O[k]; if (!o) return;
  yaz(o.kid, { tur: k[0] === "q" ? "aciklama" : "slayt", ref: k.slice(2), acilan: k[0] === "q" ? parcalar(Q.find(q => q.id === k.slice(2))) : [], oy: o.oy, not: o.not.slice(0, 2000) });
}

const sayfalar = q => (String(q.s).split("slayt")[1] || "").match(/\d+/g)?.map(Number).filter(p => S[p - 1]) || [];
function dayanak(p) {
  const L = [];
  for (const d of [0, -1, 1, -2, 2]) {
    const x = S[p + d - 1]; if (!x) continue;
    const yer = d ? ` (yakındaki slayt ${x.p})` : "";
    x.hv.forEach(h => L.push({ c: "h", d, t: (h.q ? "Hoca derste soru olarak geleceğini söyledi" : "Hoca derste vurguladı") + yer + ": " + h.n }));
    x.cx.forEach(c => L.push({ c: "c", d, t: "Çıkmışta soruldu" + yer + ": " + duz(c) }));
  }
  return L;
}

/* ---------- slayt görselleri: 20'şerli paketler, istendikçe iner ---------- */
const PK = {}, BL = {};
function gorsel(p) {
  if (BL[p]) return Promise.resolve(BL[p]);
  const n = Math.floor((p - 1) / 20);
  PK[n] = PK[n] || fetch("slayt-" + n + ".json").then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => { delete PK[n]; return {}; });
  return PK[n].then(o => { if (!o[p]) return null; const b = atob(o[p]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); const blob = new Blob([u], { type: "image/webp" }); return BL[p] = { blob, url: URL.createObjectURL(blob) }; });
}

/* ---------- yardımcı paneli ---------- */
function bicim(t) {
  const ic = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\[s\.?\s*([\d,\s–-]+)\]/g, (m, n) => (n.match(/\d+/g) || []).filter(p => S[p - 1]).map(p => `<button type="button" class="sl" data-sl="${+p}">s. ${+p}</button>`).join(" ") || m);
  let h = "", ul = false;
  for (const s of t.split("\n")) {
    const m = s.match(/^\s*[-•]\s+(.*)/);
    if (m) { if (!ul) h += "<ul>"; ul = true; h += "<li>" + ic(m[1]) + "</li>"; continue; }
    if (ul) { h += "</ul>"; ul = false; }
    if (s.trim()) h += "<p>" + ic(s) + "</p>";
  }
  return h + (ul ? "</ul>" : "");
}

/* ---------- hangi parçalar açılır: işaretlerden ---------- */
// "d" doğru şık, "a" baştan mantık, "A".."E" yanlış şıklar
function parcalar(q) {
  const r = cevap(q), o = oturum("q:" + q.id), L = [];
  if (r.om[q.a]) L.push("d");
  if (r.sec === null) L.push("a"); else if (r.sec !== q.a) L.push(HARF[r.sec]);
  q.o.forEach((_, i) => { if (r.om[i] === "u" && i !== q.a) L.push(HARF[i]); });
  return [...new Set([...L, ...o.ac])];
}
function baslik(q, p) {
  const r = cevap(q);
  if (p === "a") return "Mantığı";
  if (p === "d") return r.om[q.a] === "x" ? `${HARF[q.a]} doğruydu, elemiştin` : r.om[q.a] === "u" ? `${HARF[q.a]} doğru, emin değildin` : `Neden ${HARF[q.a]}?`;
  const i = HARF.indexOf(p);
  return `Neden ${p} değil?` + (r.sec === i ? " Seçmiştin" : r.om[i] === "u" ? " Emin değildin" : "");
}
function panel() {
  const k = anahtar(), o = oturum(k), q = Q[cur], once = bak === "S" && !cevap(q).bitti;
  let h = "", hz = "", alt = "";
  if (once) alt = "Cevapla, takıldığın şıklar burada açılsın.";
  else if (bak === "S") {
    const z = H.sorular[q.id], P = parcalar(q);
    alt = P.length > o.ac.length ? "İşaretlerine göre açıldı." : "Temiz çözmüşsün. İstersen bir şıkka bak.";
    h = P.map(p => `<section class="msg"><h3>${esc(baslik(q, p))}</h3>${bicim(p === "a" ? z.a : p === "d" ? z.d : z.s[p])}</section>`).join("") + `<section class="msg ip"><h3>Bir dahakine</h3>${bicim(z.i)}</section>`;
    hz = [["a", "Baştan anlat"], ...q.o.map((_, i) => [i === q.a ? "d" : HARF[i], HARF[i]])].filter(([p]) => !P.includes(p)).map(([p, ad]) => `<button type="button" class="b" data-ac="${p}">${ad}</button>`).join("");
  } else {
    const z = H.slaytlar[sl], D = dayanak(sl), bu = D.filter(x => !x.d);
    alt = "Slayt " + sl;
    h = z ? `<section class="msg"><h3>Olay ne?</h3>${bicim(z.o)}</section><section class="msg"><h3>Neye dikkat?</h3>${bicim(z.d)}</section>` : '<p class="bek">Bu slaytın anlatımı henüz yazılmadı. Şimdilik hocanın vurguladığı ve çıkmışta sorulan slaytlar hazır.</p>';
    h += `<section class="msg ip"><h3>Ne sorulur?</h3>` + (D.length ? `<ul>${(bu.length ? bu : D).map(x => `<li>${esc(x.t)}</li>`).join("")}</ul>` : "<p>Bu slayt ve çevresi için hoca vurgusu ya da çıkmış kaydı yok.</p>") + "</section>";
  }
  $("alt").textContent = alt; $("hiz").innerHTML = hz; $("hizb").hidden = !hz; $("akis").innerHTML = h;
  $("oy").hidden = $("form").hidden = once || (bak === "L" && !H.slaytlar[sl]);
  $("oy").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.oy === o.oy));
  $("form").hidden = $("form").hidden || o.oy !== "oturmadi"; $("yazildi").hidden = !o.not || $("form").hidden;
}

/* ---------- soru ---------- */
function dots() {
  $("dots").innerHTML = Q.map((q, i) => { const r = R[q.id]; return `<button type="button" data-q="${i}" aria-label="Soru ${i + 1}" class="${i === cur ? "cur " : ""}${r?.bitti ? r.sec === q.a ? "ok" : "bad" : ""}">${i + 1}</button>`; }).join("");
}
function soru() {
  const q = Q[cur], r = cevap(q);
  $("soru").innerHTML = `<p class="konu">${esc(q.t)}${q.cx ? " · Çıkmış" : ""}</p><p class="kok">${q.q}</p>` + q.o.map((o, i) => {
    const m = r.om[i];
    if (r.bitti) return `<div class="opt son ${i === q.a ? "dogru" : i === r.sec ? "yanlis" : ""} ${m === "x" ? "x" : ""}"><span class="sec"><b>${HARF[i]}</b><span>${o}</span></span><span class="etk">${m === "u" ? "? emin değildin" : m === "x" ? "✕ elemiştin" : i === r.sec ? "seçtin" : ""}</span></div>`;
    return `<div class="opt ${m || ""} ${r.sec === i ? "sel" : ""}"><button type="button" class="sec" data-o="${i}" aria-pressed="${r.sec === i}"><b>${HARF[i]}</b><span>${o}</span></button><button type="button" class="t" data-m="u" data-i="${i}" aria-pressed="${m === "u"}" aria-label="${HARF[i]} şıkkından emin değilim">?</button><button type="button" class="t" data-m="x" data-i="${i}" aria-pressed="${m === "x"}" aria-label="${HARF[i]} şıkkını ele">✕</button></div>`;
  }).join("") + (r.bitti ? `<div class="acik"><h2>${r.sec === null ? "Bilmiyorum dedin." : r.sec === q.a ? "Doğru." : "Yanlış."} Doğru cevap ${HARF[q.a]}.</h2><div>${q.e}</div><div class="row">${sayfalar(q).map(p => `<button type="button" class="sl" data-sl="${p}">s. ${p}</button>`).join("")}</div></div>
    <div class="row"><button type="button" class="b" data-is="tekrar">Yeniden çöz</button><span class="sp"></span>${cur < Q.length - 1 ? '<button type="button" class="b p" data-is="ileri">Sonraki soru</button>' : ""}</div>`
    : `<div class="row"><button type="button" class="b" data-is="bilmem">Bilmiyorum</button><span class="sp"></span><button type="button" class="b p" data-is="cevapla" ${r.sec === null ? "disabled" : ""}>Cevapla</button></div>`);
  dots(); panel();
}
/* ---------- slayt ---------- */
function slayt(p) {
  sl = Math.min(S.length, Math.max(1, p | 0)); $("git").value = sl;
  const bu = sl; $("img").removeAttribute("src"); gorsel(sl).then(b => { if (b && sl === bu) $("img").src = b.url; }); $("img").alt = "Slayt " + sl + ": " + S[sl - 1].t.slice(0, 140);
  $("onc").disabled = sl === 1; $("son").disabled = sl === S.length;
  if (sl < S.length) gorsel(sl + 1);
  panel();
}
function gec(v) {
  bak = v; $("vS").hidden = v !== "S"; $("vL").hidden = v !== "L"; $("tabS").setAttribute("aria-pressed", v === "S"); $("tabL").setAttribute("aria-pressed", v === "L");
  $("don").hidden = !donulecek; $("mesaj").value = "";
  v === "S" ? soru() : slayt(sl);
}

document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b || !Q.length) return; const d = b.dataset, q = Q[cur], r = cevap(q);
  if (d.sl) { donulecek = bak === "S"; sl = +d.sl; gec("L"); scrollTo(0, 0); }
  else if (b.id === "tabS" || b.id === "don") { donulecek = false; gec("S"); }
  else if (b.id === "tabL") { donulecek = false; gec("L"); }
  else if (b.id === "onc") slayt(sl - 1); else if (b.id === "son") slayt(sl + 1);
  else if (b.id === "yak") b.setAttribute("aria-pressed", $("kap").classList.toggle("z"));
  else if (d.q) { cur = +d.q; $("mesaj").value = ""; soru(); }
  else if (d.o) { const i = +d.o; if (r.om[i] === "x") return; r.sec = r.sec === i ? null : i; sakla(); soru(); }
  else if (d.m) { const i = +d.i; if (r.om[i] === d.m) delete r.om[i]; else { r.om[i] = d.m; if (d.m === "x" && r.sec === i) r.sec = null; } sakla(); soru(); }
  else if (d.ac) { oturum(anahtar()).ac.push(d.ac); yazOturum(anahtar()); panel(); }
  else if (d.oy) { const k = anahtar(), o = oturum(k); o.oy = o.oy === d.oy ? null : d.oy; $("mesaj").value = o.not; yazOturum(k); panel(); if (o.oy === "oturmadi") $("mesaj").focus(); }
  else if (d.is === "cevapla" || d.is === "bilmem") { if (d.is === "bilmem") r.sec = null; r.bitti = true; sakla(); yazSoru(q); soru(); }
  else if (d.is === "tekrar") { delete R[q.id]; delete O["q:" + q.id]; sakla(); soru(); }
  else if (d.is === "ileri") { cur++; soru(); scrollTo(0, 0); }
});
$("form").addEventListener("submit", e => { e.preventDefault(); const o = oturum(anahtar()); o.not = $("mesaj").value.trim(); yazOturum(anahtar()); panel(); });
$("mesaj").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && matchMedia("(pointer:fine)").matches) { e.preventDefault(); $("form").requestSubmit(); } });
$("git").addEventListener("change", e => slayt(+e.target.value || sl));
setInterval(() => { if (Q.length && bak === "S" && !document.hidden) { const r = cevap(Q[cur]); if (!r.bitti && r.sure < 900) { r.sure++; if (r.sure % 5 === 0) sakla(); } } }, 1000);

const basla = async s => {
  try {
    const [v, h] = await Promise.all(["veri.json", "hazir.json"].map(f => fetch(f).then(r => r.json()))); Q = v.sorular; S = v.slaytlar; H = h;
    if (s?.bak) { cur = Math.min(Q.length - 1, s.cur | 0); sl = s.sl || 1; Object.assign(O, s.O || {}); gec(s.bak); $("mesaj").value = s.m || ""; } else { const i = Q.findIndex(q => !R[q.id]?.bitti); cur = Math.max(0, i); gec("S"); }
  } catch (e) { $("soru").innerHTML = '<p class="hata">Sorular yüklenemedi. Sayfayı yenile.</p>'; }
};
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ bak, cur, sl, O, m: $("mesaj").value }));
hot?.ready ? hot.ready(basla) : basla(hot?.data);
}
