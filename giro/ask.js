// Ask: si fa una domanda e arrivano una risposta di una o due righe e le card dei posti, da aggiungere al giro con un tocco.
// Risponde il servizio Ask (modello open locale, voce con faster-whisper); se non è collegato o non risponde, la pagina cerca tra i suoi luoghi.
// Push-to-talk: tieni premuto il microfono, parla in qualsiasi lingua, rilascia; la risposta arriva nella stessa lingua.
// Dipende dalle funzioni della pagina (P, IT, io, aggiungere e togliere dal giro, apriDett, toast): va caricato dopo lo script principale.

const AKK = "atlantis-ask", AKS = "atlantis-ask-storia";
const AK = {cfg: LSG(AKK, {url: "", k: ""}), storia: LSG(AKS, []), busy: false, err: "", pan: false, aperta: null, ctrl: null};
const AKI = {
  stelle: SV('<path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
  mic: SV('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  invia: SV('<path d="M12 19V5M6 11l6-6 6 6"/>', ' stroke-width="2.4"'),
  ferma: SV('<rect x="7" y="7" width="10" height="10" rx="1.5"/>'),
  coperto: SV('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>'),
};
const AKSUG = [
  ["cibo", "Dove mangio qui vicino?"],
  ["notte", "Un bar per stasera"],
  ["coperto", "Qualcosa al coperto"],
  ["orologio", "Ho un'ora libera"],
  ["idea", "Una cosa insolita qui"],
];

// ---------- collegamento: il servizio sulla VM stampa un link con #ask=<indirizzo>&k=<token>
(function askAggancio() {
  const h = location.hash;
  if (!/^#ask=/.test(h)) return;
  const u = new URLSearchParams(h.slice(1));
  const url = (u.get("ask") || "").trim(), k = (u.get("k") || "").trim();
  try { history.replaceState(history.state, "", location.pathname + location.search); } catch (e) { location.hash = ""; }
  if (!/^https:\/\/[^\s/]+/.test(url) || k.length < 20) { toast("Link di collegamento non valido"); return; }
  AK.cfg = {url: url.replace(/\/+$/, ""), k}; LSS(AKK, AK.cfg);
  askProva().then(ok => toast(ok ? "Ask collegato" : "Ask collegato, ma il servizio ora non risponde"));
})();

function askAttivo() { return !!(AK.cfg && AK.cfg.url && AK.cfg.k); }
async function askProva() {
  if (!askAttivo()) return false;
  const j = await jget(AK.cfg.url + "/salute", 6000);
  AK.ok = !!(j && j.ok); AK.voce = j ? !!j.voce : undefined; return AK.ok;
}
function askSalva() { AK.storia = AK.storia.slice(0, 8); LSS(AKS, AK.storia); }

// ---------- contesto mandato al servizio: posizione, ora, meteo, giro e luoghi già nella pagina
function askContesto() {
  const t = oraLocale();
  const gg = new Intl.DateTimeFormat("it-IT", {timeZone: D.timeZone, weekday: "long", day: "numeric", month: "long"}).format(new Date());
  let giro = [];
  try { const pl = piano(); if (pl) giro = pl.out.filter(x => !x.ko).map(x => m2hm(x.arr) + " " + x.p.nome); } catch (e) {}
  const prec = AK.storia.filter(e => !e.demo && !e.err).slice(0, 3).reverse()
    .map(e => ({q: e.q, r: (e.r || "") + (e.l.length ? " Posti proposti: " + e.l.map(x => x.nome).join(", ") : "")}));
  return {
    destinazione: {nome: D.name, fuso: D.timeZone, bbox: [D.bounds.west, D.bounds.south, D.bounds.east, D.bounds.north],
      hotel: STAY.provvisorio ? null : {lat: +STAY.lat.toFixed(4), lng: +STAY.lng.toFixed(4)}},
    pos: io ? {lat: +io.lat.toFixed(5), lng: +io.lng.toFixed(5)} : null,
    zona: zona().n,
    quando: gg + ", ore " + t.hour + ":" + t.minute + (domani() ? " (il giro salvato è per domani)" : ""),
    meteo: typeof meteoOra === "function" ? meteoOra() : "",
    giro,
    luoghi: P.filter(p => p.tappa !== false && p.lat != null).map(p => { let g = null; try { g = giudizio(p); } catch (e) {}
      return {id: p.id, nome: p.nome, cat: catOf(p), lat: +(+p.lat).toFixed(5), lng: +(+p.lng).toFixed(5), zona: typeof quartiereDi === "function" ? quartiereDi(p) : "",
        stato: visti[p.id] ? "già visto" : g ? g.t : "", nota: String(p.perche || p.info || "").slice(0, 100), v: typeof valore === "function" ? +valore(p).toFixed(2) : 1}; }),
    interessi: typeof prof === "function" ? (prof().cat || []).map(c => CAT[c] ? CAT[c][0] : c).join(", ") : "",
    storia: prec,
  };
}

// ---------- senza servizio: risposta dai luoghi della pagina
function askNorm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
const AKKW = {
  cibo: /mangi|cibo|fame|pranz|cena|colazion|dim ?sum|noodl|ristor|street ?food|snack|dolc|\bte\b|caffe|zupp|brod/,
  notte: /\bbar\b|bere|drink|birr|cocktail|stasera|notte|locale|vino|aperitiv/,
  mercati: /mercat|shopping|compr|negoz|souvenir|bancarell/,
  cultura: /tempi|muse|storia|storic|cultur|arte|galleri|chies|monaster|antic/,
  natura: /parc|natura|panoram|vista|sentier|trekking|spiagg|verde|tramont|isol|cammin/,
  giri: /tram|traghett|ferry|barca|funicolar|giro in/,
};
function askLocale(q) {
  const t = askNorm(q);
  const cats = Object.keys(AKKW).filter(k => AKKW[k].test(t));
  const dentro = /piov|pioggia|copert|al chiuso|dentro|caldo|afa/.test(t);
  const parole = t.split(/[^a-z0-9]+/).filter(w => w.length >= 4);
  const perNome = typeof cercaLocale === "function" ? cercaLocale(q).filter(r => r.s >= 8).map(r => r.p) : P.filter(p => p.tappa !== false && parole.some(w => askNorm(p.nome).includes(w)));
  let cand = P.filter(p => p.tappa !== false && p.h && !visti[p.id] && (!cats.length || cats.includes(catOf(p))) && (!dentro || p.ar !== "fuori"));
  const vicino = /vicin|qui|near|here|附近|nearby/.test(t);
  if (vicino && io) { const v = cand.filter(p => km(io, p) < 1.5); if (v.length) cand = v; }
  const {lst, G} = ordinati(cand);
  const buoni = lst.filter(p => ["ok", "chiude"].includes(G.get(p.id).k));
  const scelti = [...new Set([...perNome, ...(buoni.length ? buoni : lst)])].slice(0, 4);
  const nomeCat = "";
  return {
    demo: true,
    r: scelti.length ? (buoni.length ? `Tra i tuoi luoghi${nomeCat}, questi convengono adesso.` : `Tra i tuoi luoghi${nomeCat}, i più comodi.`)
      : "Tra i tuoi luoghi non trovo niente di adatto.",
    l: scelti.map(p => ({id_esistente: p.id, nome: p.nome, categoria: catOf(p), lat: p.lat, lng: p.lng, zona: "", perche: "", dettagli: [], orari: [], durata_min: p.dur, wikipedia: ""})),
  };
}

// ---------- domanda
async function askChiedi(q) {
  q = String(q || "").replace(/\s+/g, " ").trim().slice(0, 500);
  if (!q || AK.busy) return;
  const diretta = window.ATLANTIS_ASK_INTENTS ? window.ATLANTIS_ASK_INTENTS(q) : null;
  if (diretta) { askMostra({q, r: diretta.text, l: [], html: diretta.html}); return; }
  AK.busy = true; AK.err = ""; AK.aperta = null;
  let e = null;
  const provvisoria = askAttivo() ? Object.assign(askLocale(q), {q, attesa: true}) : null;
  if (provvisoria) AK.storia.unshift(provvisoria);
  askRender();
  if (askAttivo()) {
    const ctl = new AbortController(); AK.ctrl = ctl; const to = setTimeout(() => ctl.abort(), 40000);
    try {
      const r = await fetch(AK.cfg.url + "/ask", {method: "POST", signal: ctl.signal,
        headers: {"Content-Type": "application/json", "Authorization": "Bearer " + AK.cfg.k},
        body: JSON.stringify({q, ctx: askContesto()})});
      const j = await r.json().catch(() => null);
      if (r.ok && j && Array.isArray(j.luoghi)) e = {q, r: String(j.risposta || ""), l: j.luoghi.filter(x => x && x.nome)};
      else AK.err = (j && j.errore) || "Il servizio non ha risposto bene.";
    } catch (err) {
      AK.err = ctl.signal.aborted && AK.ctrl === null ? "" : "L'AI non ha risposto in tempo: ti rispondo con i tuoi luoghi.";
    } finally { clearTimeout(to); }
    AK.ctrl = null;
    AK.storia = AK.storia.filter(x => x !== provvisoria);
    if (!e && AK.err === "") { AK.busy = false; askRender(); return; }
  }
  if (!e) { e = askLocale(q); e.q = q; }
  askMostra(e);
}
function askMostra(e) {
  e.ts = Date.now();
  AK.storia.unshift(e); askSalva();
  AK.busy = false; askRender();
  const b = $("#shBody"), a = $("#akR0"); if (a && b) b.scrollTop = Math.max(0, a.offsetTop - 70);
  const pts = e.l.map(x => askPosto(x)).filter(Boolean).map(p => [p.lat, p.lng]);
  if (pts.length) { if (io && km(io, STAY) < 25) pts.push([io.lat, io.lng]); inquadra(pts, 16); }
}
function askFerma() { if (AK.ctrl) { const c = AK.ctrl; AK.ctrl = null; c.abort(); } }

// il posto della pagina che corrisponde a una card (già presente, o aggiunto da qui)
function askPosto(x) {
  const id = x.pid || x.id_esistente;
  const p = id ? P.find(q => q.id === id) : null;
  if (p) return p;
  if (x.lat && x.lng) { const g = giaC({nome: x.nome, lat: x.lat, lng: x.lng}); if (g) return g; return {id: null, lat: x.lat, lng: x.lng}; }
  return null;
}

// ---------- aggiungere un posto proposto: diventa uno dei "tuoi" luoghi, con i testi della risposta
function askAggiungi(x) {
  const g = askPosto(x);
  if (g && g.id) {
    x.pid = g.id; askSalva();
    if (g.h && !visti[g.id] && !inGiro(g)) toggleCoda(g.id, null);
    else if (inGiro(g)) toggleCoda(g.id, null);
    else toast("È già nei luoghi: " + g.nome);
    askRender(); return;
  }
  const cat = CAT[x.categoria] ? x.categoria : "altro";
  const d0 = CATDEF[cat] || CATDEF.altro;
  const sch = [];
  if (x.perche) sch.push({t: "Perché andarci", p: [x.perche]});
  (x.dettagli || []).forEach(s => s && s.p && sch.push({t: s.t || "", p: [s.p]}));
  const p = {id: "a" + Date.now().toString(36), mio: true, ai: true, s: "mio", cat, nome: x.nome + (x.nome_locale ? " " + x.nome_locale : ""),
    lat: +(+x.lat).toFixed(6), lng: +(+x.lng).toFixed(6), gm: x.nome + (x.zona ? ", " + x.zona : "") + ", " + D.name,
    info: x.perche || [x.zona, CAT[cat][0]].filter(Boolean).join(", "), scheda: sch,
    h: x.orari && x.orari.length ? x.orari : d0.h, hStim: !(x.orari && x.orari.length), dur: x.durata_min || d0.dur, ar: d0.ar, modo: "walking"};
  if (x.wikipedia) p.wiki = x.wikipedia;
  const prima = istantanea();
  P.push(p); salvaMiei(); metti(p.id, true); if (IT.manuale) inserisciMeglio(p); itiSalva(); invalida();
  disegnaPin(); renderChips(); aggiornaViste();
  x.pid = p.id; askSalva(); askRender();
  const st = statoCoda(p);
  toast((st === "giro" ? "Aggiunto al giro: " : "Aggiunto, in coda: ") + x.nome, () => { eliminaMio(p.id, true); ripristina(prima); itiSalva(); invalida(); delete x.pid; askSalva(); aggiornaViste(); askRender(); });
  if (x.wikipedia) askWiki(p, x.wikipedia);
}
// foto e riassunto da Wikipedia, in coda ai testi della risposta
async function askWiki(p, url) {
  const m = String(url).match(/^https:\/\/(en|it|zh)\.(?:m\.)?wikipedia\.org\/wiki\/([^?#]+)/); if (!m) return;
  const j = await jget("https://" + m[1] + ".wikipedia.org/api/rest_v1/page/summary/" + m[2], 8000);
  if (!j || j.type === "disambiguation" || !P.includes(p)) return;
  if (j.thumbnail && j.thumbnail.source) p.img = j.thumbnail.source;
  if (j.extract && m[1] !== "zh") p.scheda = (p.scheda || []).concat([{t: "Da Wikipedia", p: paragrafi(j.extract)}]);
  salvaMiei(); disegnaPin(); aggiornaViste();
}

// ---------- vista
function askCard(x, i, j) {
  const p0 = askPosto(x), p = p0 && p0.id ? p0 : null;
  const cat = p ? catOf(p) : (CAT[x.categoria] ? x.categoria : "altro");
  const key = i + "-" + j, aperta = AK.aperta === key;
  let sotto = "";
  if (p && p.h) { const g = giudizio(p); sotto = [visti[p.id] ? "Visto" : g.t, tempoTxt(g)].filter(Boolean).join(" · "); }
  else if (x.lat) { const v = viaggio(origine(), {id: "x", lat: x.lat, lng: x.lng}); sotto = [x.zona, fmtMin(v.min) + " " + v.modo + " " + daTxt()].filter(Boolean).join(" · "); }
  const img = p ? foto0(p) : `<span class="akic">${IC[cat] || IC.altro}</span>`;
  const nel = p && inGiro(p), coda = nel && statoCoda(p) !== "giro";
  const bt = `<button class="qb${nel ? " on" : ""}${coda ? " coda" : ""}" data-akadd="${key}" aria-label="${nel ? "Togli dal giro" : "Aggiungi al giro"}">${nel ? IC.spunta : IC.piu}</button>`;
  let det = "";
  if (aperta && !p) {
    const sez = (x.dettagli || []).map(s => `<h4>${esc(s.t)}</h4><p>${esc(s.p)}</p>`).join("");
    const orari = x.orari && x.orari.length ? `<h4>Orari di oggi</h4><p>${x.orari.map(([a, c]) => a.replace(/^0/, "") + "-" + m2hm(hm2m(c))).join(", ")}, da verificare</p>` : "";
    const q = encodeURIComponent(x.nome + (x.zona ? ", " + x.zona : "") + ", " + D.name);
    const links = `<div class="aklk"><a href="https://www.google.com/maps/search/?api=1&query=${q}" target="_blank" rel="noopener">${IC.mappa}Maps</a>${x.wikipedia ? `<a href="${esc(x.wikipedia)}" target="_blank" rel="noopener">${IC.wiki}Wikipedia</a>` : ""}</div>`;
    det = `<div class="akx">${sez}${orari}${links}</div>`;
  }
  return `<div class="akc${p && visti[p.id] ? " visto" : ""}"><button class="rapri" data-ako="${key}" aria-expanded="${aperta}">${img}<div class="rc"><div class="rn"><span class="rcat">${IC[cat] || IC.altro}</span>${esc(x.nome)}</div>`
    + (x.perche ? `<div class="akp">${esc(x.perche)}</div>` : "")
    + (sotto ? `<div class="akd">${esc(sotto)}</div>` : "") + `</div></button>${bt}${det}</div>`;
}
function askRender() {
  const s = $("#tAsk"); if (!s) return;
  const att = askAttivo();
  const foc = document.activeElement && document.activeElement.id === "akT";
  const val = $("#akT") ? $("#akT").value : "";
  const mic = !AK.busy && !val.trim() && askVoceOk();
  let h = REC ? `<div class="akf rec"><span class="akdot"></span><span id="akRecS">0:00</span><span class="aklv" id="akLv">${"<i></i>".repeat(9)}</span><span id="akRecT" class="akrt">${REC.annulla ? "Rilascia per annullare" : "‹ Scorri per annullare"}</span><button id="akMic" class="on" aria-label="Rilascia per inviare">${AKI.mic}</button></div>`
    : `<div class="akf"><span class="akst">${AKI.stelle}</span><textarea id="akT" rows="1" maxlength="500" enterkeyhint="send" placeholder="${mic ? "Chiedi, o tieni premuto e parla" : "Chiedi un posto o un consiglio"}" aria-label="Domanda">${esc(val)}</textarea>`
    + (AK.busy ? `<button id="akGo" class="stop" aria-label="Ferma">${AKI.ferma}</button>` : mic ? `<button id="akMic" aria-label="Tieni premuto e parla">${AKI.mic}</button>` : `<button id="akGo" aria-label="Chiedi"${val.trim() ? "" : " disabled"}>${AKI.invia}</button>`) + `</div>`;
  h += `<button class="aks" id="akS" aria-expanded="${AK.pan}"><i class="${att ? (AK.ok === false ? "ko" : "on") : ""}"></i>${att ? (AK.ok === false ? "Servizio Ask non raggiungibile" : "AI locale" + (AK.voce ? ", anche a voce" : "")) : "Senza AI: cerco tra i tuoi luoghi"}</button>`;
  if (AK.pan) {
    h += `<div class="akpan"><label>Indirizzo del servizio<input id="akU" type="url" inputmode="url" autocomplete="off" placeholder="Incolla qui il link di Ask" value="${esc(AK.cfg.url)}"></label>`
      + `<label>Token<input id="akK" type="password" autocomplete="off" value="${esc(AK.cfg.k)}"></label>`
      + `<div class="akb"><button id="akSv">Salva</button>${att ? `<button id="akOff">Scollega</button>` : ""}</div>`
      + `<div class="inota">Chiedi il link di Ask all'assistente su Telegram e incollalo nel primo campo: indirizzo e token si compilano da soli.</div></div>`;
  }
  if (!AK.storia.length && !AK.busy) {
    h += `<div class="chips aksug">${AKSUG.map(([ic, t]) => `<button class="chip ic" data-aksug="${esc(t)}">${(AKI[ic] || IC[ic])}<span>${esc(t)}</span></button>`).join("")}</div>`;
  }
  if (AK.busy) h += `<div class="akbusy"><span></span><span></span><span></span></div>`;
  if (AK.err) h += `<div class="akerr">${IC.avviso}<span>${esc(AK.err)}</span></div>`;
  AK.storia.forEach((e, i) => {
    h += `<div class="akr${i ? " vecchia" : ""}"${i ? "" : ' id="akR0"'}><div class="akq">${e.voce ? `<span class="akv">${AKI.mic}</span>` : ""}${esc(e.q)}${e.attesa ? '<small>intanto dai tuoi luoghi, l\'AI arriva</small>' : e.demo ? '<small>senza AI</small>' : ""}</div>`
      + (e.r ? `<p class="akt">${esc(e.r)}</p>` : "") + (e.html || "") + e.l.map((x, j) => askCard(x, i, j)).join("") + `</div>`;
  });
  if (AK.storia.length) h += `<button class="akclr" id="akClr">Cancella le domande</button>`;
  s.innerHTML = h;
  const ta = $("#akT"); askAltezza(ta);
  if (foc) { ta.focus({preventScroll: true}); ta.setSelectionRange(ta.value.length, ta.value.length); }
}
function askAltezza(ta) { if (!ta) return; ta.style.height = "auto"; ta.style.height = Math.min(120, ta.scrollHeight) + "px"; }
function askX(key) { const [i, j] = key.split("-").map(Number); const e = AK.storia[i]; return e && e.l[j]; }

// ---------- eventi
(function askEventi() {
  const s = $("#tAsk"); if (!s) return;
  s.addEventListener("input", e => {
    if (e.target.id === "akT") { askAltezza(e.target); const g = $("#akGo"); if (g && !AK.busy) g.disabled = !e.target.value.trim(); if (!AK.busy && askVoceOk() && (!!$("#akMic")) === !!e.target.value.trim()) askRender(); }
  });
  s.addEventListener("keydown", e => {
    if (e.target.id === "akT" && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); const t = e.target.value; if (t.trim()) { e.target.value = ""; e.target.blur(); askChiedi(t); } }
  });
  s.addEventListener("focusin", e => { if (e.target.id === "akT" && shStato !== "alto") vai("alto"); });
  s.addEventListener("click", e => {
    const t = e.target;
    if (t.closest("#akGo")) { if (AK.busy) { askFerma(); return; } const ta = $("#akT"); const q = ta.value; if (q.trim()) { ta.value = ""; ta.blur(); askChiedi(q); } return; }
    const sg = t.closest("[data-aksug]"); if (sg) { askChiedi(sg.dataset.aksug); return; }
    if (t.closest("#akS")) { AK.pan = !AK.pan; askRender(); if (AK.pan && askAttivo()) askProva().then(askRender); return; }
    if (t.closest("#akSv")) {
      const incollato = $("#akU").value.trim().match(/#ask=([^&\s]+)&k=([^&\s]+)/);
      const u = incollato ? decodeURIComponent(incollato[1]).replace(/\/+$/, "") : $("#akU").value.trim().replace(/\/+$/, ""), k = incollato ? incollato[2] : $("#akK").value.trim();
      if (u && !/^https:\/\/[^\s/]+/.test(u)) { toast("L'indirizzo deve iniziare con https://"); return; }
      AK.cfg = {url: u, k}; LSS(AKK, AK.cfg); AK.ok = undefined; AK.pan = false; askRender();
      if (askAttivo()) askProva().then(ok => { toast(ok ? "Servizio raggiungibile" : "Il servizio non risponde"); askRender(); });
      return;
    }
    if (t.closest("#akOff")) { AK.cfg = {url: "", k: ""}; LSS(AKK, AK.cfg); AK.ok = undefined; AK.pan = false; askRender(); return; }
    if (t.closest("#akClr")) { const prima = AK.storia; AK.storia = []; askSalva(); AK.err = ""; askRender(); toast("Domande cancellate", () => { AK.storia = prima; askSalva(); askRender(); }); return; }
    const ad = t.closest("[data-akadd]"); if (ad) { const x = askX(ad.dataset.akadd); if (x) askAggiungi(x); return; }
    const ap = t.closest("[data-ako]");
    if (ap) {
      const x = askX(ap.dataset.ako); if (!x) return;
      const p = askPosto(x);
      if (p && p.id) { apriDett(p.id, true); return; }
      AK.aperta = AK.aperta === ap.dataset.ako ? null : ap.dataset.ako; askRender();
      if (x.lat) inquadra([[x.lat, x.lng]].concat(io && km(io, x) < 12 ? [[io.lat, io.lng]] : []), 16);
    }
  });
})();

// ---------- voce: tieni premuto il microfono, parla, rilascia; scorri a sinistra per annullare
const SRx = window.SpeechRecognition || window.webkitSpeechRecognition;
let REC = null;
function askVoceOk() { return (askAttivo() && AK.voce !== false && !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) || (!askAttivo() && !!SRx); }
function recMime() { for (const m of ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"]) if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) return m; return ""; }
async function recInizia(ev) {
  if (REC || AK.busy) return;
  REC = {t0: Date.now(), giu: true, annulla: false, x0: ev.clientX, chunks: []}; askRender(); recTick();
  if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) {}
  if (askAttivo() && AK.voce !== false && window.MediaRecorder) {
    try {
      const st = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true}});
      if (!REC) { st.getTracks().forEach(t => t.stop()); return; }
      const m = recMime(); const mr = new MediaRecorder(st, m ? {mimeType: m} : undefined);
      Object.assign(REC, {st, mr, mime: mr.mimeType || m, t0: Date.now()});
      mr.ondataavailable = e => { if (REC && e.data && e.data.size) REC.chunks.push(e.data); };
      mr.start(250); recLivello(st); REC.max = setTimeout(recFine, 60000);
      if (!REC.giu) { REC.annulla = true; recFine(); toast("Ora tieni premuto e parla"); }   // il permesso ha interrotto il tocco
    } catch (e) { REC = null; askRender(); toast(/NotAllowed|Security|denied/i.test((e && e.name) || "") ? "Microfono bloccato: consentilo nelle impostazioni del browser" : "Il microfono non si apre"); }
  } else if (SRx) {
    const r = new SRx(); r.lang = navigator.language || "it-IT"; r.interimResults = true; REC.sr = r; REC.testo = "";
    r.onresult = e => { if (!REC) return; REC.testo = [...e.results].map(x => x[0].transcript).join(" "); const t = $("#akRecT"); if (t) t.textContent = REC.testo; };
    r.onend = () => { if (REC && REC.sr === r) recChiudi(); };
    try { r.start(); } catch (e) {}
  }
}
function recTick() { if (!REC) return; const s = Math.floor((Date.now() - REC.t0) / 1000); const t = $("#akRecS"); if (t) t.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); REC.tk = setTimeout(recTick, 250); }
function recLivello(st) {
  try { const AC = window.AudioContext || window.webkitAudioContext; const ac = new AC(); const an = ac.createAnalyser(); an.fftSize = 256; ac.createMediaStreamSource(st).connect(an); const buf = new Uint8Array(an.frequencyBinCount); REC.ac = ac;
    const giro = () => { if (!REC || REC.ac !== ac) return; an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); const l = Math.min(1, m / 45);
      document.querySelectorAll("#akLv i").forEach((b, i) => { b.style.transform = `scaleY(${(.2 + l * (.55 + .45 * Math.abs(Math.sin(Date.now() / 140 + i)))).toFixed(2)})`; }); requestAnimationFrame(giro); };
    giro(); } catch (e) {}
}
function recFine() { if (!REC) return; const R = REC; R.giu = false; clearTimeout(R.max);
  if (R.mr && R.mr.state !== "inactive") { R.mr.onstop = () => recChiudi(); R.mr.stop(); return; }
  if (R.sr) { try { R.sr.stop(); } catch (e) { recChiudi(); } return; }
  if (!R.mr) return; // aspetta il permesso del microfono
  recChiudi(); }
function recChiudi() { const R = REC; if (!R) return; REC = null; clearTimeout(R.tk); clearTimeout(R.max);
  if (R.st) R.st.getTracks().forEach(t => t.stop()); if (R.ac) try { R.ac.close(); } catch (e) {}
  askRender(); if (R.annulla) return;
  if (Date.now() - R.t0 < 600) { toast("Tieni premuto il microfono mentre parli"); return; }
  if (R.sr) { if (R.testo && R.testo.trim()) askChiedi(R.testo); else toast("Non ho sentito niente"); return; }
  const b = new Blob(R.chunks, {type: R.mime || "audio/webm"}); if (b.size < 1500) { toast("Non ho sentito niente"); return; }
  askVoce(b, R.mime || b.type); }
async function askVoce(blob, mime) {
  if (AK.busy) return; AK.busy = true; AK.err = ""; AK.aperta = null; askRender(); let e = null;
  const b64 = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = ko; r.readAsDataURL(blob); }).catch(() => "");
  const ctl = new AbortController(); AK.ctrl = ctl; const to = setTimeout(() => ctl.abort(), 120000);
  try {
    const r = await fetch(AK.cfg.url + "/ask", {method: "POST", signal: ctl.signal, headers: {"Content-Type": "application/json", "Authorization": "Bearer " + AK.cfg.k}, body: JSON.stringify({audio: b64, mime, ctx: askContesto()})});
    const j = await r.json().catch(() => null);
    if (r.ok && j && Array.isArray(j.luoghi)) e = {q: String(j.trascrizione || "…"), voce: true, r: String(j.risposta || ""), l: j.luoghi.filter(x => x && x.nome)};
    else AK.err = (j && j.errore) || "Il servizio non ha capito la registrazione.";
  } catch (err) { AK.err = ctl.signal.aborted && AK.ctrl === null ? "" : "Il servizio Ask non risponde."; } finally { clearTimeout(to); }
  AK.ctrl = null; AK.busy = false; if (e) askMostra(e); else askRender();
}
(function askMicEventi() {
  document.addEventListener("pointerdown", e => { const b = e.target.closest && e.target.closest("#akMic"); if (!b || REC) return; e.preventDefault(); recInizia(e); }, {passive: false});
  addEventListener("pointermove", e => { if (!REC || !REC.giu) return; const a = e.clientX < REC.x0 - 70; if (a !== REC.annulla) { REC.annulla = a; const t = $("#akRecT"); if (t) t.textContent = a ? "Rilascia per annullare" : "‹ Scorri per annullare"; } });
  ["pointerup", "pointercancel"].forEach(ev => addEventListener(ev, () => { if (REC && REC.giu) recFine(); }));
  document.addEventListener("contextmenu", e => { if (e.target.closest && e.target.closest("#akMic")) e.preventDefault(); });
})();

(function askStile() {
  const st = document.createElement("style");
  st.textContent = `
#tAsk{padding:2px 0 24px}
.akf{display:flex;align-items:flex-end;gap:6px;margin:0 14px 6px;background:#f1f1f1;border-radius:20px;padding:5px 5px 5px 12px;min-height:46px}
.akst{flex:none;color:#111;display:flex;padding-bottom:8px}.akst svg{width:20px;height:20px}
#akT{flex:1;min-width:0;border:0;background:none;font:inherit;font-size:16px;line-height:1.35;padding:7px 0;color:#111;outline:none;resize:none;max-height:120px;-webkit-appearance:none;appearance:none}
#akGo{flex:none;width:36px;height:36px;border-radius:50%;border:0;background:#111;color:#fff;display:flex;align-items:center;justify-content:center}
#akGo svg{width:20px;height:20px}#akGo:disabled{background:#c9c9c9}#akGo.stop svg{width:16px;height:16px;fill:currentColor}
.aks{display:flex;align-items:center;gap:6px;border:0;background:none;color:#666;font-size:13px;padding:2px 16px 8px;min-height:30px}
.aks i{width:7px;height:7px;border-radius:50%;background:#bdbdbd;flex:none}.aks i.on{background:#2e7d32}.aks i.ko{background:#c62828}
.akpan{margin:0 14px 10px;padding:12px;border:1.5px solid var(--g2,#e6e6e6);border-radius:14px}
.akpan label{display:block;font-size:13px;font-weight:700;color:#444;margin-bottom:8px}
.akpan input{display:block;width:100%;box-sizing:border-box;margin-top:4px;border:1px solid #ddd;border-radius:10px;padding:10px;font:inherit;font-size:16px}
.akb{display:flex;gap:8px;margin:4px 0}.akb button{flex:1;border:0;border-radius:10px;padding:11px;font-size:15px;font-weight:700;background:#111;color:#fff}.akb #akOff{background:#f1f1f1;color:#111}
.aksug{flex-wrap:wrap;overflow:visible;padding:2px 14px 10px}.aksug .chip.ic{padding:8px 12px 8px 10px;gap:6px}.aksug .chip.ic span{font-size:14px;font-weight:600}
.akbusy{display:flex;gap:6px;padding:14px 18px}.akbusy span{width:8px;height:8px;border-radius:50%;background:#bbb;animation:akp 1s infinite ease-in-out}
.akbusy span:nth-child(2){animation-delay:.15s}.akbusy span:nth-child(3){animation-delay:.3s}
@keyframes akp{0%,80%,100%{opacity:.25;transform:scale(.8)}40%{opacity:1;transform:scale(1)}}
@media (prefers-reduced-motion:reduce){.akbusy span{animation:none;opacity:.6}}
.akerr{display:flex;gap:8px;align-items:flex-start;margin:0 16px 8px;font-size:14px;color:#444}.akerr svg{width:18px;height:18px;flex:none;color:#e08a00}
.akr{padding:6px 14px 10px}.akr.vecchia{opacity:.62;border-top:1px solid #eee;padding-top:12px}
.akq{font-size:14px;font-weight:700;color:#666;display:flex;align-items:center;gap:8px}.akq small{font-size:11px;font-weight:700;color:#999;border:1px solid #ddd;border-radius:6px;padding:1px 5px}
.akt{font-size:17px;line-height:1.4;margin:4px 0 6px;color:#111}
.akc{display:flex;flex-wrap:wrap;gap:6px;align-items:center;border-bottom:1px solid #eee;padding:10px 0}
.akc.visto{opacity:.6}.akc>.rapri{flex:1;min-width:0}
.akic{width:72px;height:72px;border-radius:12px;flex:none;background:var(--g1,#f4f4f4);display:flex;align-items:center;justify-content:center;color:#111}.akic svg{width:28px;height:28px}
.akp{font-size:15px;line-height:1.35;color:#222;margin-top:4px}
.akd{font-size:13px;color:#666;margin-top:4px}
.akx{flex-basis:100%;padding:2px 2px 4px 84px}
.akx h4{font-size:15px;font-weight:700;margin:8px 0 2px;color:#111}.akx p{font-size:15px;line-height:1.45;margin:0;color:#1a1a1a}
.aklk{display:flex;gap:8px;margin-top:10px}.aklk a{display:inline-flex;align-items:center;gap:6px;border-radius:10px;background:#f1f1f1;color:#111;text-decoration:none;font-size:14px;font-weight:700;padding:8px 12px}
.aklk svg{width:18px;height:18px}
.akf.rec{background:#fff;border:1.5px solid #e5e5ea;align-items:center;padding-left:14px;gap:10px}
.akdot{width:10px;height:10px;border-radius:50%;background:#ff3b30;flex:none;animation:akp 1s infinite ease-in-out}
#akRecS{font-variant-numeric:tabular-nums;font-weight:700;font-size:15px;flex:none}
.aklv{display:flex;gap:3px;align-items:center;height:24px;flex:none}.aklv i{display:block;width:3px;height:24px;border-radius:2px;background:#111;transform:scaleY(.2);transition:transform 80ms}
.akrt{flex:1;min-width:0;color:#8e8e93;font-size:14px;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#akMic{flex:none;width:36px;height:36px;border-radius:50%;border:0;background:#111;color:#fff;display:flex;align-items:center;justify-content:center;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;transition:transform 120ms}
#akMic svg{width:20px;height:20px}#akMic.on{transform:scale(1.25);background:#111}
.akv{display:inline-flex;margin-right:2px}.akv svg{width:14px;height:14px}
@media (prefers-reduced-motion:reduce){.akdot{animation:none}}
.akclr{display:block;margin:8px auto 0;border:0;background:none;color:#888;font-size:13px;padding:10px}
`;
  document.head.appendChild(st);
})();

if (askAttivo()) askProva().then(() => { if (typeof tab !== "undefined" && tab === "ask") askRender(); });
askRender();
