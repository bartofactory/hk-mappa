const VER=window.ATLANTIS_VERSION;
const D=window.ATLANTIS_DESTINATION;
const VK="atlantis-visto:"+D.id;
// Where the traveler sleeps is private: it lives only on this phone, never in the code or on the site.
// It is set from Profile or by opening a private link with #stay=lat,lng,name|address (sent by the assistant).
const STAY_KEY="atlantis-stay:"+D.id;
// "stay=lat,lng,name|address", alone or inside a link
function leggiStayLink(testo){const m=String(testo||"").match(/(?:^|[#&?])stay=([^&\s]+)/);if(!m)return null;
  let v=m[1];try{v=decodeURIComponent(v)}catch(e){}const[lat,lng,...resto]=v.split(",");const[nome,indirizzo]=resto.join(",").split("|");
  return lat&&lng&&isFinite(+lat)&&isFinite(+lng)?{lat:+lat,lng:+lng,nome:(nome||"Hotel").trim(),indirizzo:(indirizzo||"").trim()}:null}
function stayDaLink(){const s=leggiStayLink(location.hash);if(!/(?:^#|&)stay=/.test(location.hash))return false;
  if(s)try{localStorage.setItem(STAY_KEY,JSON.stringify(s))}catch(e){}
  const altro=location.hash.slice(1).split("&").filter(x=>x&&!x.startsWith("stay=")).join("&");
  history.replaceState(null,"",location.pathname+location.search+(altro?"#"+altro:""));return!!s}
stayDaLink();
function leggiStay(){try{const s=JSON.parse(localStorage.getItem(STAY_KEY)||"null");if(s&&isFinite(s.lat)&&isFinite(s.lng))return{id:"hotel",lat:+s.lat,lng:+s.lng,nome:s.nome||"Hotel",indirizzo:s.indirizzo||"",q:s.indirizzo||(s.lat+","+s.lng),giornata:!!s.giornata}}catch(e){}
  return{id:"hotel",lat:D.center.lat,lng:D.center.lng,nome:"Centro di "+D.name,indirizzo:"",q:D.center.lat+","+D.center.lng,provvisorio:true}}
let STAY=leggiStay();
// link pulito: tolgo dalla barra ogni ?v= o ?_= (i vecchi link funzionano ancora)
if(location.search)history.replaceState(null,"",location.pathname+location.hash);
const SEZ=Object.assign({stasera:"Stasera",citta:"Città",domani:"Domani",alt:"Alternative"},D.sections);
const SEZC={stasera:"#ffd400",citta:"#b388ff",domani:"#e76f51",alt:"#8ecae6"};
const ORD=["stasera","citta","domani","alt"];
// categorie dei luoghi (le sezioni "s" restano solo dentro: decidono la coda di partenza)
const CAT={cibo:["Mangiare","#111"],mercati:["Mercati","#111"],cultura:["Storia","#111"],musei:["Musei","#111","cultura"],templi:["Templi","#111","cultura"],natura:["Parchi e natura","#111"],panorami:["Panorami","#111","natura"],notte:["Bar e notte","#111"],giri:["Giri e trasporti","#111"],shopping:["Shopping","#111","mercati"],svago:["Svago","#111","notte"],altro:["Altro","#111"]};
function gusto(c){return(CAT[c]&&CAT[c][2])||c}
for(const[k,v]of Object.entries(D.categoryLabels||{}))if(CAT[k])CAT[k][0]=v;
const CATO=Object.keys(CAT);
function catOf(p){return p&&CAT[p.cat]?p.cat:"altro"}
function catCol(p){return CAT[catOf(p)][1]}
let P=[];
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const LSG=(k,d)=>{try{const v=localStorage.getItem(k);return v===null?d:JSON.parse(v)}catch(e){return d}};
const LSS=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let visti=LSG(VK,{});
let filtro=LSG("atlantis12-filtro","tutte");
let io=null,gpsWatch=null,gpsNegato=false,ultimoIoRender=null;
let tab="posti",dettId=null,dettDa="posti";
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}

// ===== icone (SVG, niente emoji) =====
const SV=(d,extra)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"${extra||""}>${d}</svg>`;
const IC={
  foto:SV('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-9 8"/>'),
  piedi:SV('<circle cx="13" cy="4" r="2"/><path d="M10 21l2-6 3 3v3M9 12l2-4 4 2 2 3M11 8l-2 5"/>'),
  mtr:SV('<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 21l1.5-4M15 21l-1.5-4"/><circle cx="9" cy="14" r=".8" fill="currentColor"/><circle cx="15" cy="14" r=".8" fill="currentColor"/>'),
  tram:SV('<rect x="6" y="5" width="12" height="13" rx="2"/><path d="M6 11h12M9 2h6M12 2v3M9 21l1-3M15 21l-1-3"/>'),
  bus:SV('<rect x="4" y="4" width="16" height="13" rx="2"/><path d="M4 11h16M7 20v-3M17 20v-3"/>'),
  nave:SV('<path d="M3 17l2-6h14l2 6M7 11V7h10v4M12 7V4"/><path d="M2 20c2 1 4 1 6 0s4-1 6 0 4 1 6 0"/>'),
  taxi:SV('<path d="M5 16V12l2-5h10l2 5v4"/><rect x="3" y="12" width="18" height="5" rx="1"/><path d="M10 4h4"/>'),
  sole:SV('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  goccia:SV('<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/>'),
  pioggia:SV('<path d="M7 15a4 4 0 0 1-.5-8A5 5 0 0 1 16 6a3.5 3.5 0 0 1 1 7"/><path d="M8 18l-1 3M12 17l-1 3M16 17l-1 3"/>'),
  fulmine:SV('<path d="M7 14a4 4 0 0 1-.5-8A5 5 0 0 1 16 5a3.5 3.5 0 0 1 1 7"/><path d="M12 12l-2 5h4l-2 5"/>'),
  parz:SV('<path d="M8 3v1.5M3.5 8H5M4.8 4.8l1 1M12.2 4.8l-1 1"/><path d="M5.6 11a3.5 3.5 0 1 1 6.2-3"/><path d="M9 20a3.5 3.5 0 0 1-.4-7A4.5 4.5 0 0 1 17 12a3 3 0 0 1 .5 8z"/>'),
  avviso:SV('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>'),
  nuvola:SV('<path d="M7 18a4.5 4.5 0 0 1-.6-9A5.5 5.5 0 0 1 17 8a4 4 0 0 1 .5 10z"/>'),
  vento:SV('<path d="M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h7"/>'),
  freddo:SV('<path d="M12 2v20M4 6l16 12M20 6L4 18"/>'),
  piu:SV('<path d="M12 5v14M5 12h14"/>',' stroke-width="2.6"'),
  spunta:SV('<path d="M5 12.5l4.5 4.5L19 7"/>',' stroke-width="2.6"'),
  cibo:SV('<path d="M3 12h18a9 8 0 0 1-18 0z"/><path d="M10 9l7-6M14 9l6-4"/>'),
  mercati:SV('<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>'),
  cultura:SV('<path d="M2 9l10-5 10 5M4 9h16M6 9v9M10 9v9M14 9v9M18 9v9M3 20h18"/>'),
  natura:SV('<path d="M2 20l7-11 4 6 3-4 6 9z"/><circle cx="17" cy="6" r="2"/>'),
  notte:SV('<path d="M5 4h14l-7 8z"/><path d="M12 12v8M8 20h8"/>'),
  giri:SV('<path d="M3 17l2-6h14l2 6M7 11V7h10v4M12 7V4"/><path d="M2 20c2 1 4 1 6 0s4-1 6 0 4 1 6 0"/>'),
  altro:SV('<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  musei:SV('<path d="M3 21h18M5 21V10M19 21V10M12 3l9 5H3z"/><rect x="9" y="12" width="6" height="9"/>'),
  templi:SV('<path d="M3 9c3 0 6-2 9-5 3 3 6 5 9 5M5 9v2h14V9M7 11v9M17 11v9M4 20h16M10 20v-5h4v5"/>'),
  panorami:SV('<circle cx="12" cy="12" r="3"/><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><path d="M12 2v2M12 20v2"/>'),
  shopping:SV('<path d="M6 7h12l1 14H5z"/><path d="M9 7a3 3 0 0 1 6 0"/>'),
  svago:SV('<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01"/>'),
  idea:SV('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.8 10.6c.6.6.8 1.3.8 2.4h6c0-1.1.2-1.8.8-2.4A6 6 0 0 0 12 3z"/>'),
  naviga:SV('<path d="M3 11l18-8-8 18-2-8z" fill="currentColor"/>'),
  luna:SV('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  orologio:SV('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  chiuso:SV('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  cerca:SV('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
  mappa:SV('<path d="M9 4l6 2 5-2v14l-5 2-6-2-5 2V6z"/><path d="M9 4v14M15 6v14"/>'),
  wiki:SV('<text x="12" y="17.5" text-anchor="middle" font-size="16" font-weight="700" fill="currentColor" stroke="none" font-family="Georgia,Times,serif">W</text>'),
  occhio:SV('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  x:SV('<path d="M6 6l12 12M18 6L6 18"/>',' stroke-width="2.4"'),
  giu:SV('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  qui:SV('<circle cx="12" cy="12" r="5" fill="currentColor"/>'),
  bandiera:SV('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
  biglietto:SV('<path d="M3 9V7a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v2a3 3 0 0 0 0 6v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2a3 3 0 0 0 0-6z"/><path d="M15 6v2M15 11v2M15 16v2"/>'),
  web:SV('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>')
};

// ===== ricerca nei luoghi: il titolo pesa molto più del testo; accenti, maiuscole ed errori lievi non contano =====
function norm(t){return String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]+/g," ").trim()}
function parole(t){return[...new Set(norm(t).split(" ").filter(Boolean))]}
function quartiereDi(p){let b=null,bd=1e9;for(const z of ZONE){const d=km(p,{lat:z[1],lng:z[2]});if(d<bd){bd=d;b=z}}return b&&bd<2.5?b[0]:""}
function testoDi(p){const a=[p.perche,p.info,p.cons,[].concat(p.tipico||[]).join(". ")];for(const z of p.scheda||[]){if(typeof z==="string")a.push(z);else{a.push(...[].concat(z.p||[]));a.push(...[].concat(z.l||[]))}}return a.filter(Boolean).join(" ")}
let IDX=null,IDXn=0;
function indice(){const ps=posti();if(IDX&&IDXn===ps.length)return IDX;IDXn=ps.length;
  return IDX=ps.map(p=>{const raw=testoDi(p);return{p,n:norm(p.nome),nw:parole(p.nome),cw:parole((CAT[catOf(p)]||[""])[0]),zw:parole(quartiereDi(p)),gw:parole(p.gm),tw:parole(raw),raw}})}
function lev(a,b,max){if(Math.abs(a.length-b.length)>max)return max+1;let pr=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const cu=[i];let mn=i;for(let j=1;j<=b.length;j++){cu[j]=Math.min(pr[j]+1,cu[j-1]+1,pr[j-1]+(a[i-1]===b[j-1]?0:1));if(cu[j]<mn)mn=cu[j]}if(mn>max)return max+1;pr=cu}return pr[b.length]}
// quanto una parola cercata somiglia alle parole di un campo: uguale 1, inizio 0,8, dentro 0,5, con un errore 0,4
function somiglia(k,ws){let b=0;for(const w of ws){if(w===k)return 1;if(w.startsWith(k)){b=Math.max(b,.8);continue}if(k.length>=4&&w.includes(k)){b=Math.max(b,.5);continue}
  if(k.length>=5&&b<.4){const m=k.length>=8?2:1;if(lev(k,w,m)<=m||(w.length>k.length&&lev(k,w.slice(0,k.length),m)<=m))b=.4}}return b}
// sinonimi italiano-inglese (molti nomi dei posti sono in inglese) e radice delle parole lunghe (mercato/mercati)
const SIN={mercato:["market"],mercati:["market"],tempio:["temple"],templi:["temple"],museo:["museum"],musei:["museum"],parco:["park"],giardino:["garden"],isola:["island"],villaggio:["village"],strada:["street"],via:["street","road"],porto:["harbour","pier"],traghetto:["ferry"],monastero:["nunnery"],sentiero:["trail"],spiaggia:["beach"],pesce:["fish","seafood"],uccelli:["bird"],fiori:["flower"],notte:["night"],polizia:["police"],tramonto:["sunset"],lungomare:["promenade"]};
function varianti(k){const v=[[k,1]];for(const s of SIN[k]||[])v.push([s,.9]);if(k.length>=5)v.push([k.slice(0,-1),.85]);return v}
function sc(v,ws){let b=0;for(const[k,f]of v){const m=somiglia(k,ws)*f;if(m>b)b=m}return b}
function cercaLocale(q){const Q=norm(q);if(!Q)return[];let ks=Q.split(" ").filter(k=>k.length>=2);if(!ks.length)ks=[Q];const r=[];const V=ks.map(varianti);
  for(const x of indice()){let s=0,tit=0,ok=true;
    for(const v of V){const a=sc(v,x.nw)*10,m=Math.max(a,sc(v,x.cw)*4,sc(v,x.zw)*4,sc(v,x.gw)*3,sc(v,x.tw)*1.5);if(!m){ok=false;break}s+=m;if(a)tit++}
    if(!ok)continue;if(x.n.includes(Q))s+=8;if(x.n.startsWith(Q))s+=4;if(tit===ks.length)s+=4;r.push({p:x.p,s,x,ks})}
  r.sort((a,b)=>b.s-a.s);const top=r.length?r[0].s:0;return r.filter(x=>x.s>=top*.4).slice(0,8)}
function inInglese(t){return norm(t).split(" ").map(k=>(SIN[k]||[k])[0]).join(" ")}
// mette in evidenza le parole trovate
function evid(t,ks){return String(t).split(/([A-Za-z0-9\u00c0-\u024f\u3400-\u9fff]+)/).map(w=>{const n=norm(w);return n&&ks.some(k=>n===k||n.startsWith(k)||(k.length>=4&&n.includes(k)))?`<mark>${esc(w)}</mark>`:esc(w)}).join("")}
// la frase del testo che contiene la parola cercata, corta
function frase(raw,ks){const fr=raw.match(/[^.!?]+[.!?]*/g)||[];const f=fr.find(s=>{const w=parole(s);return ks.some(k=>somiglia(k,w)>=.5)});if(!f)return"";
  let t=f;if(t.length>120){const n=norm(t);let i=-1;for(const k of ks){i=n.indexOf(k);if(i>=0)break}const a=Math.max(0,i-40);t=(a?"…":"")+t.slice(a,a+110)+"…"}return t}
let cercaLoc=[];
function locHtml(){if(!cercaLoc.length)return"";return`<div class="csez">Nei tuoi luoghi</div>`+cercaLoc.map(r=>{const p=r.p,f=somiglia(r.ks[0],r.x.nw)?"":frase(r.x.raw,r.ks);
  const ev=r.ks.flatMap(k=>varianti(k).map(v=>v[0]));return`<button class="cr cl" data-loc="${p.id}">${foto(p)}<span class="ct"><b>${evid(p.nome,ev)}</b><small>${f?evid(f,ev):esc([(CAT[catOf(p)]||[""])[0],quartiereDi(p)].filter(Boolean).join(" · "))}</small></span></button>`}).join("")}

// ===== scheda ricca: orari della settimana, ingresso, perché visitarla =====
const GGN=["Domenica","Lunedì","Martedì","Mercoledì","Giovedì","Venerdì","Sabato"];
function oreTxt(h){if(!h)return"";if(!h.length)return"Chiuso";if(h.length===1&&hm2m(h[0][0])<=0&&hm2m(h[0][1])>=1440)return"Sempre aperto";return h.map(([a,c])=>a.replace(/^0/,"")+"-"+m2hm(hm2m(c))).join(", ")}
function ingChip(i){if(!i)return"";if(i.tipo==="gratis")return"Ingresso gratis";if(i.tipo==="misto")return"Gratis, mostre a pagamento";const pr=(i.prezzo||"").split(/[,;(]/)[0].trim();if(i.tipo==="consumazione")return pr?pr:"Paghi quello che consumi";return pr||"A pagamento"}
function ingLungo(i){if(!i)return"";return i.tipo==="gratis"?"Ingresso gratis":i.tipo==="misto"?"Ingresso gratis"+(i.prezzo?"; a pagamento: "+i.prezzo:", alcune parti a pagamento"):i.tipo==="consumazione"?(i.prezzo?"Si paga quello che consumi: "+i.prezzo:"Si paga quello che consumi"):(i.prezzo||"A pagamento")}
function dataIt(d){const m=String(d||"").match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?(+m[3])+"/"+(+m[2])+"/"+m[1]:""}

// ===== profilo dei gusti: pesa sul giro (categorie, ritmo, quanto camminare, fasce, dove mangiare) =====
const VX={ask:{sez:"tAsk",render:()=>{if(window.askRender)askRender()}},prof:{sez:"tProf",render:()=>profRender()}};
const PK="atlantis-profilo";let PROF=LSG(PK,null);
const FASCE={mattina:[540,780,"Mattina","9-13"],pomeriggio:[780,1080,"Pomeriggio","13-18"],sera:[1080,1380,"Sera","18-23"],notte:[1320,1560,"Notte","22-2"]};
function profDef(){return{cat:[],ritmo:"giusto",mezzi:"misto",fasce:[],cibo:"mezzo",fatto:false,passo:0}}
function prof(){return PROF||profDef()}
function wCat(c){const p=prof();return!p.cat||!p.cat.length||p.cat.includes(gusto(c))?1:.35}
function durP(p){return Math.round(p.dur*({tranquillo:1.3,intenso:.8}[prof().ritmo]||1))}
function capTappe(){return{tranquillo:6,giusto:14}[prof().ritmo]||99}
function sogliaPiedi(){return{piedi:25,poco:8}[prof().mezzi]||20}
function profSalva(nuovo){PROF=Object.assign(prof(),nuovo||{});LSS(PK,PROF);_VG=new WeakMap();SEME=null;invalida()}
const OI={
  tazza:SV('<path d="M4 9h13v4.5A5.5 5.5 0 0 1 11.5 19h-2A5.5 5.5 0 0 1 4 13.5z"/><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8.5 3v3M12.5 3v3"/>'),
  alba:SV('<path d="M3 19h18M7 19a5 5 0 0 1 10 0M12 5v4M5.6 10.6l1.5 1.5M18.4 10.6l-1.5 1.5"/>'),
  tramonto:SV('<path d="M3 19h18M7 19a5 5 0 0 1 10 0M12 4v5M9.5 6.5L12 9l2.5-2.5"/>'),
  posate:SV('<path d="M7 3v7a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V3M9 12v9"/><path d="M17 21V3c-2 1.2-3 4-3 7.5h3"/>'),
  stella:SV('<path d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.2 5.8L12 16.4l-5.2 2.9 1.2-5.8-4.3-4 5.8-.7z"/>'),
  indietro:SV('<path d="M15 4l-8 8 8 8"/>'),
};
const DOM=[
  {k:"stay",t:"Dove alloggi?",s:"Così il giro parte e finisce lì.",stay:true,o:[]},
  {k:"cat",t:"Cosa ti piace?",s:"Scegli quanto vuoi",multi:true,o:[["cibo","Mangiare","cibo"],["mercati","Mercati","mercati"],["cultura","Templi e storia","cultura"],["natura","Parchi e panorami","natura"],["notte","Bar e notte","notte"],["giri",CAT.giri[0],"giri"]]},
  {k:"ritmo",t:"Che ritmo?",o:[["tranquillo","Tranquillo","tazza","poche tappe, con calma"],["giusto","Giusto","piedi","un giro pieno ma umano"],["intenso","Intenso","fulmine","più tappe, visite più brevi"]]},
  {k:"mezzi",t:"Come ti muovi?",o:[["piedi","A piedi","piedi","cammino anche 25 minuti"],["misto","A piedi e coi mezzi","mtr",(D.onboarding&&D.onboarding.mixedMobilityHint)||"oltre i 20 minuti coi mezzi"],["poco","Poco a piedi","taxi","appena posso prendo un mezzo"]]},
  {k:"fasce",t:"Quando esci?",s:"Anche più di una",multi:true,o:[["mattina","Mattina","alba"],["pomeriggio","Pomeriggio","sole"],["sera","Sera","tramonto"],["notte","Notte","luna"]]},
  {k:"cibo",t:"Per mangiare?",o:[["street","Street food","cibo","bancarelle e posti semplici"],["mezzo","Via di mezzo","posate","dim sum e ristoranti locali"],["lusso","Me lo concedo","stella",(D.onboarding&&D.onboarding.treatHint)||"un posto speciale"]]},
  {k:"visti",t:"Già visto qualcosa?",s:"Lo tolgo dal giro",multi:true,foto:true,o:((D.onboarding&&D.onboarding.seen)||[]).map(id=>[id])},
];
const MODELLI=D.themedRoutes||[];
// un piano: il giro calcolato con i soli posti del modello, oggi se c'è ancora tempo, altrimenti domani
function calcPiano(m){const ora=Math.ceil(adesso()/5)*5;const dom=m.fine-Math.max(ora,m.ini)<150;const g=dom?piuUno(dataLogica()):dataLogica();
  const ini=dom?m.ini:Math.max(m.ini,ora),fine=m.fine;let r=null;oreGiorno(g);
  try{const S=dom?{id:"hotel",lat:STAY.lat,lng:STAY.lng,nome:"Hotel",q:STAY.q,hotel:true}:partenza();
    const cand=m.ids.map(id=>P.find(p=>p.id===id)).filter(p=>p&&p.h&&!visti[p.id]&&hx(p).some(([o,c])=>o<fine&&c>ini+20));
    const C=costruisci(S,cand,ini,fine,true,null);const ok=C.sm.out.filter(x=>!x.ko);
    r={m,dom,ini,fine,ord:ok.map(x=>x.p),da:ok.length?ok[0].ini:ini,a:C.sm.rit?C.sm.rit.arr:C.sm.fineT,v:ok.reduce((s,x)=>s+valore(x.p),0)}}
  finally{oreGiorno(dataLogica())}return r}
function pianiPerTe(){const p=prof();const L=[];for(const m of MODELLI){if(m.poco===false&&p.mezzi==="poco")continue;const r=calcPiano(m);if(r&&r.ord.length>=3)L.push(r)}
  // pesa il profilo: categorie scelte e fasce
  const fa=p.fasce||[],cs=p.cat||[];L.forEach(r=>{const n=r.ord.length;r.s=r.v/n*3+Math.min(n,8)*.3+(cs.length?r.m.cat.filter(c=>cs.includes(c)).length*1.5:0)+(fa.length&&fa.some(f=>FASCE[f][0]<r.a&&FASCE[f][1]>r.da)?1.5:0)});
  L.sort((a,b)=>b.s-a.s);const out=[];for(const r of L){const ids=new Set(r.ord.map(x=>x.id));if(out.some(o=>o.ord.filter(x=>ids.has(x.id)).length>Math.min(o.ord.length,r.ord.length)*.5))continue;out.push(r);if(out.length===4)break}
  return out}
function pianoCard(r,i){const fo=r.ord.filter(p=>p.foto||p.img).slice(0,3).map(p=>`<img src="${fotoUrl(p)}" alt="" loading="lazy" referrerpolicy="no-referrer">`).join("");
  const pc=(prof().cat||[]).filter(c=>r.m.cat.includes(c)).map(c=>CAT[c][0].toLowerCase());
  return`<button class="pcard" data-piano="${r.m.id}" style="--i:${i}"><div class="pct"><span class="pci">${IC[r.m.ic]||IC.altro}</span><b>${esc(r.m.t)}</b></div>
    <div class="pcs">${r.ord.length} tappe · ${r.dom?"domani ":""}${m2hm(r.da)}-${m2hm(r.a)}</div><div class="pcf">${fo}</div>${pc.length?`<div class="pcw">Per te: ${esc(pc.join(", "))}</div>`:""}</button>`}
function applicaPiano(id){const m=MODELLI.find(x=>x.id===id);const r=m&&calcPiano(m);if(!r||!r.ord.length){toast("Questo piano ora non ci sta");return}
  const prima=istantanea();
  IT.sez=[];IT.inc={};IT.off={};r.ord.forEach(p=>IT.inc[p.id]=true);IT.manuale=r.ord.map(p=>p.id);IT.manEsclusi=[];IT.mosso=null;delete IT.manG;
  if(r.dom){IT.ini=r.ini;IT.fine=r.fine;IT.giorno=piuUno(dataLogica())}else{IT.ini=r.ini>adesso()+15?r.ini:null;IT.fine=r.fine;IT.giorno=IT.ini==null?null:dataLogica()}
  itiSalva();SEME=null;invalida();chiudiOnb(true);setTab("iti");if(shStato==="basso")vai("meta");body.scrollTop=0;itiRender(true);
  toast("Piano: "+m.t,()=>{ripristina(prima);itiSalva();invalida();aggiornaViste()})}
function lasciaFare(){const prima=istantanea();IT.sez=["stasera","citta","alt"];IT.inc={};IT.off={};IT.manuale=null;IT.manEsclusi=null;IT.ini=null;IT.fine=null;IT.giorno=null;
  itiSalva();SEME=null;invalida();chiudiOnb(true);setTab("iti");if(shStato==="basso")vai("meta");body.scrollTop=0;itiRender(true);toast("Giro automatico con i tuoi gusti",()=>{ripristina(prima);itiSalva();invalida();aggiornaViste()})}

// ===== onboarding: una domanda per schermata, chips con icone, dissolvenze =====
let ONB=null;
function apriOnb(passo,solo,citta){ONB={p:Math.max(0,Math.min(passo||0,DOM.length+1)),solo:!!solo,citta:!!citta};let o=$("#onb");
  if(!o){o=document.createElement("div");o.id="onb";o.setAttribute("role","dialog");o.setAttribute("aria-modal","true");document.body.appendChild(o);
    o.addEventListener("click",onbClick)}
  o.hidden=false;o.classList.remove("via");onbRender(0)}
function chiudiOnb(fatto){const o=$("#onb");if(!o||o.hidden)return;if(window.__gpsDopo){window.__gpsDopo=false;setTimeout(()=>gpsOn(false),400)}if(fatto!==false)profSalva({fatto:true});o.classList.add("via");setTimeout(()=>{o.hidden=true;o.innerHTML=""},220);ONB=null;if(tab==="prof")profRender()}
function chipsHtml(d,sel,cls){return d.o.map((x,i)=>{const on=d.multi?(sel||[]).includes(x[0]):sel===x[0];
  if(d.foto){const p=P.find(q=>q.id===x[0]);if(!p)return"";return`<button class="ocf${on?" on":""}" data-v="${x[0]}" style="--i:${i}" aria-pressed="${on}">${p.foto||p.img?`<img src="${fotoUrl(p)}" alt="" referrerpolicy="no-referrer">`:`<span class="noimg">${IC[catOf(p)]}</span>`}<span>${esc(p.nome.split(/[,(]/)[0])}</span><i>${IC.spunta}</i></button>`}
  return`<button class="oc${x[3]?" lunga":""}${on?" on":""}" data-v="${x[0]}" style="--i:${i}" aria-pressed="${on}"><span class="oci">${OI[x[2]]||IC[x[2]]||""}</span><span class="oct"><b>${esc(x[1])}</b>${x[3]?`<small>${esc(x[3])}</small>`:""}</span><i class="ok">${IC.spunta}</i></button>`}).join("")}
function selDi(d){const p=prof();if(d.k==="visti")return Object.keys(visti).filter(id=>visti[id]);return p[d.k]}
function onbRender(dir){const o=$("#onb");if(!o||!ONB)return;if(!P.length&&ONB.p>0){setTimeout(()=>onbRender(0),150);return}const n=ONB.p,tot=DOM.length;let h="";
  const prog=n>=1&&n<=tot&&!ONB.citta?`<div class="oprog">${DOM.map((_,i)=>`<i class="${i<n?"on":""}"></i>`).join("")}</div>`:"";
  const top=`<div class="otop">${n>=1?`<button class="oback" data-o="indietro" aria-label="Indietro">${OI.indietro}</button>`:"<span></span>"}${prog}${n<=tot?`<button class="oskip" data-o="salta">Salta</button>`:`<button class="oskip" data-o="chiudi">Chiudi</button>`}</div>`;
  if(n===0&&ONB.citta)h=`<div class="ocorpo ozero"><div class="obig">Benvenuto a<br>${esc(D.name)}</div><div class="osub">Dimmi dove dormi, o se sei qui in giornata.<br>Poi ti preparo i piani.</div></div><div class="opie"><button class="obtn" data-o="avanti">Inizia</button></div>`;
  else if(n===0)h=`<div class="ocorpo ozero"><div class="obig">${esc(D.name)},<br>a modo tuo</div><div class="osub">${["","Una domanda","Due domande","Tre domande","Quattro domande","Cinque domande","Sei domande","Sette domande","Otto domande"][DOM.length]||DOM.length+" domande"}, mezzo minuto.<br>Poi il giro è pronto.</div></div><div class="opie"><button class="obtn" data-o="avanti">Inizia</button></div>`;
  else if(n<=tot&&DOM[n-1].stay){const d=DOM[n-1];
    h=`<div class="ocorpo"><div class="otit">${esc(d.t)}</div><div class="osub">${esc(d.s)}</div>${stayWidget()}</div><div class="opie"><button class="obtn" data-o="avanti">${STAY.provvisorio?"Lo dico dopo":"Avanti"}</button></div>`}
  else if(n<=tot){const d=DOM[n-1],sel=selDi(d);
    h=`<div class="ocorpo"><div class="otit">${esc(d.t)}</div>${d.s?`<div class="osub">${esc(d.s)}</div>`:""}<div class="${d.foto?"ogf":d.o[0][3]?"ol1":"ogr"}" data-k="${d.k}">${chipsHtml(d,sel)}</div></div>`
      +(d.multi?`<div class="opie"><button class="obtn" data-o="avanti">Avanti</button></div>`:"")}
  else{const L=pianiPerTe();const p=prof();const ch=(p.cat||[]).map(c=>`<span class="oico">${IC[c]}</span>`).join("");
    const fr=[(p.cat||[]).map(c=>CAT[c][0].toLowerCase()).join(", "),(p.fasce||[]).map(f=>FASCE[f][2].toLowerCase()).join(", "),"ritmo "+{tranquillo:"tranquillo",giusto:"giusto",intenso:"intenso"}[p.ritmo]].filter(Boolean).join(" · ");
    h=`<div class="ocorpo"><div class="oprof">${ch}</div><div class="otit">Piani per te</div><div class="osub">${esc(fr)}</div><div class="opiani">${L.map(pianoCard).join("")||`<div class="osub">Oggi non trovo piani adatti: lascia fare a me.</div>`}</div></div>
      <div class="opie"><button class="obtn chiaro" data-o="auto">Lascia fare a me</button></div>`}
  const vec=o.querySelector(".oscr");
  const mostra=()=>{o.innerHTML=`<div class="oscr${dir<0?" su":""}">${top}${h}</div>`};
  if(vec&&dir&&!matchMedia("(prefers-reduced-motion: reduce)").matches){vec.classList.add("esce");setTimeout(mostra,150)}else mostra()}
function onbVai(n,dir){if(!ONB)return;ONB.p=n;if(n<=DOM.length)profSalva({passo:n});onbRender(dir)}
function onbClick(e){const t=e.target;if(!ONB)return;if(stayClick(e))return;
  // asked only for the hotel: any button closes, the tastes stay as they are
  if(ONB.solo&&t.closest("[data-o]")){chiudiOnb(true);return}
  const b=t.closest("[data-o]");if(b){const a=b.dataset.o;
    if(a==="avanti")onbVai(ONB.citta?(ONB.p===0?DOM.findIndex(d=>d.stay)+1:DOM.length+1):ONB.p+1,1);else if(a==="indietro")onbVai(ONB.p-1,-1);else if(a==="salta")onbVai(DOM.length+1,1);else if(a==="auto")lasciaFare();else if(a==="chiudi")chiudiOnb(true);return}
  const pc=t.closest("[data-piano]");if(pc){applicaPiano(pc.dataset.piano);return}
  const c=t.closest("[data-v]");if(!c)return;const d=DOM[ONB.p-1];if(!d)return;const v=c.dataset.v;
  if(d.k==="visti"){if(visti[v])delete visti[v];else visti[v]=true;LSS(VK,visti);invalida();c.classList.toggle("on",!!visti[v]);c.setAttribute("aria-pressed",!!visti[v]);
    return}
  if(d.multi){const L=(prof()[d.k]||[]).slice();const i=L.indexOf(v);if(i<0)L.push(v);else L.splice(i,1);profSalva({[d.k]:L});c.classList.toggle("on",i<0);c.setAttribute("aria-pressed",i<0);
    return}
  profSalva({[d.k]:v});$$("#onb [data-v]").forEach(x=>{x.classList.toggle("on",x===c);x.setAttribute("aria-pressed",x===c)});setTimeout(()=>{if(ONB&&ONB.p===DOM.indexOf(d)+1)onbVai(ONB.p+1,1)},300)}

// ===== vista Profilo: gli stessi gusti, modificabili sul posto, e i piani =====
// Where the traveler sleeps: searched by name in the destination, or pasted (link, coordinates). Saved only on the phone.
function stayAttuale(){return STAY.provvisorio?`Non ancora impostato: intanto parto dal centro di ${esc(D.name)}.`:`<b>${esc(STAY.nome)}</b>${STAY.indirizzo?" · "+esc(STAY.indirizzo):""}.`}
function stayWidget(){return`<div class="stayw"><div class="inota stayora">${stayAttuale()} Resta solo su questo telefono.</div>
  <input class="stayq" placeholder="Cerca il tuo hotel per nome" autocomplete="off" enterkeyhint="search">
  <div class="stayris" aria-live="polite"></div>
  ${window.ATLANTIS_GATEWAY?`<button class="big grigio staygw" data-stay="giornata">Sono qui in giornata: parto e torno da ${esc(window.ATLANTIS_GATEWAY.name)}</button>`:""}
  <details class="stayalt"><summary>Non lo trovi?</summary><div class="stayf"><input class="staypos" placeholder="Incolla coordinate, link lungo di Google Maps o link dell'hotel" inputmode="url" autocomplete="off">
  <button class="big grigio" data-stay="incolla">Usa questo</button></div></details><div class="inota staymsg"></div></div>`}
function stayHtml(){return`<h3 class="dsx">Il tuo hotel</h3>`+stayWidget()}
let stayCerca=null;
function stayInput(e){const q=e.target.closest(".stayq");if(!q)return;const w=q.closest(".stayw");clearTimeout(stayCerca);
  const testo=q.value.trim();if(testo.length<3){w.querySelector(".stayris").innerHTML="";return}
  stayCerca=setTimeout(async()=>{let ris=[];try{ris=await photon(testo,{lat:D.center.lat,lng:D.center.lng})}catch(err){}
    if(q.value.trim()!==testo)return;w._ris=ris.slice(0,5);
    w.querySelector(".stayris").innerHTML=w._ris.length?w._ris.map((x,i)=>`<button class="stayr" data-stayi="${i}"><b>${esc(x.nome)}</b><small>${esc(x.dove||x.gm||"")}</small></button>`).join(""):`<div class="inota">Non trovo niente con questo nome. Prova con meno parole, o incolla il link qui sotto.</div>`},400)}
function stayClick(e){const w=e.target.closest(".stayw");if(!w)return false;
  const r=e.target.closest("[data-stayi]");if(r){const x=w._ris&&w._ris[+r.dataset.stayi];if(!x)return true;LSS(STAY_KEY,{lat:x.lat,lng:x.lng,nome:x.nome,indirizzo:x.dove||""});dopoStay();return true}
  if(e.target.closest('[data-stay="giornata"]')){const g=window.ATLANTIS_GATEWAY;LSS(STAY_KEY,{lat:g.lat,lng:g.lng,nome:g.name,indirizzo:g.mapsQuery||"",giornata:true});dopoStay();return true}
  if(e.target.closest('[data-stay="incolla"]')){const pos=w.querySelector(".staypos").value.trim();const msg=w.querySelector(".staymsg");
    const link=leggiStayLink(pos);if(link){LSS(STAY_KEY,link);dopoStay();return true}
    const c=leggiCoord(pos);if(c.err){msg.textContent=c.err;return true}LSS(STAY_KEY,{lat:c.lat,lng:c.lng,nome:"Hotel",indirizzo:""});dopoStay();return true}
  return false}
document.addEventListener("input",stayInput);
function dopoStay(){STAY=leggiStay();invalida();disegnaPin();aggiornaViste();profRender();toast("Hotel salvato");
  if(ONB&&DOM[ONB.p-1]&&DOM[ONB.p-1].k==="stay"){onbRender(0);setTimeout(()=>{if(!ONB||!DOM[ONB.p-1]||DOM[ONB.p-1].k!=="stay")return;if(ONB.solo)chiudiOnb(true);else onbVai(ONB.citta?DOM.length+1:ONB.p+1,1)},600)}}
addEventListener("hashchange",()=>{if(stayDaLink())dopoStay()});
function profRender(){const s=$("#tProf");if(!s)return;const p=prof();
  let h=`<div class="pf"><div id="cityPick"></div>`+stayHtml();
  for(const d of DOM){if(d.foto||d.stay)continue;h+=`<h3 class="dsx">${esc(d.t)}</h3><div class="${d.o[0][3]?"ol1":"ogr"} piccole" data-k="${d.k}">${chipsHtml(d,p[d.k])}</div>`}
  const nv=Object.keys(visti).filter(k=>visti[k]).length;
  h+=`<h3 class="dsx">Piani per te</h3><div class="opiani">${pianiPerTe().map(pianoCard).join("")||'<div class="inota">Oggi non trovo piani adatti.</div>'}</div>
    <div class="pfb"><button class="big grigio" data-pf="auto">Lascia fare a me</button><button class="big grigio" data-pf="rifai">Rifai le domande</button></div>
    ${nv?`<div class="inota">${nv} posti segnati come visti: non entrano nel giro.</div>`:""}</div>`;
  s.innerHTML=h;dispatchEvent(new Event("atlantis:profile"))}
(function(){const s=$("#tProf");s.addEventListener("click",e=>{const t=e.target;
  if(stayClick(e))return;
  const pf=t.closest("[data-pf]");if(pf){if(pf.dataset.pf==="auto")lasciaFare();else apriOnb(1);return}
  const pc=t.closest("[data-piano]");if(pc){applicaPiano(pc.dataset.piano);return}
  const c=t.closest("[data-v]");if(!c)return;const k=c.closest("[data-k]").dataset.k;const d=DOM.find(x=>x.k===k);const v=c.dataset.v;
  if(d.multi){const L=(prof()[k]||[]).slice();const i=L.indexOf(v);if(i<0)L.push(v);else L.splice(i,1);profSalva({[k]:L})}else profSalva({[k]:v});
  profRender();aggiornaTabN()})})();

// ===== tempo: la giornata va dalle 5:00 alle 5:00, così dopo mezzanotte valgono gli orari della sera =====
function oraLocale(){return new Intl.DateTimeFormat("it-IT",{timeZone:D.timeZone,hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(new Date()).reduce((a,p)=>(a[p.type]=p.value,a),{})}
function adesso(){if(window.__ORA!=null)return window.__ORA;const t=oraLocale();let m=(+t.hour%24)*60+(+t.minute);if(m<300)m+=1440;return m}
// data della giornata logica (data della destinazione di "adesso meno 5 ore"), come "AAAA-MM-GG"
function dataLogica(){if(window.__DATA)return window.__DATA;const d=new Date(Date.now()-5*3600e3);return new Intl.DateTimeFormat("en-CA",{timeZone:D.timeZone,year:"numeric",month:"2-digit",day:"2-digit"}).format(d)}
function hm2m(s){const[a,b]=s.split(":").map(Number);return a*60+b}
function m2hm(m){m=Math.round(m);const h=Math.floor(m/60)%24;return h+":"+String(((m%60)+60)%60).padStart(2,"0")}
function fmtMin(m){m=Math.round(m);if(m<60)return m+" min";const h=Math.floor(m/60),r=m%60;return h+(h===1?" ora":" ore")+(r?" e "+r:"")}
const _hx={};
let OG=null;// giorno (AAAA-MM-GG) degli orari messi in p.h
function wdDi(d){return new Date(d+"T12:00:00Z").getUTCDay()}
function oreGiorno(d){if(OG===d||!P.length)return;OG=d;const wd=wdDi(d);for(const p of P){if(!p.hw)continue;if(p.h0===undefined)p.h0=p.h;const v=p.hw[wd];p.h=Array.isArray(v)?v:p.h0}for(const k in _hx)delete _hx[k]}
function hx(p){if(_hx[p.id])return _hx[p.id];const sh=h=>(h||[]).map(([o,c])=>[hm2m(o),hm2m(c)]);let a=sh(p.h);const b=p.hw&&OG&&Array.isArray(p.hw[(wdDi(OG)+1)%7])?sh(p.hw[(wdDi(OG)+1)%7]):a;a=a.concat(b.map(([o,c])=>[o+1440,c+1440])).sort((x,y)=>x[0]-y[0]);
  const r=[];for(const x of a){const u=r[r.length-1];if(u&&x[0]<=u[1])u[1]=Math.max(u[1],x[1]);else r.push(x.slice())}return _hx[p.id]=r}

// ===== distanze e tempi stimati =====
function km(a,b){const R=6371,r=x=>x*Math.PI/180;const dl=r(b.lat-a.lat),dg=r(b.lng-a.lng);const h=Math.sin(dl/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dg/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
function aPiedi(a,b){const d=km(a,b);let min=Math.max(1,Math.round(d*1.3/4.5*60));if(!traghetto(a)&&!traghetto(b)&&sponda(a)!==sponda(b))min+=999;return{min,d}}
function coiMezzi(a,b){const d=km(a,b);let t=12+d*1.3*2.4;t+=Math.max(traghetto(a),traghetto(b));return Math.round(t/5)*5}
// The side of the divide a point is on (a harbour or a river that cannot be walked across); one side when there is none.
function sponda(p){const dv=D.divide;if(!dv)return"x";let lat=dv.steps[0][1];for(const[lng,l]of dv.steps)if(p.lng>=lng)lat=l;return p.lat<lat?dv.southSide:dv.northSide}
// Minutes of ferry to reach a place on an outlying island (0 for the others), from ferryMinutes in the catalog.
function traghetto(p){if(!p)return 0;if(p.ferryMinutes)return p.ferryMinutes;const id=String(p.id||"").replace(/-[ct]$/,"");if(id===p.id)return 0;const b=P.find(x=>x.id===id);return b&&b.ferryMinutes||0}
function estremi(p,prev){if(!p.altro)return{ent:p,usc:p};const lt=sponda(prev)===sponda(p.altro)?"k":"i";if(p._E&&p._E[lt])return p._E[lt];const C={id:p.id+"-c",lat:p.lat,lng:p.lng,q:p.gm,nome:p.molo||p.nome},T={id:p.id+"-t",lat:p.altro.lat,lng:p.altro.lng,q:p.altro.q,nome:p.altro.nome};
  p._E=p._E||{};p._E.i={ent:C,usc:T};p._E.k={ent:T,usc:C};return p._E[lt]}
let _VG=new WeakMap();
function viaggio(a,b){let m=_VG.get(a);if(!m){m=new Map();_VG.set(a,m)}let r=m.get(b);if(!r){r=viaggio0(a,b);m.set(b,r)}return r}
function viaggio0(a,b){const w=aPiedi(a,b);const porto=!traghetto(a)&&!traghetto(b)&&sponda(a)!==sponda(b);if(w.min<=sogliaPiedi()&&!porto)return{min:Math.max(2,w.min),modo:"a piedi",w:true,d:w.d};
  return{min:coiMezzi(a,b),modo:(traghetto(a)||traghetto(b))?"in traghetto":"coi mezzi",w:false,d:w.d}}
// mezzo da mostrare sul segmento (stima): una linea di superficie della destinazione, campo "mezzo" dei dati, altrimenti il mezzo principale
function corridoio(a,b,d){return((D.transit&&D.transit.corridors)||[]).find(c=>d<c.maxKm&&[a,b].every(p=>sponda(p)===c.side&&p.lat>=c.south&&p.lat<=c.north&&p.lng>=c.west&&p.lng<=c.east))}
function mezzo(a,b,v,t){if(v.w)return{t:"a piedi",ic:"piedi"};const dest=b.p||b;if(t==null)t=adesso();
  const chiuso=D.transit&&D.transit.closed;if(chiuso&&t>=chiuso.from&&t<chiuso.to&&!traghetto(dest))return chiuso.mode;
  if(traghetto(a)||traghetto(dest))return{t:"traghetto",ic:"nave"};
  if(dest.mezzo&&dest.id!==a.id)return{t:dest.mezzo,ic:/bus/.test(dest.mezzo)?"bus":/taxi/.test(dest.mezzo)?"taxi":/traghetto/.test(dest.mezzo)?"nave":"mtr"};
  const c=corridoio(a,b,v.d);if(c)return c.mode;
  return(D.transit&&D.transit.defaultMode)||{t:"mezzi pubblici",ic:"bus"}}
function origine(){return io||STAY}
function dallHotel(){return STAY.provvisorio?"dal centro":STAY.giornata?daL(STAY.nome):"dall'hotel"}
function daTxt(){return io?"da te":dallHotel()}
function kmTxt(d){return d<1?Math.round(d*1000/10)*10+" m":d.toFixed(1).replace(".",",")+" km"}
function q(p){const s=p.q||p.gm;return s.toLowerCase().includes(D.name.toLowerCase())||/^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(s)?s:s+", "+D.name}

// ===== in che zona sono =====
const ZONE=D.zones||[];
const AREE=D.areas||{};
function zona(){if(!io)return{n:D.name,s:gpsNegato?"posizione bloccata":"posizione non attiva"};
  let b=null,bd=1e9;for(const z of ZONE){const d=km(io,{lat:z[1],lng:z[2]});if(d<bd){bd=d;b=z}}
  if(!b)return{n:D.name,s:""};
  const area=bd<6?(AREE[b[3]]||D.name):D.name;
  if(io.acc>500)return{n:bd<2.5?b[0]:area,s:area+" · posizione imprecisa ("+kmTxt(io.acc/1000)+")"};
  if(bd>2.5)return{n:area,s:bd<6?D.name:"fuori dalle zone della mappa"};
  return{n:b[0],s:area}}
function titoloDett(){if(dettId==="hotel")return{n:STAY.nome,s:STAY.provvisorio?"Imposta il tuo hotel in Profilo":"Il tuo hotel"+(STAY.indirizzo?" · "+STAY.indirizzo:"")};const p=P.find(x=>x.id===dettId);if(!p)return null;
  return{n:p.nome,s:CAT[catOf(p)][0]+(p.dur?" · visita "+fmtMin(p.dur):"")}}
function renderZona(){const hh0=$("#shHead").offsetHeight;const d=tab==="dett"&&dettId?titoloDett():null;const z=d||zona();$("#zNome").textContent=z.n;$("#zSub").textContent=z.s;$("#zona").classList.toggle("dt",!!d);if($("#shHead").offsetHeight!==hh0&&shStato==="basso"&&!tr)posiziona(altezze().basso,false);
  const pt=puoTornare();$("#hBack").hidden=!pt;if(pt)$("#hBack").setAttribute("aria-label",tab==="dett"?(dettDa==="iti"?"Torna all'itinerario":"Torna ai luoghi"):"Chiudi la ricerca");renderWxBtn();if(!$("#wxPan").hidden)wxAggiorna()}

// ===== meteo: Open-Meteo sui punti fissi della destinazione, avvisi ufficiali dal suo servizio meteo =====
// Soglie (scelte per segnalare solo ciò che cambia la giornata di chi cammina):
//  caldo: temperatura >= 31 (forte >= 33). i servizi meteo consigliano precauzioni con indici di calore intorno a 30;
//         la temperatura percepita di Open-Meteo gonfia molto con l'umidità tropicale, quindi non la uso come soglia.
//  afa: temperatura >= 28 con punto di rugiada >= 24 (oltre 24 le scale di comfort la danno "molto opprimente").
//  pioggia: >= 1 mm/h con probabilità >= 50%, o codici WMO 61-67 / 80-82. Pioviggine (51-55) solo come nota.
//  temporale: codici WMO 95-99, sempre (anche al coperto, per arrivarci).
//  vento: raffiche >= 50 km/h sui posti esposti (traghetti, crinali, lungomari), >= 65 altrove.
//  sole: indice UV >= 8 tra le 10 e le 16. freddo: percepiti <= 12 (soglia tipica degli avvisi di freddo).
const SOGLIE={caldo:31,caldoForte:33,afaT:28,afaDP:24,pioggiaMM:1,pioggiaPP:50,raffEsp:50,raffAltri:65,uv:8,freddo:12};
const WXP=D.weather.points;
const WXV="temperature_2m,relative_humidity_2m,apparent_temperature,dew_point_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,uv_index";
const WXD="weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_gusts_10m_max,uv_index_max,sunrise,sunset";
function wxPunto(p){if(D.weather.pointOf)return D.weather.pointOf(p);let best=null,bd=1e9;for(const[k,[lat,lng]]of Object.entries(WXP)){const d=km(p,{lat,lng});if(d<bd){bd=d;best=k}}return best}
let WX=null,WXerr=false,AVVISI=[];
async function caricaMeteo(forza){
  const c=LSG("atlantis13-wx:"+D.id,null);if(!forza&&c&&Date.now()-c.ts<3600e3){WX=c;return}
  const ks=Object.keys(WXP);const u="https://api.open-meteo.com/v1/forecast?latitude="+ks.map(k=>WXP[k][0]).join(",")+"&longitude="+ks.map(k=>WXP[k][1]).join(",")+"&hourly="+WXV+"&daily="+WXD+"&timezone="+encodeURIComponent(D.timeZone)+"&past_days=1&forecast_days=5";
  try{const ac=new AbortController();const to=setTimeout(()=>ac.abort(),8000);const r=await fetch(u,{signal:ac.signal});clearTimeout(to);if(!r.ok)throw 0;let j=await r.json();if(!Array.isArray(j))j=[j];
    const pts={};ks.forEach((k,i)=>{const h=j[i].hourly;const idx={};h.time.forEach((t,n)=>idx[t]=n);pts[k]={h,idx,d:j[i].daily||null}});
    WX={ts:Date.now(),pts};WXerr=false;LSS("atlantis13-wx:"+D.id,WX)}catch(e){if(c){WX=c}else{WX=null;WXerr=true}}}
// Official warnings come through the destination's adapter, already translated to {code, name, severe, outdoorRisk, thunder}.
async function caricaAvvisi(){const W=D.weather.warnings;if(!W)return;try{AVVISI=await W.load()}catch(e){}renderAvvisi()}
function avvisiAttivi(){return AVVISI}
function renderAvvisi(){if(typeof renderWxBtn==="function"){renderWxBtn();if(!$("#wxPan").hidden)renderWxPan()}const b=$("#avvisoUff");const att=avvisiAttivi();
  if(!att.length){b.hidden=true;return}
  const nomi=att.map(a=>a.name);const grave=att.some(a=>a.severe);
  b.textContent="Avviso ufficiale: "+nomi.join(", ")+(grave&&D.weather.warnings.severeHint?". "+D.weather.warnings.severeHint:".");b.hidden=false;
  if(shStato==="basso")posiziona(altezze().basso,false)}
// ora "AAAA-MM-GGTHH:00" della giornata logica per un minuto della giornata (5:00-5:00, +1440 se domani)
function oraWx(m){const[y,mo,d]=dataLogica().split("-").map(Number);const t=new Date(Date.UTC(y,mo-1,d)+Math.floor(m/60)*3600e3);return t.toISOString().slice(0,13)+":00"}
function wxIn(p,m){if(!WX||!WX.pts)return null;const k=wxPunto(p),pt=WX.pts[k];if(!pt)return null;const i=pt.idx[oraWx(m)];if(i==null)return null;const h=pt.h;
  return{T:h.temperature_2m[i],RH:h.relative_humidity_2m[i],AT:h.apparent_temperature[i],DP:h.dew_point_2m[i],PP:h.precipitation_probability[i],PR:h.precipitation[i],WC:h.weather_code[i],WG:h.wind_gusts_10m[i],WS:h.wind_speed_10m[i],UV:h.uv_index[i],ora:Math.floor(m/60)%24}}
// problemi di un'ora per un posto: [{tipo,lvl,ic,nome}]
function problemi(p,w){if(!w)return[];const r=[],dentro=p.ar==="dentro";
  if(w.WC>=95)r.push({tipo:"temporale",lvl:3,ic:"fulmine",nome:"Temporale"});
  if(dentro)return r;
  if((w.PR>=SOGLIE.pioggiaMM&&w.PP>=SOGLIE.pioggiaPP)||(w.WC>=61&&w.WC<=67)||(w.WC>=80&&w.WC<=82))r.push({tipo:"pioggia",lvl:2,ic:"pioggia",nome:"Pioggia"});
  if(w.T>=SOGLIE.caldoForte)r.push({tipo:"caldo",lvl:3,ic:"sole",nome:"Caldo forte"});else if(w.T>=SOGLIE.caldo)r.push({tipo:"caldo",lvl:2,ic:"sole",nome:"Caldo"});
  if(w.T>=SOGLIE.afaT&&w.DP>=SOGLIE.afaDP)r.push({tipo:"afa",lvl:2,ic:"goccia",nome:"Afa"});
  if(w.WG>=(p.esp?SOGLIE.raffEsp:SOGLIE.raffAltri))r.push({tipo:"vento",lvl:2,ic:"vento",nome:"Vento forte"});
  if(w.UV>=SOGLIE.uv&&w.ora>=10&&w.ora<16)r.push({tipo:"sole",lvl:1,ic:"sole",nome:"Sole forte"});
  if(w.AT<=SOGLIE.freddo)r.push({tipo:"freddo",lvl:1,ic:"freddo",nome:"Freddo"});
  return r}
const PRI=["temporale","pioggia","caldo","afa","vento","sole","freddo"];
function peggiore(lst){return lst.slice().sort((a,b)=>b.lvl-a.lvl||PRI.indexOf(a.tipo)-PRI.indexOf(b.tipo))[0]}
function wxTxt(w){let s=Math.round(w.T)+"°, umidità "+Math.round(w.RH)+"%";if(w.AT>=w.T+3||w.AT>=31)s+=", percepiti "+Math.round(w.AT)+"°";if(w.PP>=30)s+=", pioggia "+Math.round(w.PP)+"%"+(w.PR>=.1?" ("+String(Math.round(w.PR*10)/10).replace(".",",")+" mm)":"");if(w.WG>=40)s+=", raffiche "+Math.round(w.WG)+" km/h";return s}
function offDom(){return domani()?1440:0}
// alert su una tappa per tutto l'intervallo di visita
function alertTappa(p,ini,fine,conAlt,offF){if(!WX)return null;const off=offF==null?offDom():offF;let peg=null,wpeg=null,mpeg=null;const by={};
  for(let m=Math.floor(ini/60)*60;m<fine;m+=60){const w=wxIn(p,m+off);if(!w)continue;const pr=problemi(p,w);if(!pr.length)continue;const pg=peggiore(pr);
    pr.forEach(z=>{const o=by[z.tipo];if(!o||z.lvl>o.lvl)by[z.tipo]={...z,m:Math.max(m,ini),w}});
    if(!peg||pg.lvl>peg.lvl||(pg.lvl===peg.lvl&&PRI.indexOf(pg.tipo)<PRI.indexOf(peg.tipo))){peg=pg;wpeg=w;mpeg=m}}
  const lst=PRI.filter(t=>by[t]&&!(t==="pioggia"&&by.temporale)).map(t=>by[t]);
  const uff=avvisiAttivi().filter(a=>a.outdoorRisk);
  if(uff.length&&!domani()&&p.ar!=="dentro"&&ini<adesso()+180){const z={tipo:"ufficiale",lvl:3,ic:uff.some(a=>a.thunder)?"fulmine":"pioggia",nome:"Avviso ufficiale",det:uff.map(a=>a.name).join(", ")};
    if(conAlt)z.alt=alternativa(p,{tipo:"temporale"},ini,fine);
    return{tipo:"temporale",lvl:3,ic:z.ic,nome:z.nome,lst:[z].concat(lst.filter(x=>x.tipo!=="temporale"&&x.tipo!=="pioggia"))}}
  if(!peg)return null;
  const r={...peg,m:Math.max(mpeg,ini),w:wpeg,lst};
  if(conAlt){const alt=alternativa(p,peg,ini,fine);const z=lst.find(x=>x.tipo===peg.tipo);if(z&&alt)z.alt=alt}
  return r}
// alternativa solo se esiste: un'ora buona entro l'apertura e il tuo orario, oppure un posto al coperto in coda
function alternativa(p,peg,ini,fine){const off=offDom(),fm=fineM();
  if(peg.tipo!=="temporale"){for(let m=Math.ceil(fine/60)*60;m+Math.min(p.dur,60)<=fm;m+=60){const f=hx(p).find(([a,c])=>a<=m&&m+Math.min(p.dur,60)<=c);if(!f)continue;
    let ok=true;for(let k=m;k<m+p.dur;k+=60)if(problemi(p,wxIn(p,k+off)||{}).some(x=>x.lvl>=2)){ok=false;break}if(ok)return"Meglio dalle "+m2hm(m)+"."}}
  const giaNelGiro=new Set((ultimoPiano?ultimoPiano.out:[]).filter(x=>!x.ko).map(x=>x.p.id));
  const dentro=P.filter(x=>x.ar==="dentro"&&x.id!==p.id&&x.h&&!visti[x.id]&&!giaNelGiro.has(x.id)&&hx(x).some(([a,c])=>a<=ini&&ini+30<=c)&&km(p,x)<4).sort((a,b)=>km(p,a)-km(p,b))[0];
  return dentro?"Oppure al coperto: "+dentro.nome+" ("+kmTxt(km(p,dentro))+")."
    :(peg.tipo==="pioggia"||peg.tipo==="temporale"?"Porta un ombrello o spostala a un'altra ora.":"")}
// avvisi meteo: una riga di icone; il tocco su un'icona apre il dettaglio sotto (WXO = aperti, WXA = dati per chiave)
const WXO={},WXA={};
const METND=`<div class="dmet"><span class="wxr"><span class="wxi l0" style="cursor:default" role="img" aria-label="Meteo non disponibile">${IC.nuvola}<span>n.d.</span></span></span></div>`;
function wxId(key){return"wxd-"+String(key).replace(/[^a-zA-Z0-9_-]/g,"_")}
function wxHtml(a,key){if(!a||!a.lst||!a.lst.length)return"";WXA[key]=a;const ap=a.lst.some(z=>z.tipo===WXO[key])?WXO[key]:null;const id=wxId(key);
  return`<span class="wxb" data-wxk="${esc(key)}"><span class="wxr">${a.lst.map(z=>`<button type="button" class="wxi l${z.lvl}${ap===z.tipo?" on":""}" data-wx="${z.tipo}" aria-expanded="${ap===z.tipo}" aria-controls="${id}" aria-label="${esc(z.nome)}${z.lab?" "+esc(z.lab):""}: dettagli">${IC[z.ic]}${z.lab?`<span>${esc(z.lab)}</span>`:""}</button>`).join("")}</span><span class="wxd" id="${id}"${ap?"":" hidden"}>${ap?wxDet(a,ap):""}</span></span>`}
function wxDet(a,tipo){const z=a.lst.find(x=>x.tipo===tipo);if(!z)return"";
  let s=`<b>${esc(z.nome)}${z.m!=null?" alle "+m2hm(z.m):""}</b>`;
  if(z.det)s+=": "+esc(z.det)+".";else if(z.w)s+=": "+esc(wxTxt(z.w))+".";
  if(z.extra)s+=" "+esc(z.extra);if(z.alt)s+=" "+esc(z.alt);return s}
function wxClick(e){const t=e.target.closest("[data-wx]");if(!t)return;e.stopPropagation();
  const b=t.closest(".wxb");if(!b)return;const k=b.dataset.wxk,a=WXA[k];const tipo=WXO[k]!==t.dataset.wx?t.dataset.wx:null;
  if(tipo)WXO[k]=tipo;else delete WXO[k];
  b.querySelectorAll("[data-wx]").forEach(x=>{const on=x.dataset.wx===tipo;x.classList.toggle("on",on);x.setAttribute("aria-expanded",on)});
  const dd=b.querySelector(".wxd");dd.innerHTML=tipo&&a?wxDet(a,tipo):"";dd.hidden=!tipo}
document.addEventListener("click",wxClick);
function meteoOra(){if(!WX)return WXerr?"meteo non disponibile":"";const pt=io?io:STAY;const T=adesso(),off=0;const w=wxIn(pt,T+off);if(!w)return"meteo non disponibile";
  let s=Math.round(w.T)+"°";if(w.AT>=31)s+=", percepiti "+Math.round(w.AT)+"°";
  const piove=m=>{const x=wxIn({...pt,ar:"fuori"},m);return x&&problemi({...pt,ar:"fuori"},x).some(z=>z.tipo==="pioggia"||z.tipo==="temporale")};
  if(piove(T))s+=", piove adesso";else{for(let m=Math.ceil(T/60)*60;m<=T+180;m+=60)if(piove(m)){s+=", pioggia dalle "+m2hm(m);break}}
  return s}

// ===== meteo adesso (icona nella testa) e previsioni (pannello) =====
const WMO=c=>c==null?"":c===0?"Sereno":c===1?"Poco nuvoloso":c===2?"Parzialmente nuvoloso":c===3?"Coperto":c<=48?"Nebbia":c<=55?"Pioviggine":c<=57?"Pioviggine gelata":c===61?"Pioggia debole":c===63?"Pioggia":c===65?"Pioggia forte":c<=67?"Pioggia gelata":c<=77?"Neve":c===80?"Rovesci deboli":c===81?"Rovesci":c===82?"Rovesci forti":c===95?"Temporale":"Temporale con grandine";
function wxIc(c,notte){if(c==null)return IC.nuvola;if(c>=95)return IC.fulmine;if((c>=51&&c<=67)||(c>=80&&c<=82))return IC.pioggia;if(c>=71&&c<=77)return IC.freddo;if(c<=1)return notte?IC.luna:IC.sole;if(c===2)return notte?IC.nuvola:IC.parz;return IC.nuvola}
function wxPt(){return io&&km(io,STAY)<60?io:STAY}
function wxSerie(){if(!WX||!WX.pts)return null;const pt=WX.pts[wxPunto(wxPt())];return pt||null}
// è notte a quell'ora "AAAA-MM-GGTHH:00"? (alba e tramonto dai dati giornalieri, altrimenti 6-18)
function wxNotte(t,d){const g=t.slice(0,10),h=+t.slice(11,13);if(d&&d.time){const i=d.time.indexOf(g);if(i>=0&&d.sunrise&&d.sunset){const a=+d.sunrise[i].slice(11,13),b=+d.sunset[i].slice(11,13);return h<a||h>=b}}return h<6||h>=18}
function wxAdesso(){const S=wxSerie();if(!S)return null;const i=S.idx[oraWx(adesso())];if(i==null)return null;return{S,i}}
function renderWxBtn(){const b=$("#wxBtn");const a=wxAdesso();if(!a){b.hidden=true;return}const h=a.S.h,i=a.i;
  const uff=avvisiAttivi();b.innerHTML=wxIc(h.weather_code[i],wxNotte(h.time[i],a.S.d))+"<span>"+Math.round(h.temperature_2m[i])+"°</span>"+(uff.length?'<i class="dot"></i>':"");
  b.setAttribute("aria-label","Meteo: "+WMO(h.weather_code[i])+", "+Math.round(h.temperature_2m[i])+" gradi"+(uff.length?", avvisi ufficiali attivi":"")+". Previsioni dettagliate");b.hidden=false}
const GG=["dom","lun","mar","mer","gio","ven","sab"];
function ggNome(g,oggi){if(g===oggi)return"Oggi";const dt=new Date(g+"T12:00:00Z"),o=new Date(oggi+"T12:00:00Z");const n=Math.round((dt-o)/864e5);if(n===1)return"Domani";return GG[dt.getUTCDay()]+" "+dt.getUTCDate()}
const n1=x=>String(Math.round(x*10)/10).replace(".",",");
// colore della temperatura come nell'app Meteo di iOS (blu freddo, verde, giallo, arancio, rosso caldo)
const TCOL=[[10,[90,200,250]],[16,[100,210,170]],[21,[170,210,100]],[26,[245,195,65]],[30,[243,150,60]],[34,[232,85,62]]];
function tCol(t){if(t<=TCOL[0][0])return"rgb("+TCOL[0][1]+")";for(let k=1;k<TCOL.length;k++){const[a,ca]=TCOL[k-1],[b,cb]=TCOL[k];if(t<=b){const f=(t-a)/(b-a);return"rgb("+ca.map((v,j)=>Math.round(v+(cb[j]-v)*f)).join(",")+")"}}return"rgb("+TCOL[TCOL.length-1][1]+")"}
function uvCol(u){return u>=11?"#8e44ad":u>=8?"#e8553e":u>=6?"#f39c3c":u>=3?"#f5c242":"#7cc47f"}
function uvNome(u){return u>=11?"estremo":u>=8?"molto alto":u>=6?"alto":u>=3?"medio":"basso"}
let WXV2=LSG("atlantis-wxvista","g");
// tappe del giro per ora (indice della serie oraria): numero come nella timeline
function wxTappe(S){const out={};try{const pl=piano();if(!pl)return out;const off=offDom();let n=0;pl.out.filter(x=>!x.ko).forEach(x=>{n++;const k=S.idx[oraWx(Math.floor(x.ini/60)*60+off)];if(k!=null)(out[k]=out[k]||[]).push({n,nome:x.p.nome,ini:x.ini})})}catch(e){}return out}
function wxRiga(h,k,d,adessoK,tp){const t=h.time[k];const pp=Math.round(h.precipitation_probability[k]||0),pr=h.precipitation[k]||0,uv=Math.round(h.uv_index[k]||0);
  let s=`<b>${k===adessoK?"Adesso":+t.slice(11,13)+":00"}</b> · ${esc(WMO(h.weather_code[k]))} · <b>${Math.round(h.temperature_2m[k])}°</b>, percepiti ${Math.round(h.apparent_temperature[k])}°<br>Pioggia ${pp}%${pr>=.1?", "+n1(pr)+" mm":""} · umidità ${Math.round(h.relative_humidity_2m[k])}% · vento ${Math.round(h.wind_speed_10m[k])} km/h, raffiche ${Math.round(h.wind_gusts_10m[k])} · UV ${uv} ${uvNome(uv)}`;
  if(tp&&tp[k])s+="<br>"+tp[k].map(z=>`Tappa ${z.n}: ${esc(z.nome)}, alle ${m2hm(z.ini)}`).join("<br>");return s}
// curva morbida (Catmull-Rom) per la temperatura
function curva(pts){if(!pts.length)return"";let d="M"+pts[0][0].toFixed(1)+","+pts[0][1].toFixed(1);for(let k=0;k<pts.length-1;k++){const p0=pts[k-1]||pts[k],p1=pts[k],p2=pts[k+1],p3=pts[k+2]||p2;
  const c1=[p1[0]+(p2[0]-p0[0])/6,p1[1]+(p2[1]-p0[1])/6],c2=[p2[0]-(p3[0]-p1[0])/6,p2[1]-(p3[1]-p1[1])/6];d+=`C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`}return d}
function wxGrafici(S,i){const h=S.h,d=S.d,W=52,ks=[];for(let k=i;k<Math.min(h.time.length,i+25);k++)ks.push(k);const N=ks.length,L=N*W;const oggi=h.time[i].slice(0,10);const tp=wxTappe(S);
  let s=`<div class="wtop"><div class="wl">Prossime 24 ore</div><div class="wleg"><span><i></i>°C</span><span><i class="d"></i>percepiti</span></div></div><div class="wsc" id="wxSc"><div class="wg" style="width:${L+16}px"><div class="sel" id="wxSel" style="left:8px"></div><div class="cols">`;
  let gPrec=oggi;
  ks.forEach((k,j)=>{const t=h.time[k],g=t.slice(0,10);const pp=Math.round(h.precipitation_probability[k]||0);let gg="";if(g!==gPrec){gg=`<span class="gg">${esc(ggNome(g,oggi))}</span>`;gPrec=g}
    s+=`<button type="button" class="col${k===i?" ora":""}" data-wk="${j}" aria-label="${esc((k===i?"Adesso":+t.slice(11,13)+" e 00")+", "+WMO(h.weather_code[k])+", "+Math.round(h.temperature_2m[k])+" gradi, pioggia "+pp+"%")}">${gg}<span class="h">${k===i?"Ora":+t.slice(11,13)}</span>${wxIc(h.weather_code[k],wxNotte(t,d))}<span class="pp">${pp>=20?pp+"%":""}</span><span class="t">${Math.round(h.temperature_2m[k])}°</span></button>`});
  s+=`</div>`;
  // temperatura e percepita
  const T=ks.map(k=>h.temperature_2m[k]),A=ks.map(k=>h.apparent_temperature[k]);const fin=T.concat(A).filter(Number.isFinite);const lo=(fin.length?Math.min(...fin):20)-1,hi=(fin.length?Math.max(...fin):30)+1,H1=74,pad=10;
  const y=v=>pad+(hi-v)/(hi-lo||1)*(H1-2*pad),x=j=>j*W+W/2;
  const pT=T.map((v,j)=>Number.isFinite(v)?[x(j),y(v)]:null).filter(Boolean),pA=A.map((v,j)=>Number.isFinite(v)?[x(j),y(v)]:null).filter(Boolean);
  let g=`<svg class="ch" width="${L}" height="${H1}" viewBox="0 0 ${L} ${H1}" aria-hidden="true">`;
  // tacche delle tappe del giro
  ks.forEach((k,j)=>{if(tp[k])g+=`<line x1="${x(j)}" y1="0" x2="${x(j)}" y2="${H1}" stroke="#1e74ff" stroke-width="1.5" stroke-dasharray="3 3"/>`});
  g+=`<defs><linearGradient id="wxTg" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${y(hi)}" y2="${y(lo)}">${[hi,(hi+lo)/2,lo].map((v,n)=>`<stop offset="${n/2}" stop-color="${tCol(v)}"/>`).join("")}</linearGradient></defs>`;
  g+=`<path d="${curva(pA)}" fill="none" stroke="#999" stroke-width="2" stroke-dasharray="4 4"/><path d="${curva(pT)}" fill="none" stroke="url(#wxTg)" stroke-width="3.5" stroke-linecap="round"/>`;
  if(Number.isFinite(T[0]))g+=`<circle cx="${x(0)}" cy="${y(T[0])}" r="5" fill="#fff" stroke="#111" stroke-width="2.5"/>`;
  // massimo e minimo
  const Tf=T.filter(Number.isFinite);const jM=Tf.length?T.indexOf(Math.max(...Tf)):-1,jm=Tf.length?T.indexOf(Math.min(...Tf)):-1;if(jM>0)g+=`<circle cx="${x(jM)}" cy="${y(T[jM])}" r="3" fill="#111"/>`;if(jm>0&&jm!==jM)g+=`<circle cx="${x(jm)}" cy="${y(T[jm])}" r="3" fill="#111"/>`;
  g+=`</svg>`;s+=g;
  // tappe: numero sotto la curva
  if(Object.keys(tp).length){s+=`<div class="rw" aria-hidden="true">`+ks.map(k=>`<span>${tp[k]?tp[k].slice(0,tp[k].length>2?1:2).map(z=>`<b style="display:inline-flex;width:20px;height:20px;border-radius:50%;background:#1e74ff;color:#fff;font-size:11px;align-items:center;justify-content:center">${z.n}</b>`).join("")+(tp[k].length>2?`<b style="display:inline-flex;height:20px;padding:0 4px;border-radius:10px;background:#1e74ff;color:#fff;font-size:11px;align-items:center">+${tp[k].length-1}</b>`:""):""}</span>`).join("")+`</div>`}
  // pioggia: barre in mm (scala fino a 10 mm/h), opacità per probabilità
  const H2=46,mmMax=Math.max(10,...ks.map(k=>h.precipitation[k]||0));
  s+=`<div class="cap" aria-hidden="true"><span>Pioggia mm/h</span></div><svg class="ch" width="${L}" height="${H2+14}" viewBox="0 0 ${L} ${H2+14}" aria-hidden="true"><line x1="0" y1="${H2}" x2="${L}" y2="${H2}" stroke="#e3e3e3"/>`;
  ks.forEach((k,j)=>{const mm=h.precipitation[k]||0,pp=(h.precipitation_probability[k]||0)/100;if(mm>=.1){const bh=Math.max(3,Math.sqrt(mm/mmMax)*H2);s+=`<rect x="${j*W+14}" y="${H2-bh}" width="${W-28}" height="${bh}" rx="3" fill="#1e74ff" opacity="${(.35+.65*pp).toFixed(2)}"/><text x="${x(j)}" y="${H2+12}" text-anchor="middle" font-size="11" fill="#333">${n1(mm)}</text>`}else s+=`<text x="${x(j)}" y="${H2+12}" text-anchor="middle" font-size="11" fill="#bbb">–</text>`});
  s+=`</svg>`;
  // raffiche
  s+=`<div class="cap" aria-hidden="true"><span>Raffiche km/h</span></div><div class="rw" aria-hidden="true">`+ks.map(k=>{const r=Math.round(h.wind_gusts_10m[k]||0);return`<span>${r>=50?"<b>"+r+"</b>":r}</span>`}).join("")+`</div>`;
  // UV
  s+=`<div class="cap" aria-hidden="true"><span>UV</span></div><div class="rw uv" aria-hidden="true">`+ks.map(k=>{const u=Math.round(h.uv_index[k]||0);return`<span>${u>0?`<i style="background:${uvCol(u)}"></i><small>${u}</small>`:`<small style="color:#bbb">0</small>`}</span>`}).join("")+`</div>`;
  // umidità
  s+=`<div class="cap" aria-hidden="true"><span>Umidità %</span></div><div class="rw" aria-hidden="true">`+ks.map(k=>`<span>${Math.round(h.relative_humidity_2m[k])}</span>`).join("")+`</div>`;
  s+=`</div></div><div class="wdet" id="wxDet" aria-live="polite">${wxRiga(h,i,d,i,tp)}</div>`;
  // prossimi giorni: barra min-max sulla scala di tutti i giorni
  if(d&&d.time){let rows=d.time.map((g,n)=>[g,n]).filter(([g])=>g>=oggi);
    if(rows.length){rows=rows.filter(([,n])=>Number.isFinite(d.temperature_2m_min[n])&&Number.isFinite(d.temperature_2m_max[n]));const mins=rows.map(([,n])=>d.temperature_2m_min[n]),maxs=rows.map(([,n])=>d.temperature_2m_max[n]);const gl=Math.min(...mins),gh=Math.max(...maxs),sp=gh-gl||1;
      s+=`<div class="wl">Prossimi giorni</div><div class="wdays">`;
      rows.forEach(([g,n])=>{const mn=d.temperature_2m_min[n],mx=d.temperature_2m_max[n],pp=Math.round(d.precipitation_probability_max[n]||0);const a=(mn-gl)/sp*100,b=(mx-gl)/sp*100;
        const ora=g===oggi?`<b style="left:${((h.temperature_2m[i]-gl)/sp*100).toFixed(1)}%"></b>`:"";
        const pr=d.precipitation_sum[n]||0,rf=Math.round(d.wind_gusts_10m_max[n]||0),uv=Math.round(d.uv_index_max[n]||0);
        const det=`Pioggia ${pp}%${pr>=.1?", "+n1(pr)+" mm in tutto":""} · raffiche fino a ${rf} km/h · UV max ${uv} ${uvNome(uv)}${d.sunrise&&d.sunset&&d.sunrise[n]&&d.sunset[n]?" · alba "+d.sunrise[n].slice(11,16)+", tramonto "+d.sunset[n].slice(11,16):""}`;
        s+=`<button type="button" class="wday" data-wd="${n}" aria-expanded="false" aria-label="${esc(ggNome(g,oggi)+", "+WMO(d.weather_code[n])+", minima "+Math.round(mn)+", massima "+Math.round(mx)+", pioggia "+pp+"%")}"><span class="n">${esc(ggNome(g,oggi))}</span>${wxIc(d.weather_code[n],false)}<span class="pp">${pp>=20?pp+"%":""}</span><span class="mn">${Math.round(mn)}°</span><span class="bar"><i style="left:${a.toFixed(1)}%;width:${Math.max(3,b-a).toFixed(1)}%;background:linear-gradient(90deg,${tCol(mn)},${tCol(mx)})"></i>${ora}</span><span class="mx">${Math.round(mx)}°</span></button><div class="wdd" id="wdd${n}" hidden>${esc(det)}</div>`});
      s+=`</div>`}}
  return s}
function wxTabella(S,i){const h=S.h,d=S.d;const oggi=h.time[i].slice(0,10);let s="";
  s+=`<div class="wl">Prossime 24 ore</div><table class="wt"><thead><tr><th>Ora</th><th></th><th>°C</th><th>Perc.</th><th>${IC.pioggia}</th><th>mm</th><th>${IC.goccia}</th><th>${IC.vento}</th><th>UV</th></tr></thead><tbody>`;
  let gPrec=oggi;
  for(let k=i;k<Math.min(h.time.length,i+25);k++){const t=h.time[k],g=t.slice(0,10);
    if(g!==gPrec){s+=`<tr class="sep"><td colspan="9">${esc(ggNome(g,oggi))}</td></tr>`;gPrec=g}
    const pp=Math.round(h.precipitation_probability[k]||0),pr=h.precipitation[k]||0,uv=Math.round(h.uv_index[k]||0),rf=Math.round(h.wind_gusts_10m[k]||0);
    s+=`<tr${k===i?' class="ora"':""}><td>${k===i?"Ora":+t.slice(11,13)+":00"}</td><td class="i">${wxIc(h.weather_code[k],wxNotte(t,d))}</td><td><b>${Math.round(h.temperature_2m[k])}°</b></td><td>${Math.round(h.apparent_temperature[k])}°</td><td>${pp>=50?"<b>"+pp+"%</b>":pp+"%"}</td><td>${pr>=.1?(pr>=1?"<b>"+n1(pr)+"</b>":n1(pr)):"–"}</td><td>${Math.round(h.relative_humidity_2m[k])}%</td><td>${rf>=50?"<b>"+rf+"</b>":rf}</td><td>${uv>=8?"<b>"+uv+"</b>":uv}</td></tr>`}
  s+=`</tbody></table>`;
  if(d&&d.time){const rows=d.time.map((g,n)=>[g,n]).filter(([g])=>g>=oggi);
    if(rows.length){s+=`<div class="wl">Prossimi giorni</div><table class="wt"><thead><tr><th>Giorno</th><th></th><th>Min</th><th>Max</th><th>${IC.pioggia}</th><th>mm</th><th>${IC.vento}</th><th>UV</th></tr></thead><tbody>`;
      rows.forEach(([g,n])=>{const pp=Math.round(d.precipitation_probability_max[n]||0),pr=d.precipitation_sum[n]||0,rf=Math.round(d.wind_gusts_10m_max[n]||0),uv=Math.round(d.uv_index_max[n]||0);
        s+=`<tr><td>${esc(ggNome(g,oggi))}</td><td class="i">${wxIc(d.weather_code[n],false)}</td><td>${Math.round(d.temperature_2m_min[n])}°</td><td><b>${Math.round(d.temperature_2m_max[n])}°</b></td><td>${pp>=50?"<b>"+pp+"%</b>":pp+"%"}</td><td>${pr>=.1?(pr>=5?"<b>"+n1(pr)+"</b>":n1(pr)):"–"}</td><td>${rf>=50?"<b>"+rf+"</b>":rf}</td><td>${uv>=8?"<b>"+uv+"</b>":uv}</td></tr>`});
      s+=`</tbody></table>`}}
  return s}
let wxSelJ=0;
function wxAggiorna(){const a=wxAdesso(),C=$("#wxC");const k=a&&WX?a.i+"|"+WX.ts:"x";if(C._key===k){$("#wxS").textContent=io?zona().n:STAY.nome;return}renderWxPan()}
function renderWxPan(){const C=$("#wxC");const a=wxAdesso();const z=io?zona().n:STAY.nome;$("#wxS").textContent=z;
  if(!a){C.innerHTML='<div class="wf" style="font-size:15px;color:#666">Meteo non disponibile adesso.</div>';return}
  const{S,i}=a,h=S.h,d=S.d;const scx=$("#wxSc")?$("#wxSc").scrollLeft:0;const aperti=[...C.querySelectorAll(".wdd:not([hidden])")].map(x=>x.id);if(C._wx&&C._wx.i!==i){wxSelJ=Math.max(0,wxSelJ-(i-C._wx.i))}
  let s=`<div class="wn">${wxIc(h.weather_code[i],wxNotte(h.time[i],d))}<span class="t">${Math.round(h.temperature_2m[i])}°</span><span class="d"><b>${esc(WMO(h.weather_code[i]))}</b>percepiti ${Math.round(h.apparent_temperature[i])}°</span></div>`;
  s+=`<div class="wk"><span>${IC.goccia}umidità ${Math.round(h.relative_humidity_2m[i])}%</span><span>${IC.vento}${Math.round(h.wind_speed_10m[i])} km/h, raffiche ${Math.round(h.wind_gusts_10m[i])}</span><span>${IC.sole}UV ${Math.round(h.uv_index[i])}</span><span>${IC.pioggia}${Math.round(h.precipitation_probability[i]||0)}%${h.precipitation[i]>=.1?" · "+n1(h.precipitation[i])+" mm":""}</span></div>`;
  const uff=avvisiAttivi();if(uff.length)s+=`<div class="wuff">${uff.map(a=>`<div>${IC.avviso}<span>${esc(a.name)}</span></div>`).join("")}</div>`;
  s+=`<div class="wseg" role="group" aria-label="Vista"><button type="button" data-wv="g" aria-pressed="${WXV2==="g"}" class="${WXV2==="g"?"on":""}">Grafici</button><button type="button" data-wv="t" aria-pressed="${WXV2==="t"}" class="${WXV2==="t"?"on":""}">Tabella</button></div>`;
  s+=WXV2==="t"?wxTabella(S,i):wxGrafici(S,i);
  const ag=new Date(WX.ts);s+=`<div class="wf">${esc(D.weather.credit||"Open-Meteo")}, aggiornato alle ${new Intl.DateTimeFormat("it-IT",{timeZone:D.timeZone,hour:"2-digit",minute:"2-digit"}).format(ag)}</div>`;
  C.innerHTML=s;C._wx={S,i};C._key=i+"|"+WX.ts;aperti.forEach(id=>{const x=document.getElementById(id);if(x){x.hidden=false;const b=C.querySelector('[data-wd="'+id.slice(3)+'"]');if(b)b.setAttribute("aria-expanded","true")}});
  if(WXV2==="g"){const sc=$("#wxSc");if(sc){sc.scrollLeft=scx;if(wxSelJ)wxSel(wxSelJ,false)}}}
function wxSel(j,scroll){const C=$("#wxC"),o=C._wx;if(!o)return;const{S,i}=o;const k=i+j;if(k>=S.h.time.length)return;wxSelJ=j;
  const sl=$("#wxSel");if(sl)sl.style.left=(8+j*52)+"px";C.querySelectorAll(".wg .col").forEach((b,n)=>b.setAttribute("aria-pressed",n===j));
  const dt=$("#wxDet");if(dt)dt.innerHTML=wxRiga(S.h,k,S.d,i,wxTappe(S));
  if(scroll){const sc=$("#wxSc");const x=8+j*52;if(x<sc.scrollLeft+8||x+52>sc.scrollLeft+sc.clientWidth-8)sc.scrollTo({left:Math.max(0,x-sc.clientWidth/2+26),behavior:"smooth"})}}
$("#wxC").addEventListener("click",e=>{
  const v=e.target.closest("[data-wv]");if(v){WXV2=v.dataset.wv;LSS("atlantis-wxvista",WXV2);wxSelJ=0;renderWxPan();return}
  const c=e.target.closest("[data-wk]");if(c){wxSel(+c.dataset.wk,true);return}
  // tocco su un grafico: la colonna sotto il dito
  const g=e.target.closest(".wg");if(g){const r=g.getBoundingClientRect();const j=Math.floor((e.clientX-r.left-8)/52);const n=g.querySelectorAll(".col").length;if(j>=0&&j<n)wxSel(j,false);return}
  const w=e.target.closest("[data-wd]");if(w){const dd=$("#wdd"+w.dataset.wd);if(dd){dd.hidden=!dd.hidden;w.setAttribute("aria-expanded",!dd.hidden)}}});
let wxStoria=false;
function apriWx(){wxSelJ=0;const sc0=$("#wxSc");if(sc0)sc0.scrollLeft=0;renderWxPan();$("#wxPan").hidden=false;$("#wxPan").scrollTop=0;try{history.pushState({wx:1},"");wxStoria=true}catch(e){wxStoria=false}$("#wxX").focus({preventScroll:true})}
function chiudiWx(){if($("#wxPan").hidden)return;$("#wxPan").hidden=true;$("#wxBtn").focus({preventScroll:true})}
$("#wxBtn").addEventListener("click",e=>{e.stopPropagation();apriWx()});
$("#wxX").onclick=()=>{if(wxStoria&&history.state&&history.state.wx){history.back()}else chiudiWx()};
window.addEventListener("popstate",()=>{if(!$("#wxPan").hidden){wxStoria=false;chiudiWx()}});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#wxPan").hidden)$("#wxX").click()});

// ===== quanto conviene adesso =====
function giudizio(p){oreGiorno(dataLogica());
  if(!p.h)return{k:"neutro",t:"Tappa del percorso",r:9};
  const T=adesso(),v=viaggio(origine(),p),arr=T+v.min,I=hx(p);
  const need=Math.min(p.dur,Math.max(20,p.dur*.6));
  const f=I.find(([a,c])=>Math.max(arr,a)+need<=c);
  const aperto=I.find(([a,c])=>a<=T&&T<c);
  if(f&&f[0]<=arr){
    if(v.min>=75)return{k:"lontano",t:"Lontano: "+fmtMin(v.min),r:3,v};
    const resta=f[1]-T;
    if(resta<=75)return{k:"chiude",t:"Chiude fra "+fmtMin(resta),r:1,v};
    return{k:"ok",t:"Conviene ora",r:1,v}}
  if(aperto&&(!f||f[0]>=1740))return{k:"tardi",t:"Non fai in tempo: chiude alle "+m2hm(aperto[1]),r:5,v};
  if(f&&f[0]>=1740)return{k:"domani",t:"Domani meglio, apre alle "+m2hm(f[0]),r:6,v};
  if(f)return f[0]-T<=60?{k:"presto",t:"Apre alle "+m2hm(f[0]),r:2,v}:{k:"dopo",t:"Apre alle "+m2hm(f[0]),r:4,v};
  return{k:"chiuso",t:"Chiuso",r:8,v};
}
const WORTH={must:"Imperdibile",recommended:"Consigliato",optional:"Se hai tempo",skip:"Lascia stare"};
function worthTag(p){return p.worth==="must"?`<span class="worth w-must">${WORTH.must}</span>`:p.worth==="skip"?`<span class="worth w-skip">${WORTH.skip}</span>`:""}
function punteggio(p,g){let s=g.r*1000+(g.v?g.v.min:500)-((p.v||1)-1)*25;if(p.worth==="skip")s+=3000;if(g.k==="chiude")s-=10;if(visti[p.id])s+=20000;return s}
function ordinati(lst){const G=new Map(lst.map(p=>[p.id,giudizio(p)]));return{lst:lst.slice().sort((a,b)=>punteggio(a,G.get(a.id))-punteggio(b,G.get(b.id))),G}}
function tempoTxt(g){if(!g.v||g.k==="lontano")return"";return fmtMin(g.v.min)+" "+g.v.modo+" "+daTxt()}

// ===== mappa =====
const mappa=L.map("map",{zoomControl:false,zoomSnap:.5,tap:true}).setView([D.center.lat,D.center.lng],D.center.zoom||12);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{crossOrigin:true,maxNativeZoom:19,maxZoom:20,attribution:'&copy; OpenStreetMap'}).addTo(mappa);
const lPin=L.layerGroup().addTo(mappa),lIti=L.layerGroup();
let markers={},ioMarker=null,ioCerchio=null;
function pinIcon(p){const sel=dettId===p.id;const fuori=filtro!=="tutte"&&catOf(p)!==filtro&&!sel;
  return L.divIcon({className:"",html:`<div class="pin cat${fuori?" fuori":""}${visti[p.id]?" visto":""}${sel?" sel":""}" style="background:${catCol(p)}">${IC[catOf(p)]}</div>`,iconSize:[32,32],iconAnchor:[16,16]})}
const hotelMk=L.marker([STAY.lat,STAY.lng],{icon:L.divIcon({className:"",html:'<div class="pin hotel">H</div>',iconSize:[30,30],iconAnchor:[15,15]}),zIndexOffset:500});
hotelMk.on("click",()=>apriDett("hotel"));
function disegnaPin(){lPin.clearLayers();markers={};hotelMk.setLatLng([STAY.lat,STAY.lng]);if(!STAY.provvisorio)hotelMk.addTo(lPin);
  P.forEach(p=>{if(p.tappa===false)return;const mk=L.marker([p.lat,p.lng],{icon:pinIcon(p),zIndexOffset:dettId===p.id?1000:(filtro==="tutte"||catOf(p)===filtro?100:0)});mk.on("click",()=>apriDett(p.id));mk.addTo(lPin);markers[p.id]=mk})}
function aggiornaPin(){P.forEach(p=>{const mk=markers[p.id];if(mk){mk.setIcon(pinIcon(p));mk.setZIndexOffset(dettId===p.id?1000:(filtro==="tutte"||catOf(p)===filtro?100:0))}})}
function pad(){const top=($("#topbar").offsetHeight||50)+16;return{paddingTopLeft:[36,top],paddingBottomRight:[36,Math.min(visibile(),altezze().meta)+24]}}
let ultimaVista=null;
function inquadra(pts,maxZoom){if(!pts.length)return;ultimaVista=[pts,maxZoom];const o=pad();
  if(pts.length===1){const z=Math.min(maxZoom||16,18);const pt=mappa.project(pts[0],z);const dy=(o.paddingBottomRight[1]-o.paddingTopLeft[1])/2;mappa.flyTo(mappa.unproject(pt.add([0,dy]),z),z,{duration:.6});return}
  mappa.flyToBounds(pts,Object.assign(o,{maxZoom:maxZoom||16,duration:.6}))}

// ===== bottom sheet: basso (chiuso), metà, alto =====
const sh=$("#sheet"),body=$("#shBody");
let shStato="basso",shH=0;
if(navigator.standalone===true)document.documentElement.classList.add("std");
const standalone=(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true;
// nella PWA su iOS il viewport puo' essere piu' corto dello schermo (status bar black-translucent): si prende il massimo tra viewport, 100vh e schermo
function altoSchermo(){let H=window.visualViewport&&visualViewport.scale<1.05?Math.round(visualViewport.height):innerHeight;if(navigator.standalone!==true&&!campoAttivo())H=Math.min(H,innerHeight,document.documentElement.clientHeight||H);
  if(navigator.standalone===true&&!campoAttivo())H=Math.max(innerHeight,document.documentElement.clientHeight||0);
  if(altoSchermo.u!==H&&!(window.visualViewport&&innerHeight-visualViewport.height>150)){altoSchermo.u=H;document.documentElement.style.setProperty("--H",H+"px")}return H}

function tbH(){return $("#tabbar").offsetHeight||50}
// dove finisce davvero bottom:0 (su iOS standalone puo' stare sopra il bordo dello schermo)
function offB(){const r=$("#bProbe").getBoundingClientRect().top;return Math.max(0,altoSchermo()-r)}
// alto = tutto lo schermo: il sheet diventa una pagina bianca. P (0-1) cresce nell'ultimo tratto, dove prima c'era la mappa
// la testa base (grab visibile, senza padding della safe area) serve a calcolare basso indipendentemente da P
function gapTop(){return($("#topbar").offsetHeight||50)+8}
// nell'ultimo tratto la testa cresce (safe area) e la maniglia sparisce: il movimento del sheet si scala perché il contenuto segua il dito
function tratto(){const H=altoSchermo(),G=gapTop(),D=G+10-($("#stProbe").offsetHeight||0);return{b:H-G,G,D:D>8?D:G}}
function virtDaH(h){const t=tratto();return h<=t.b?h:t.b+(h-t.b)*t.D/t.G}
function hDaVirt(v){const t=tratto();return v<=t.b?v:t.b+(v-t.b)*t.G/t.D}
function testaBase(){const hd=$("#shHead"),g=hd.querySelector(".grab"),cs=getComputedStyle(hd),cg=getComputedStyle(g);
  return hd.offsetHeight-parseFloat(cs.paddingTop)-g.offsetHeight-parseFloat(cg.marginTop)-parseFloat(cg.marginBottom)+20}
function altezze(){const H=altoSchermo();const head=testaBase()+4;
  return{basso:Math.min(head+6+tbH(),H*.45),meta:Math.round(H*.52),alto:H}}
let shP=-1;
function setP(h,anim){const H=altoSchermo(),G=gapTop();const p=Math.max(0,Math.min(1,(h-(H-G))/G));
  const r=document.documentElement;r.classList.toggle("shanima",!!anim);if(Math.abs(p-shP)>.001){shP=p;r.style.setProperty("--p",p.toFixed(3))}
  $("#topbar").classList.toggle("via",p>.5);$("#avviso").classList.toggle("via",p>0);
  const pieno=p>.5;if(pieno!==setP.pieno){setP.pieno=pieno;const m=document.querySelector('meta[name=theme-color]');if(m)m.content="#ffffff"}}
function visibile(){return shH||altezze()[shStato]}
function posiziona(h,anim){const A=altezze();shH=h;setP(h,anim);sh.style.height=A.alto+"px";sh.classList.toggle("anima",!!anim);sh.style.transform=`translateY(${A.alto-h}px)`;
  body.style.paddingBottom=`${Math.max(0,A.alto-h)+20+tbH()}px`;$("#loc").style.bottom=(h+14-offB())+"px";$("#loc").style.display=h>altoSchermo()*.7?"none":"flex";posToast()}
function vai(stato,anim=true){const prima=shStato;shStato=stato;if(prima==="alto"&&stato!=="alto"){body.scrollTop=0;if(ultimaVista)setTimeout(()=>inquadra(...ultimaVista),320)}
  body.style.overflowY=stato==="alto"?"auto":"hidden";LSS("atlantis6-sheet",stato);posiziona(altezze()[stato],anim)}
function campoAttivo(){const a=document.activeElement;return a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)&&a.type!=="range"&&a.type!=="checkbox"}
function suResize(){if(campoAttivo())return;posiziona(altezze()[shStato],false);mappa.invalidateSize()}
addEventListener("resize",suResize);[300,700,1200,2500].forEach(t=>setTimeout(()=>{try{suResize()}catch(e){}},t));if(window.visualViewport)visualViewport.addEventListener("resize",suResize);
// trascinamento: velocità come regressione sugli ultimi 100 ms
let tr=null;
function trInizio(y,daTesta){tr={y0:y,h0:shH,v0:virtDaH(shH),daTesta,s0:body.scrollTop,extra:0,camp:[{y,t:performance.now()}]};fermaInerzia()}
function velocita(){const c=tr.camp,now=performance.now();const s=c.filter(x=>now-x.t<=100);if(s.length<2)return 0;
  const n=s.length,mt=s.reduce((a,x)=>a+x.t,0)/n,my=s.reduce((a,x)=>a+x.y,0)/n;let num=0,den=0;s.forEach(x=>{num+=(x.t-mt)*(x.y-my);den+=(x.t-mt)**2});return den?num/den:0}
function trMuovi(y){const A=altezze();tr.camp.push({y,t:performance.now()});if(tr.camp.length>30)tr.camp.shift();
  const v=tr.v0-(y-tr.y0),vMax=virtDaH(A.alto);let h;
  if(v>vMax){h=A.alto;if(!tr.daTesta){tr.extra=v-vMax;body.scrollTop=tr.s0+tr.extra}}
  else{h=hDaVirt(v);if(tr.extra){tr.extra=0;body.scrollTop=tr.s0}}
  if(h<A.basso)h=A.basso-(A.basso-h)*.3;posiziona(h,false)}
function trFine(){const A=altezze();const v=velocita();const extra=tr.extra;tr=null;
  if(extra>0){vai("alto",false);if(v<-.25)inerzia(-v);return}
  const opz=["basso","meta","alto"];const hs=opz.map(o=>A[o]);
  let best;
  if(Math.abs(v)>.5){// spinta: salta allo stato successivo nella direzione del gesto
    if(v>0){best=v>1.2?"basso":(opz.slice().reverse().find(o=>A[o]<shH-8)||"basso")}
    else{best=v<-1.2?"alto":(opz.find(o=>A[o]>shH+8)||"alto")}}
  else{const h=shH-v*250;let bd=1e9;opz.forEach((o,i)=>{const d=Math.abs(hs[i]-h);if(d<bd){bd=d;best=o}})}
  vai(best,true)}
// inerzia simulata dello scroll dopo il passaggio dal sheet al contenuto
let inRaf=null;
function inerzia(v0){let v=v0*16,last=performance.now();fermaInerzia();
  const passo=t=>{const dt=t-last;last=t;body.scrollTop+=v*dt/16;v*=Math.pow(.95,dt/16);if(Math.abs(v)<.4||body.scrollTop<=0||body.scrollTop>=body.scrollHeight-body.clientHeight){inRaf=null;return}inRaf=requestAnimationFrame(passo)};
  inRaf=requestAnimationFrame(passo)}
function fermaInerzia(){if(inRaf){cancelAnimationFrame(inRaf);inRaf=null}}
// testa: si trascina sempre (i tocchi senza movimento restano tocchi sui bottoni)
const head=$("#shHead");let hp=null;
head.addEventListener("pointerdown",e=>{if(tr)trFine();hp={id:e.pointerId,y:e.clientY,mosso:false};fermaInerzia()});
addEventListener("pointermove",e=>{if(!hp||e.pointerId!==hp.id)return;if(!hp.mosso&&Math.abs(e.clientY-hp.y)>6){hp.mosso=true;try{head.setPointerCapture(e.pointerId)}catch(x){}trInizio(hp.y,true)}if(hp.mosso&&tr)trMuovi(e.clientY)});
function hpFine(e){if(!hp)return;if(hp.mosso&&tr){trFine();head._noclick=performance.now()}hp=null}
addEventListener("pointerup",hpFine);addEventListener("pointercancel",hpFine);
head.addEventListener("click",e=>{if(head._noclick&&performance.now()-head._noclick<300){e.stopPropagation();e.preventDefault()}},true);
// contenuto: sposta il sheet se non è in alto, o se si tira giù quando il contenuto è in cima; in alto scorre come una pagina
let bt=null;
body.addEventListener("touchstart",e=>{fermaInerzia();if(e.touches.length!==1||e.target.closest(".drag,.range,input,select,textarea")){bt=null;return}
  bt={y:e.touches[0].clientY,x:e.touches[0].clientX,dec:null}},{passive:true});
body.addEventListener("touchmove",e=>{if(!bt||dg)return;const y=e.touches[0].clientY,dy=y-bt.y,dx=e.touches[0].clientX-bt.x;
  if(bt.dec===null){if(Math.abs(dy)<2&&Math.abs(dx)<2)return;if(!e.cancelable){bt.dec=false;return}
    if(Math.abs(dx)>Math.abs(dy)){if(Math.abs(dx)>=6)bt.dec=false;return}
    bt.dec=(shStato!=="alto")||(dy>0&&body.scrollTop<=0);if(bt.dec)trInizio(y,false)}
  if(bt.dec&&tr){e.preventDefault();trMuovi(y)}},{passive:false});
function btFine(){if(bt&&bt.dec&&tr){trFine();body._noclick=performance.now()}bt=null}
body.addEventListener("touchend",btFine);body.addEventListener("touchcancel",btFine);
body.addEventListener("click",e=>{if(body._noclick&&performance.now()-body._noclick<300){e.stopPropagation();e.preventDefault()}},true);

// ===== tab =====
let dettHist=false,ignoraPop=0;
function setTab(t){const prima=tab;tab=t;
  if(prima==="dett"&&t!=="dett"&&dettHist){dettHist=false;if(history.state&&history.state.dett){ignoraPop++;history.back()}}
  document.querySelectorAll("#tabbar button").forEach(b=>b.classList.toggle("on",b.dataset.tab===t||(t==="dett"&&b.dataset.tab===dettDa)));
  $("#tPosti").hidden=t!=="posti";$("#tIti").hidden=t!=="iti";$("#tDett").hidden=t!=="dett";for(const k in VX){const e=$("#"+VX[k].sez);if(e)e.hidden=t!==k}
  const vIti=t==="iti"||(t==="dett"&&dettDa==="iti");
  if(vIti){mappa.removeLayer(lPin);lIti.addTo(mappa)}else{mappa.removeLayer(lIti);lPin.addTo(mappa)}
  if(t!=="dett"&&dettId){dettId=null;aggiornaPin()}
  LSS("atlantis6-tab",t==="dett"?dettDa:t);renderZona()}
document.querySelectorAll("#tabbar button").forEach(b=>b.onclick=()=>{const t=b.dataset.tab;vib();if(tab==="dett"&&t===dettDa){tornaIndietro();return}const eraBasso=shStato==="basso";if(eraBasso)vai("meta");
  const fai=()=>{setTab(t);body.scrollTop=0;if(t==="iti")itiRender(true);else if(VX[t])VX[t].render();else{renderLista();if(filtro==="tutte")vistaTutti();else vistaSezione()}};
  if(document.startViewTransition&&t!==tab&&!eraBasso&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.startViewTransition(fai);else fai()});
function vib(){try{if(navigator.vibrate)navigator.vibrate(8)}catch(e){}}

// ===== Luoghi: la coda =====
function posti(){return P.filter(p=>p.tappa!==false)}
function lista(){return filtro==="tutte"?posti():posti().filter(p=>catOf(p)===filtro)}
function renderChips(){const c=$("#chips");c.innerHTML="";
  ["tutte",...CATO].forEach(k=>{const n=k==="tutte"?posti().length:posti().filter(p=>catOf(p)===k).length;if(!n)return;const on=filtro===k;
    const b=document.createElement("button");
    if(k==="tutte"){b.className="chip"+(on?" on":"");b.textContent="Tutti "+n}
    else{b.className="chip ic"+(on?" on":"");b.style.setProperty("--c",CAT[k][1]);b.style.color=on?"#fff":CAT[k][1];b.setAttribute("aria-label",CAT[k][0]+": "+n);b.innerHTML=IC[k]+(on?`<span>${esc(CAT[k][0])}</span>`:"")+`<b>${n}</b>`}
    b.onclick=()=>{filtro=on&&k!=="tutte"?"tutte":k;LSS("atlantis12-filtro",filtro);renderChips();renderLista();aggiornaPin();if(filtro==="tutte")vistaTutti();else vistaSezione()};c.appendChild(b)})}
function fotoUrl(p){return p.foto?`${D.images}${p.foto[0]}.jpg?v=${VER}`:esc(p.thumb||p.img)}
function foto0(p,cls){return p.foto?`<img class="${cls||""}" src="${D.images}${p.foto[0]}.jpg?v=${VER}" alt="" loading="lazy">`:p.img?`<img class="${cls||""}" src="${esc(p.thumb||p.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:`<div class="noimg ${cls||""}">${IC[catOf(p)]}</div>`}
function foto(p,cls){const n=galN(p);if(n<2)return foto0(p,cls);return`<span class="gwrap" data-gal="${p.id}" role="button" aria-label="Foto di ${esc(p.nome)}">${foto0(p,cls)}${n>1?`<span class="gnum">${n}</span>`:""}</span>`}
function breve(p){const m=p.info.match(/^.*?[.!?](\s|$)/);let t=m?m[0].trim():p.info;if(t.length>150)t=t.slice(0,147).replace(/\s\S*$/,"")+"...";return t}
// stato nella coda: "giro" (entra oggi), "coda" (in coda ma non entra), "" (fuori)
function statoCoda(p){if(!p.h||visti[p.id])return null;if(!inGiro(p))return"";const pl=piano();return pl&&pl.out.some(x=>!x.ko&&x.p.id===p.id)?"giro":"coda"}
function qbHtml(p){const s=statoCoda(p);if(s===null)return"";
  return`<button class="qb${s==="giro"?" on":s==="coda"?" coda":""}" data-q="${p.id}" aria-label="${s?"Togli dall'itinerario":"Aggiungi all'itinerario"}">${s?IC.spunta:IC.piu}</button>`}
function renderLista(){$("#lista").classList.remove("carico");const{lst,G}=ordinati(lista());
  $("#lista").innerHTML=lst.map(p=>{const g=G.get(p.id);const s=statoCoda(p);
    return`<div class="riga${visti[p.id]?" visto":""}" data-id="${p.id}"><span class="swb"><i class="l">${IC.piu}</i><i class="r">${IC.x}</i></span><button class="rapri" data-apri="${p.id}">${foto(p)}<div class="rc"><div class="rn"><span class="rcat" style="background:${catCol(p)}">${IC[catOf(p)]}</span>${esc(p.nome)}${worthTag(p)}</div>
    <div class="rl">${visti[p.id]?'<span class="lab k-visto">Visto</span>':`<span class="lab k-${g.k}">${esc(g.t)}</span>`}<span class="rd">${esc(tempoTxt(g))}</span></div>
    </div></button>${qbHtml(p)}</div>`}).join("");
  renderSugg();aggiornaTabN()}
$("#lista").addEventListener("click",e=>{const qb=e.target.closest("[data-q]");if(qb){toggleCoda(qb.dataset.q,qb);return}const r=e.target.closest("[data-apri]");if(r)apriDett(r.dataset.apri,true)});
function vistaTutti(){const{lst,G}=ordinati(P.filter(p=>p.h&&!visti[p.id]));const pts=lst.filter(p=>G.get(p.id).r<=2).slice(0,10).map(p=>[p.lat,p.lng]);if(pts.length<3)lst.slice(0,8).forEach(p=>pts.push([p.lat,p.lng]));if(io&&km(io,STAY)<25)pts.push([io.lat,io.lng]);inquadra(pts,15)}
function vistaSezione(){const pts=lista().map(p=>[p.lat,p.lng]);inquadra(pts,15)}
// aggiungi o togli dalla coda, con animazione e toast con Annulla
function toggleCoda(id,btn){const p=P.find(x=>x.id===id);const prima=istantanea();const si=!inGiro(p);metti(id,si);
  if(si&&IT.manuale)inserisciMeglio(p);itiSalva();invalida();
  const s=statoCoda(p);toast(si?(s==="giro"?"Aggiunto al giro: ":"In coda, ma oggi non entra: ")+p.nome:"Tolto dall'itinerario: "+p.nome,()=>{ripristina(prima);itiSalva();invalida();aggiornaViste()});
  aggiornaViste();
  requestAnimationFrame(()=>{const b=document.querySelector(`#lista [data-q="${id}"]`);if(b){b.classList.add("pop");setTimeout(()=>b.classList.remove("pop"),200)}})}
function aggiornaViste(){if(tab==="posti")renderLista();else if(tab==="dett")renderDett();else if(tab==="iti")itiRender(false);else if(VX[tab])VX[tab].render();aggiornaTabN();renderSugg()}
let toastT=null,toastU=null;
function toast(t,undo){$("#toastT").textContent=t;toastU=undo;$("#toastU").hidden=!undo;posToast();$("#toast").classList.add("on");clearTimeout(toastT);toastT=setTimeout(()=>{$("#toast").classList.remove("on");toastU=null},6000)}
function posToast(){const v=visibile();$("#toast").style.bottom=((v>altoSchermo()*.7?tbH()+10:v+10)-offB())+"px"}
$("#toastU").onclick=()=>{const u=toastU;toastU=null;$("#toast").classList.remove("on");if(u)u()};

// ===== card in cima ai Luoghi: prossima tappa del giro, o cosa conviene adesso =====
// riga "advice": icona, nome, minuti; a destra Naviga / Fatto / +
function adviceDati(){const pl=piano(),nx=pl?prossima(pl):null;
  if(nx&&!domani()){if(nx.qui)return{k:"qui",ic:"qui",id:nx.p.id,tit:nx.p.nome,sub:[["altro","sei qui"]],b:"fatto"};
    const v=viaggio(origine(),nx.x.ent||nx.p);const mz=mezzo(origine(),nx.x.ent||nx.p,v);
    return{k:"prox",ic:"bandiera",id:nx.p.id,tit:nx.p.nome,sub:nx.tardi?[["orologio","alle "+m2hm(nx.x.arr)]]:[[mz.ic,fmtMin(v.min)],["orologio",m2hm(arrivo(nx,v))]],b:"nav",href:navUrl(nx)}}
  const cand=P.filter(p=>p.h&&!visti[p.id]&&p.tappa!==false);const{lst,G}=ordinati(cand);const b=lst.find(p=>["ok","chiude"].includes(G.get(p.id).k));
  if(b){const g=G.get(b.id);return{k:g.k==="chiude"?"chiude":"ora",ic:"idea",id:b.id,tit:b.nome,sub:[[g.v.w?"piedi":"mtr",fmtMin(g.v.min)]].concat(g.k==="chiude"?[["orologio",g.t.toLowerCase()]]:[]),b:"q"}}
  const dom=lst.filter(p=>["presto","dopo","domani"].includes(G.get(p.id).k));
  if(dom.length){const nxo=p=>(hx(p).find(([x])=>x>adesso())||[9999])[0];dom.sort((a,b)=>nxo(a)-nxo(b)||G.get(a.id).v.min-G.get(b.id).v.min);const p=dom[0],g=G.get(p.id);return{k:"chiuso",ic:"luna",id:p.id,tit:p.nome,sub:[["orologio",g.t.toLowerCase()]]}}
  return null}
function adviceHtml(){const a=adviceDati();if(!a)return"";
  const lab={qui:"Sei qui",prox:"Prossima tappa",ora:"Ora conviene",chiude:"Ora conviene, chiude presto",chiuso:"Apre per primo"}[a.k];
  let bt="";if(a.b==="nav")bt=`<a class="adv-b" data-nav href="${a.href}" target="_blank" rel="noopener" aria-label="Naviga in Google Maps">${IC.naviga}</a>`;
  else if(a.b==="fatto")bt=`<button class="adv-b ok" data-fatto="${a.id}" aria-label="Fatto, prossima tappa">${IC.spunta}</button>`;
  else if(a.b==="q"){const p=P.find(x=>x.id===a.id);const st=statoCoda(p);bt=`<button class="adv-b q${st==="giro"?" on":st==="coda"?" cd":""}" data-q="${a.id}" aria-label="${st?"Togli dal giro":"Aggiungi al giro"}">${st?IC.spunta:IC.piu}</button>`}
  return`<div class="adv k-${a.k}"><button class="adv-m" data-apri="${a.id}" aria-label="${esc(lab)}: ${esc(a.tit)}"><span class="adv-i">${IC[a.ic]}</span><span class="adv-t"><b>${esc(a.tit)}</b><small>${a.sub.map(([i,t])=>IC[i]+esc(t)).join('<span style="width:8px;flex:none"></span>')}</small></span></button>${bt}</div>`}
function renderSugg(){const s=$("#sugg");if(!P.length)return;const h=adviceHtml();s.className=h?"":"vuoto";s.innerHTML=h}
$("#sugg").addEventListener("click",e=>{const f=e.target.closest("[data-fatto]");if(f){fatto(f.dataset.fatto);return}if(e.target.closest("[data-nav]")){fissaOrdine();return}const q=e.target.closest("[data-q]");if(q){toggleCoda(q.dataset.q);return}const a=e.target.closest("[data-apri]");if(a)apriDett(a.dataset.apri,true)});

// ===== dettaglio di un posto =====
function apriDett(id,pagina){
  if(tab!=="dett"){dettDa=tab==="iti"?"iti":VX[tab]?tab:"posti";apriDett.s=body.scrollTop;apriDett.st=shStato;try{history.pushState({dett:1},"");dettHist=true}catch(e){dettHist=false}}
  dettId=id;setTab("dett");if(pagina)vai("alto");else if(shStato!=="meta")vai("meta");body.scrollTop=0;renderDett();aggiornaPin();
  const p=id==="hotel"?STAY:P.find(x=>x.id===id);const pts=[[p.lat,p.lng]];if(io&&km(io,p)<12&&km(io,p)>.05)pts.push([io.lat,io.lng]);
  setTimeout(()=>inquadra(pts,16),30)}
function inGiro(p){return!!p.h&&p.tappa!==false&&!visti[p.id]&&((IT.sez.includes(p.s)&&!IT.off[p.id])||!!IT.inc[p.id])}
function renderDett(){const d=$("#tDett");const id=dettId;if(!id)return;
  const back="";
  if(id==="hotel"){const w=io?aPiedi(io,STAY):null;
    d.innerHTML=back+(STAY.provvisorio?`<div class="dinfo">Non hai ancora detto dove dormi: lo imposti in Profilo. Intanto uso il centro di ${esc(D.name)}.</div>`:STAY.indirizzo?`<div class="dinfo">${esc(STAY.indirizzo)}</div>`:"")+
    (w?`<div class="ddist"><div><b>${w.min>900?"No":fmtMin(w.min)}</b>a piedi, ${kmTxt(w.d)}</div><div><b>${fmtMin(coiMezzi(io,STAY))}</b>circa coi mezzi o in taxi</div></div>`:"")+
    `<a class="big giallo" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q(STAY))}&travelmode=${w&&w.min<=20?"walking":"transit"}&dir_action=navigate">Portami in hotel con Google Maps</a>
    ${STAY.indirizzo?`<div class="dcons" style="margin-top:12px">In taxi: mostra l'indirizzo "${esc(STAY.indirizzo)}".${D.transit&&D.transit.lastServiceHint?" "+esc(D.transit.lastServiceHint):""}</div>`:""}`;return}
  const p=P.find(x=>x.id===id);if(!p){chiudiDett();return}const g=giudizio(p);const o=origine();const w=aPiedi(o,p),m=coiMezzi(o,p);
  const nG=galN(p);const pill=nG>1?`<span class="gpill">${IC.foto}${nG}</span>`:"";const fotoH=p.foto?`<div class="dfoto" data-gal="${p.id}" role="button" aria-label="Foto di ${esc(p.nome)}" style="background-image:url('${D.images}${p.foto[0]}.jpg?v=${VER}')"><a href="${p.foto[3]}" target="_blank" rel="noopener">Foto ${esc(p.foto[1])}, ${esc(p.foto[2])}, Wikimedia Commons</a>${pill}</div>`:p.img?`<div class="dfoto" data-gal="${p.id}" role="button" style="background-image:url('${esc(p.img)}')">${p.imgCredit?`<a href="${esc(p.imgCredit.link)}" target="_blank" rel="noopener">Foto ${esc(p.imgCredit.autore)}, ${esc(p.imgCredit.licenza)}, Wikimedia Commons</a>`:""}${pill}</div>`:"";
  const orari=p.h?p.h.map(([a,c])=>a.replace(/^0/,"")+"-"+m2hm(hm2m(c))).join(", "):"";
  const s=statoCoda(p);
  // meteo: all'ora del giro se è una tappa, altrimenti adesso
  const pl=piano();const x=pl&&pl.out.find(x=>!x.ko&&x.p.id===p.id);let met="";
  if(WX&&p.h){const ini=x?x.ini:adesso(),fi=x?x.fine:adesso()+p.dur,off=x?offDom():0;const a=alertTappa(p,ini,fi,true,off);const m0=Math.floor(ini/60)*60;const w0=wxIn(p,m0+off);
    if(w0){const bag=a&&a.lst?a.lst:[],gia=bag.some(z=>z.tipo==="temporale"||z.tipo==="pioggia"||z.tipo==="ufficiale");const base={tipo:"base",lvl:0,ic:!gia&&w0.WC>=95?"fulmine":!gia&&w0.WC>=51?"pioggia":w0.WC<=1&&w0.ora>=7&&w0.ora<18?"sole":"nuvola",lab:Math.round(w0.T)+"°",nome:x?"Meteo quando ci arrivi":"Meteo adesso",m:x?ini:null,w:w0,
      extra:p.ar==="dentro"?"Posto al coperto.":p.ar==="misto"?"In parte al coperto.":""};
      met=`<div class="dmet">${wxHtml({lst:[base].concat(a&&a.lst?a.lst:[])},"d:"+p.id)}</div>`}else met=METND}
  else if(WXerr)met=METND;
  const fatti=[];
  fatti.push(w.min>20?`<span>${IC[mezzo(o,p,{w:false,d:w.d}).ic]}${fmtMin(m)}</span>`:`<span>${IC.piedi}${fmtMin(w.min)}</span>`);
  if(p.h)fatti.push(visti[p.id]?`<span class="lab k-visto">Visto</span>`:`<span class="lab k-${g.k}">${esc(g.t)}</span>`);
  if(s==="giro"&&x)fatti.push(`<span>${IC.naviga}nel giro alle ${m2hm(x.ini)}</span>`);
  const az=[`<a class="gm" href="${gmUrl(p)}" target="_blank" rel="noopener">${IC.mappa}Maps</a>`];
  if(s!==null)az.push(`<button class="${s==="giro"?"on":s==="coda"?"cd":""}" data-giro="${p.id}" aria-label="${s?"Togli dal giro":"Aggiungi al giro"}">${s?IC.spunta:IC.piu}${s==="giro"?"Nel giro":s==="coda"?"In coda":"Giro"}</button>`);
  az.push(`<button class="${visti[p.id]?"vs":""}" data-visto="${p.id}">${visti[p.id]?IC.spunta:IC.occhio}${visti[p.id]?"Visto":"Segna visto"}</button>`);
  const testo=schedaHtml(p);const wk=p.wiki?`<a class="dwlink dwk" href="${esc(p.wiki)}" target="_blank" rel="noopener">${IC.wiki}Leggi su Wikipedia</a>`:"";
  const visto=new Set();const fonti=(p.fonti||[]).concat(p.fonti_orari||[]).map(u=>{let h=u;try{h=new URL(u).hostname.replace(/^www\./,"").replace(/^(en|it)\.m\./,"$1.")}catch(e){}if(visto.has(h))return"";visto.add(h);return`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(h)}</a>`}).filter(Boolean).join(", ");
  const mio=p.mio?`<div class="dtit">Categoria</div><div class="dcat">${CATO.map(k=>`<button class="${catOf(p)===k?"on":""}" style="background:${CAT[k][1]}" data-cat="${k}" aria-label="${CAT[k][0]}">${IC[k]}</button>`).join("")}</div><button class="big grigio" data-elimina="${p.id}" style="margin-top:14px">Elimina questo posto</button>`:"";
  const pq=(p.worthReason&&WORTH[p.worth]?`<div class="dworth w-${p.worth}"><b>${WORTH[p.worth]}</b>${esc(p.worthReason)}</div>`:"")+(p.perche?`<h3 class="dsx dpq">Perché visitarla</h3><p class="dpq">${esc(p.perche)}</p>`:"");
  const oi=[];if(p.h)oi.push(`<span>${IC.orologio}${p.h.length?"Oggi "+esc(oreTxt(p.h)):"Chiuso oggi"}</span>`);if(p.ingresso)oi.push(`<span>${IC.biglietto}${esc(ingChip(p.ingresso))}</span>`);
  const oiH=oi.length?`<div class="dfatti doi">${oi.join("")}</div>`:"";
  const wdo=wdDi(dataLogica());
  const sett=p.hw?`<div class="dsett">${[1,2,3,4,5,6,0].map(k=>`<div class="${k===wdo?"oggi":""}"><span>${GGN[k]}</span><span>${esc(oreTxt(p.hw[k])||"")}</span></div>`).join("")}</div>${p.orari_note?`<div class="dnota">${esc(p.orari_note)}</div>`:""}`:"";
  const ing=p.ingresso,bl=[];if(ing)bl.push(`<p class="ding">${esc(ingLungo(ing))}${ing.note?`<span>${esc(ing.note)}</span>`:""}</p>`);
  const lk=[];if(p.sito)lk.push(`<a class="dwlink" href="${esc(p.sito)}" target="_blank" rel="noopener">${IC.web}Sito ufficiale</a>`);if(ing&&ing.url&&ing.url!==p.sito)lk.push(`<a class="dwlink" href="${esc(ing.url)}" target="_blank" rel="noopener">${IC.biglietto}Biglietti e prezzi</a>`);
  const bigl=bl.length||lk.length?`<div class="dtit">${ing&&ing.tipo==="consumazione"?"Prezzi e sito":"Biglietti e sito"}</div>${bl.join("")}${lk.length?`<div class="dlinks">${lk.join("")}</div>`:""}`:"";
  const ver=p.verificato?`Orari e prezzi controllati il ${dataIt(p.verificato)}. `:"";
  d.innerHTML=back+fotoH+pq+oiH+`<div class="dfatti" style="margin-top:${pq||oiH?4:12}px">${fatti.join("")}</div><div class="dazioni" style="grid-template-columns:repeat(${az.length},1fr)">${az.join("")}</div>${met}
   <div class="dtesto" style="margin-top:12px">${testo}</div>
   ${bigl}
   ${sett?`<div class="dtit">Orari</div>${sett}`:orari?`<div class="dtit">Orari${p.hStim?" (stimati)":""}</div><div class="dorari">${esc(orari)}</div>`:p.h&&!p.h.length?`<div class="dtit">Orari</div><div class="dorari">Chiuso oggi</div>`:""}
   ${p.come?`<div class="dtit">Come arrivare</div><div class="dcome">${p.come}</div>`:""}
   ${p.cons?`<div class="dcons" style="margin-top:12px">${esc(p.cons)}</div>`:""}
   ${wk?`<div style="margin-top:16px">${wk}</div>`:""}
   ${mio}
   ${fonti||ver?`<div class="dfonti">${ver}${fonti?"Fonti: "+fonti:""}</div>`:""}`}
// scheda: lista di sezioni {t,p:[...],l:[...]}; le schede vecchie (lista di stringhe) diventano una sezione "In breve"
function schedaHtml(p){const s=p.scheda&&p.scheda.length?p.scheda:(p.info?[p.info]:[]);
  const sez=s.every(x=>typeof x==="string")?(s.length?[{t:p.mio?"In breve":"",p:s}]:[]):s.filter(Boolean).map(x=>typeof x==="string"?{p:[x]}:x);
  if(p.tipico&&p.tipico.length){const k=sez.findIndex(z=>/^consigli/i.test(z.t||""));sez.splice(k<0?sez.length:k,0,{t:"Cosa c'è di tipico",l:p.tipico})}
  return sez.map(z=>(z.t?`<h3 class="dsx">${esc(z.t)}</h3>`:"")+[].concat(z.p||[]).map(t=>`<p>${esc(t)}</p>`).join("")
    +([].concat(z.l||[]).length?`<ul>${[].concat(z.l).map(t=>`<li>${esc(t)}</li>`).join("")}</ul>`:"")).join("")}
// testo di Wikipedia in paragrafi di 2-3 frasi
function paragrafi(t){const fr=String(t||"").replace(/\s+/g," ").trim().match(/.+?(?:[.!?]+["”’)]*(?=\s+[A-ZÀ-Ý"“(]|$)|$)\s*/g)||[];const out=[];let c="";
  for(const x of fr){if(c&&(c.length+x.length>380))(out.push(c.trim()),c="");c+=x}if(c.trim())out.push(c.trim());return out}
function gmUrl(p){const w=io?aPiedi(io,p).min<=20:true;const modo=p.modo==="driving"?"driving":(io?(w?"walking":"transit"):p.modo);
  return"https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(q(p))+"&travelmode="+modo+(io?"&dir_action=navigate":"")}
function chiudiDett(){const t=dettDa;dettId=null;setTab(t);if(t==="iti")itiRender(true);else if(VX[t])VX[t].render();else renderLista();if(apriDett.st&&apriDett.st!==shStato)vai(apriDett.st);const sc=apriDett.s||0;body.scrollTop=sc;requestAnimationFrame(()=>{body.scrollTop=sc});aggiornaPin()}
function cercaAperta(){return!$("#cercaR").hidden||!!$("#cercaT").value||document.activeElement===$("#cercaT")}
function puoTornare(){return tab==="dett"||(tab==="posti"&&cercaAperta())}
function tornaIndietro(){if(tab==="dett"){if(dettHist&&history.state&&history.state.dett)history.back();else chiudiDett();return}if(cercaAperta()){chiudiCerca();renderZona()}}
$("#hBack").onclick=e=>{e.stopPropagation();tornaIndietro()};
window.addEventListener("popstate",e=>{if(ignoraPop>0){ignoraPop--;return}if(tab==="dett"&&!(e.state&&(e.state.dett||e.state.wx))&&$("#wxPan").hidden){dettHist=false;chiudiDett()}});
$("#tDett").addEventListener("click",e=>{
  const v=e.target.closest("[data-visto]");if(v){const id=v.dataset.visto;if(visti[id])delete visti[id];else{visti[id]=true;dispatchEvent(new CustomEvent("atlantis:visit",{detail:{id,at:Date.now()}}))}LSS(VK,visti);invalida();renderDett();aggiornaPin();renderSugg();aggiornaTabN();return}
  const g=e.target.closest("[data-giro]");if(g){toggleCoda(g.dataset.giro,null);return}
  const c=e.target.closest("[data-cat]");if(c){const p=P.find(x=>x.id===dettId);if(p&&p.mio){p.cat=c.dataset.cat;if(p.hStim){const d0=CATDEF[p.cat];p.h=d0.h;p.dur=d0.dur;p.ar=d0.ar;delete _hx[p.id]}salvaMiei();invalida();disegnaPin();renderChips();renderDett()}return}
  const el=e.target.closest("[data-elimina]");if(el){eliminaMio(el.dataset.elimina);return}});

// ===== posizione =====
const iOS=/iPhone|iPad|iPod/.test(navigator.userAgent),inTG=/Telegram/i.test(navigator.userAgent)||typeof window.TelegramWebviewProxy!=="undefined";
function msgNegato(){
  if(inTG)return"Il browser di Telegram non dà la posizione. Apri il link in Chrome (tre puntini, Apri in Chrome). Intanto parto "+dallHotel()+".";
  if(iOS&&/CriOS/.test(navigator.userAgent))return"Posizione bloccata. Su iPhone: Impostazioni > Chrome > Posizione > Mentre usi l'app, poi ricarica la pagina e tocca Consenti. Intanto parto "+dallHotel()+".";
  if(iOS)return"Posizione bloccata. Su iPhone: Impostazioni > Privacy e sicurezza > Localizzazione > Safari: Mentre usi l'app, poi ricarica. Intanto parto "+dallHotel()+".";
  return"Posizione bloccata. In Chrome tocca l'icona a sinistra dell'indirizzo > Autorizzazioni > Posizione > Consenti, poi ricarica. Intanto parto "+dallHotel()+"."}
function avviso(t,bottone){$("#avvisoT").textContent=t||"";$("#avviso").hidden=!t;$("#avvisoA").hidden=!bottone}
$("#avvisoX").onclick=()=>avviso("");
$("#avvisoA").onclick=()=>{avviso("");gpsOff();gpsOn(true)};
function gpsOff(){if(gpsWatch!==null)navigator.geolocation.clearWatch(gpsWatch);gpsWatch=null}
let gpsTimer=null;
function gpsOn(daUtente){
  if(!window.isSecureContext||!navigator.geolocation){avviso("Questo browser non dà la posizione. Apri la pagina in Chrome. Intanto parto "+dallHotel()+".");return}
  if(gpsWatch!==null)return;
  $("#loc").classList.add("cerco");
  clearTimeout(gpsTimer);gpsTimer=setTimeout(()=>{if(!io&&!gpsNegato)avviso("Non ho ancora la tua posizione. Se il telefono te lo chiede tocca Consenti, oppure tocca qui sotto.",true)},10000);
  gpsWatch=navigator.geolocation.watchPosition(pos=>{
    const primo=!io;io={id:"io",lat:pos.coords.latitude,lng:pos.coords.longitude,acc:pos.coords.accuracy||30};gpsNegato=false;dispatchEvent(new CustomEvent("atlantis:position",{detail:{lat:io.lat,lng:io.lng,accuracy:io.acc,at:Date.now()}}));
    $("#loc").classList.remove("cerco");$("#loc").classList.add("on");clearTimeout(gpsTimer);if(!$("#avviso").hidden&&/posizione/i.test($("#avvisoT").textContent))avviso("");
    mettiIo();renderZona();if(tab==="iti"&&(!mettiDot.u||km(mettiDot.u,io)>.02)){mettiDot.u={lat:io.lat,lng:io.lng};mettiDot()}
    if(primo||!ultimoIoRender||km(ultimoIoRender,io)>.05){ultimoIoRender={lat:io.lat,lng:io.lng};aggiornaTutto(primo)}
    if(primo&&daUtente)inquadra([[io.lat,io.lng]],16)},
  err=>{$("#loc").classList.remove("cerco");
    if(err.code===1){gpsOff();gpsNegato=true;clearTimeout(gpsTimer);avviso(msgNegato());renderZona();aggiornaTutto(false)}
    else if(!io&&daUtente)avviso(err.code===3?"Il GPS ci mette un po': resta all'aperto, continuo a cercare.":"Il telefono non trova la posizione: controlla che la Localizzazione sia attiva.")},
  {enableHighAccuracy:true,maximumAge:15000,timeout:30000})}
function mettiIo(){if(!io)return;
  if(ioMarker){ioMarker.setLatLng([io.lat,io.lng]);ioCerchio.setLatLng([io.lat,io.lng]).setRadius(io.acc)}
  else{ioCerchio=L.circle([io.lat,io.lng],{radius:io.acc,color:"#1e74ff",weight:1,fillColor:"#1e74ff",fillOpacity:.13,interactive:false}).addTo(mappa);
    ioMarker=L.marker([io.lat,io.lng],{icon:L.divIcon({className:"",html:'<div class="io"></div>',iconSize:[20,20],iconAnchor:[10,10]}),zIndexOffset:2000,interactive:false}).addTo(mappa)}}
$("#loc").onclick=()=>{if(io){inquadra([[io.lat,io.lng]],16);return}gpsNegato=false;avviso("");gpsOff();gpsOn(true)};
(async()=>{let st="prompt";try{if(navigator.permissions)st=(await navigator.permissions.query({name:"geolocation"})).state}catch(e){}
  if(st==="denied"){gpsNegato=true;avviso(msgNegato(),true);renderZona();return}if(!prof().fatto&&st!=="granted"){window.__gpsDopo=true;return}gpsOn(false)})();

// ===== Itinerario =====
const IK="atlantis6-iti:"+D.id;
let IT=Object.assign({sez:["stasera","citta","alt"],off:{},inc:{},part:{tipo:"gps"},ini:null,fine:null,ritorno:true,manuale:null},LSG(IK,{}));
function itiSalva(){if(IT.manuale&&!IT.manG)IT.manG=domani()&&IT.giorno?IT.giorno:dataLogica();if(!IT.manuale){delete IT.manG;IT.manEsclusi=null}LSS(IK,IT)}
let ultimoPiano=null,pianoValido=false,ultimoGpsCalc=null,chiusiAperti=false;
function invalida(){pianoValido=false}
function piano(){if(!P.length)return null;if(!pianoValido||!ultimoPiano){controllaGiorno();oreGiorno(domani()&&IT.giorno?IT.giorno:dataLogica());try{ultimoPiano=pianifica()}finally{oreGiorno(dataLogica())}pianoValido=true}return ultimoPiano}
function tappeTutte(){return P.filter(p=>p.tappa!==false&&p.h)}
function selezionati(){return tappeTutte().filter(inGiro)}
function iniM(){const ora=Math.ceil(adesso()/5)*5;if(IT.ini==null)return ora;return domani()?IT.ini:Math.max(IT.ini,ora)}
function piuUno(d){const[y,m,g]=d.split("-").map(Number);return new Date(Date.UTC(y,m-1,g+1)).toISOString().slice(0,10)}
// il giorno del giro si fissa quando scegli l'orario: un giro di oggi resta di oggi anche dopo l'inizio
function fissaGiorno(){IT.giorno=IT.ini==null?null:(IT.ini<adesso()-30?piuUno(dataLogica()):dataLogica())}
function controllaGiorno(){if(IT.manuale&&IT.manG&&IT.manG<(domani()&&IT.giorno?IT.giorno:dataLogica())){IT.manuale=null;IT.manEsclusi=null;delete IT.manG;itiSalva()}if(IT.ini!=null&&!IT.giorno)fissaGiorno();if((IT.giorno&&IT.giorno<dataLogica())||(IT.ini!=null&&!domani()&&IT.fine!=null&&IT.fine<adesso()+30)){IT.ini=null;IT.fine=null;IT.giorno=null;IT.manuale=null;itiSalva()}}
function domani(){return IT.ini!=null&&!!IT.giorno&&IT.giorno>dataLogica()}
function fineDef(){const a=Math.ceil(adesso()/5)*5;{const fp=prof().fasce;if(fp&&fp.length){const e=Math.max(...fp.map(f=>FASCE[f][1]));if(e>=a+90)return Math.min(1740,e)}}return a+90<=1380&&a<1200?1380:Math.min(1740,Math.max(a+180,1440))}
function fineM(){let f=IT.fine==null?fineDef():IT.fine;const i=iniM();if(f<i+60)f=Math.min(1740,i+60);return f}
function partenza(){const pt=IT.part||{tipo:"gps"};
  if(pt.tipo!=="gps"&&!domani()){const ult=IT.ultima&&IT.ultima.g===dataLogica()?IT.ultima:null;const via=IT.ini!=null?adesso()>IT.ini+15:!!ult;
    if(via&&io)return{id:"io",lat:io.lat,lng:io.lng,nome:"Da dove sei",q:io.lat.toFixed(5)+","+io.lng.toFixed(5),gps:true};
    if(via&&ult)return{id:"ult",lat:ult.lat,lng:ult.lng,nome:ult.nome,q:ult.q}}
  if(pt.tipo==="gps"&&io)return{id:"io",lat:io.lat,lng:io.lng,nome:"Da dove sei",q:io.lat.toFixed(5)+","+io.lng.toFixed(5),gps:true};
  if(pt.tipo==="coord"&&pt.lat!=null)return{id:"coord",lat:pt.lat,lng:pt.lng,nome:pt.nome||"Punto scelto",q:pt.lat.toFixed(5)+","+pt.lng.toFixed(5)};
  if(pt.tipo==="punto"){const p=P.find(x=>x.id===pt.id);if(p)return{lat:p.lat,lng:p.lng,nome:p.nome,q:p.gm,id:p.id}}
  return{id:"hotel",lat:STAY.lat,lng:STAY.lng,nome:"Hotel",q:STAY.q,hotel:true}}
const PLAN=window.AtlantisPlanning;
function planner(){return PLAN.createPlanner({travel:viaggio,endpoints:(p,prev)=>{const e=estremi(p,prev);return{entrance:e.ent,exit:e.usc}},openIntervals:hx,visitMinutes:durP,listedMinutes:p=>p.dur,value:valore,maxStops:capTappe(),pace:prof().ritmo,stay:STAY,sideOf:lato,preferredIntervals:p=>(p.pref||[]).map(([a,b])=>[hm2m(a),hm2m(b)]),isFood:p=>p.cat==="cibo",isMeal:p=>p.cat==="cibo"||!!p.pasto})}
function giornoLegacy(sim){return{sim,out:sim.stops.map(s=>s.reason?{p:s.place,v:s.leg,arr:s.arrival,ko:PLAN.reasonText(s.reason),da:s.from}:{p:s.place,v:s.leg,arr:s.arrival,ini:s.start,fine:s.end,w:s.wait,ent:s.entrance,usc:s.exit,da:s.from,parti:s.leaves}),pen:sim.penalty,fineT:sim.end,rit:sim.back?{v:sim.back.leg,arr:sim.back.arrival,da:sim.back.from,parti:sim.back.leaves}:null,costo:sim.cost}}
function simula(S,ord,ini,fine,ritorno){return giornoLegacy(planner().simulate(S,ord,ini,fine,ritorno))}
function costoSim(S,sm){return planner().cost(S,sm.sim)}
function costruisci(S,cand,ini,fine,rit,seme){const r=planner().build(S,cand,ini,fine,rit,seme);const scarto=new Map();for(const[p,reason]of r.leftOut)scarto.set(p,PLAN.reasonText(reason));return{ord:r.order,sm:giornoLegacy(r.simulation),scarto}}
function motivoFuori(S,p,ini,fine){return PLAN.reasonText(planner().reasonLeftOut(S,p,ini,fine))}
function daL(t){t=String(t||"");return/^la /i.test(t)?"dalla "+t.slice(3):/^il /i.test(t)?"dal "+t.slice(3):"da "+t}
function lato(p){return traghetto(p)?"c":sponda(p)}
function valore(p){let v=(p.v||1)*wCat(catOf(p));const c=prof().cibo;if(c==="street"&&p.cibo==="street")v*=1.3;if(c==="lusso"&&p.cibo==="treat")v*=1.3;return v}
let SEME=null;
function istantanea(){return{it:JSON.stringify(IT),seme:SEME}}
function ripristina(m){IT=JSON.parse(m.it);SEME=m.seme}
function pianifica(){const S=partenza();const ini=iniM(),fine=fineM();const sel=selezionati().filter(p=>p.id!==S.id);
  const fin=IT.ritorno?STAY:null;
  const geo=o=>{let t=0,pr=S;for(const p of o){t+=viaggio(pr,p).min;pr=p}if(fin)t+=viaggio(pr,fin).min;return t};
  const durata=o=>geo(o)+o.reduce((s,p)=>s+p.dur,0);
  let fuori=[],rest=[];
  for(const p of sel){const ap=hx(p).some(([a,c])=>a<fine&&c>ini+20);if(ap)rest.push(p);else fuori.push({p,chiuso:true,ko:p.h.length?"chiuso in questo orario ("+p.h.map(([a,c])=>a.replace(/^0/,"")+"-"+m2hm(hm2m(c))).join(", ")+")":"chiuso oggi"})}
  if(IT.manuale){const esc0=IT.manEsclusi||[];const ordM=IT.manuale.map(id=>rest.find(p=>p.id===id)).filter(Boolean).concat(rest.filter(p=>!IT.manuale.includes(p.id)&&!esc0.includes(p.id)));
    const escl=rest.filter(p=>esc0.includes(p.id)&&!IT.manuale.includes(p.id));
    let ordOk=ordM,sm=simula(S,ordM,ini,fine,IT.ritorno);
    // se il giro fatto a mano sfora: esce la tappa di valore più basso (non quella appena spostata); se è un problema di orario, esce quella
    for(let k=0;k<20&&sm.out.some(x=>x.ko);k++){const ko=sm.out.find(x=>x.ko);let via=ko.p;
      if(/orario che hai scelto|non torni in hotel/.test(ko.ko)){const cc=ordOk.filter(p=>p.id!==IT.mosso);if(cc.length)via=cc.reduce((a,b)=>valore(b)<valore(a)||(valore(b)===valore(a)&&ordOk.indexOf(b)>ordOk.indexOf(a))?b:a)}
      fuori.push({p:via,ko:via===ko.p?ko.ko:"il tempo non basta"});ordOk=ordOk.filter(p=>p!==via);sm=simula(S,ordOk,ini,fine,IT.ritorno)}
    for(const p of escl){let ci=false;for(let i=0;i<=ordOk.length&&!ci;i++){const s1=simula(S,ordOk.slice(0,i).concat([p],ordOk.slice(i)),ini,fine,IT.ritorno);if(!s1.pen)ci=true}
      fuori.push({p,ko:ci?"":motivoFuori(S,p,ini,fine),man:true,ci})}
    return{S,ini,fine,man:true,...sm,fuori}}
  const kS=[domani()&&IT.giorno?IT.giorno:dataLogica(),IT.ini,IT.fine,IT.part&&IT.part.tipo,IT.ritorno].join("|");
  const seme=SEME&&SEME.k===kS&&km(SEME,S)<1.5?SEME.ids:null;
  const C=costruisci(S,rest,ini,fine,IT.ritorno,seme);SEME={k:kS,ids:C.ord.map(p=>p.id),lat:S.lat,lng:S.lng};
  for(const [p,why] of C.scarto)fuori.push({p,ko:/orario che hai scelto|non torni in hotel/.test(why)?"il tempo non basta":why});
  return{S,ini,fine,man:false,...C.sm,fuori}}
// con l'ordine manuale attivo, un posto aggiunto va dove costa meno
function inserisciMeglio(p){const pl=piano();if(!pl)return;const ids=pl.out.filter(x=>!x.ko).map(x=>x.p.id).filter(id=>id!==p.id);const S=partenza();
  let best=null,bc=1e18;for(let i=0;i<=ids.length;i++){const prova=ids.slice(0,i).concat([p.id],ids.slice(i));const ord=prova.map(id=>P.find(x=>x.id===id)).filter(Boolean);const s=simula(S,ord,iniM(),fineM(),IT.ritorno);const c=s.pen*1e6+costoSim(S,s);if(c<bc){bc=c;best=prova}}
  if(best)IT.manuale=best}
// la prossima tappa: la prima del giro; "Sei qui" se sei entro 100 m
function arrivo(nx,v){const pl=piano();return nx.tardi?nx.x.arr:pl&&pl.S.gps&&pl.out.find(x=>!x.ko)===nx.x?nx.x.arr:adesso()+v.min}
function proxTxt(nx){const v=viaggio(origine(),nx.x.ent||nx.p);const pl=piano();
  if(nx.tardi)return"Il giro parte alle "+m2hm(pl.ini)+": arrivo verso le "+m2hm(nx.x.arr);
  return fmtMin(v.min)+" "+mezzo(origine(),nx.x.ent||nx.p,v).t+" "+daTxt()+", arrivo verso le "+m2hm(arrivo(nx,v))}
function prossima(pl){const ok=pl.out.filter(x=>!x.ko);if(!ok.length)return null;const x=ok[0];const qui=!!io&&!domani()&&adesso()>=pl.ini-15&&km(io,x.ent||x.p)<.1;return{x,p:x.p,qui,tardi:!domani()&&pl.ini>adesso()+15}}
function fatto(id){dispatchEvent(new CustomEvent("atlantis:visit",{detail:{id,at:Date.now()}}));const prima=istantanea();{const p=P.find(x=>x.id===id),x=ultimoPiano&&ultimoPiano.out.find(y=>y.p.id===id&&!y.ko),u=(x&&x.usc)||p;if(u)IT.ultima={lat:u.lat,lng:u.lng,nome:p.nome,q:q(u),g:dataLogica()}}visti[id]=true;LSS(VK,visti);if(IT.manuale)IT.manuale=IT.manuale.filter(x=>x!==id);itiSalva();invalida();aggiornaPin();toast("Fatto: "+P.find(x=>x.id===id).nome,()=>{delete visti[id];LSS(VK,visti);ripristina(prima);itiSalva();invalida();aggiornaPin();aggiornaViste()});aggiornaViste()}
// al primo "Naviga" l'ordine si ferma: il GPS aggiorna orari e tempi, non l'ordine
function fissaOrdine(){const pl=piano();if(!pl||IT.manuale)return;IT.manuale=pl.out.filter(x=>!x.ko).map(x=>x.p.id);IT.manEsclusi=pl.fuori.map(f=>f.p.id);itiSalva();invalida();setTimeout(aggiornaViste,300)}
function navUrl(nx){const dest=nx.x.ent||nx.p;const v=viaggio(origine(),dest);
  return"https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(q(dest))+"&travelmode="+(v.w?"walking":"transit")+"&dir_action=navigate"}
// link di Google Maps a tratte: a piedi fino a 3 tappe intermedie (limite dei browser mobili), coi mezzi una tratta per spostamento;
// una traversata (luogo con "altro" capo) è una tappa, non un link
function linkGm(pl){const nodi=[{q:q(pl.S),nome:pl.S.gps?"la tua posizione":pl.S.nome,lat:pl.S.lat,lng:pl.S.lng,gps:pl.S.gps,hotel:pl.S.hotel}];
  pl.out.filter(x=>!x.ko).forEach(x=>{if(x.p.altro){nodi.push({q:q(x.ent),nome:x.p.nome+", "+x.ent.nome,lat:x.ent.lat,lng:x.ent.lng,w:x.v.w});nodi.push({q:q(x.usc),nome:x.usc.nome,lat:x.usc.lat,lng:x.usc.lng,salto:true})}
    else nodi.push({q:q(x.p),nome:x.p.nome,lat:x.p.lat,lng:x.p.lng,w:x.v.w})});
  if(pl.rit)nodi.push({q:q(STAY),nome:"Hotel",lat:STAY.lat,lng:STAY.lng,w:pl.rit.v.w});
  const tr=[];let i=0;
  while(i<nodi.length-1){const nx=nodi[i+1];if(nx.salto){i++;continue}
    if(!nx.w){tr.push({modo:"transit",n:[nodi[i],nx]});i++;continue}
    let j=i+1;while(j+1<nodi.length&&nodi[j+1].w&&!nodi[j+1].salto&&j-i<4)j++;tr.push({modo:"walking",n:nodi.slice(i,j+1)});i=j}
  return tr.map(t=>{const o=t.n[0],d=t.n[t.n.length-1],wp=t.n.slice(1,-1);
    const dom=domani();const vicino=io&&km(io,o)<.3;const senzaOrig=!dom&&(o.gps||vicino);
    let u="https://www.google.com/maps/dir/?api=1"+(senzaOrig?"":"&origin="+encodeURIComponent(o.q))+"&destination="+encodeURIComponent(d.q)+"&travelmode="+t.modo+(dom?"":"&dir_action=navigate");
    if(wp.length)u+="&waypoints="+encodeURIComponent(wp.map(x=>x.q).join("|"));
    return{u,modo:t.modo==="walking"?"a piedi":"coi mezzi",da:o.nome,a:d.nome,tappe:wp.length,anteprima:!senzaOrig,giro:t.n.map(x=>x.nome).join(" → ")}})}
const GRIP='<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.8"/><circle cx="15" cy="6" r="1.8"/><circle cx="9" cy="12" r="1.8"/><circle cx="15" cy="12" r="1.8"/><circle cx="9" cy="18" r="1.8"/><circle cx="15" cy="18" r="1.8"/></svg>';
// segmento di spostamento nella timeline
function segHtml(a,b,v,parti,key){const mz=mezzo(a,b,v,parti);const d=v.w?v.d*1.3:v.d;let pio="";
  if(v.w&&v.min>=10&&WX){const w=wxIn({...a,ar:"fuori"},Math.floor(parti/60)*60+offDom());const z=w&&problemi({...a,ar:"fuori"},w).find(z=>z.tipo==="temporale"||z.tipo==="pioggia");if(z)pio=wxHtml({lst:[{...z,nome:z.nome+" sul tratto a piedi",m:parti,w,alt:"Meglio coi mezzi o in taxi."}]},"s:"+(a.id||"p")+">"+(b.id||"h"))}
  return`<li class="sg${v.w?"":" mezzi"}" data-seg="${esc(key||"")}"><span class="ln"><i></i></span><span class="ic">${IC[mz.ic]}</span><span class="tx"><b>${fmtMin(v.min)}</b> ${esc(mz.t)} · ${v.w?"":"circa "}${kmTxt(d)}${pio}</span></li>`}
let impAperto=false,gmAperto=false;
function itiRender(fit){
  if(!P.length)return;controllaGiorno();
  invalida();const pl=piano();
  const i0=iniM(),f0=fineM();if(!rAttivo){$("#rIni").value=Math.max(300,Math.min(1740,Math.round(i0/15)*15));$("#rFine").value=f0}$("#tIni").textContent=m2hm(i0);$("#tFine").textContent=m2hm(f0);$("#tDom").hidden=!domani();if(impAperto)fill();
  document.querySelectorAll("#preset .chip").forEach(b=>b.classList.toggle("on",presetAttivo()===b.dataset.p));
  document.querySelectorAll("#partSeg button").forEach(b=>b.classList.toggle("on",(IT.part.tipo==="gps"?"gps":IT.part.tipo==="hotel"?"hotel":"altro")===b.dataset.part));
  $("#partAltro").hidden=!(IT.part.tipo==="punto"||IT.part.tipo==="coord"||IT.part.tipo==="altro");if(!$("#partAltro").hidden&&!$("#partSel").options.length)itiPartSel();
  $("#partInfo").textContent=IT.part.tipo==="gps"?(io?"Parto da dove sei (precisione circa "+Math.round(io.acc)+" m) e mi aggiorno quando ti muovi.":gpsNegato?"La posizione è bloccata: parto "+dallHotel()+".":"Non ho ancora la tua posizione: intanto parto "+dallHotel()+"."):(IT.part.tipo==="coord"&&IT.part.lat!=null)||IT.part.tipo==="punto"?"Parto da "+pl.S.nome+".":IT.part.tipo==="altro"?"Scegli un posto o incolla le coordinate. Intanto parto "+dallHotel()+".":"";
  $("#ritorno").checked=!!IT.ritorno;
  const partT=pl.S.gps?"da dove sei":IT.part.tipo==="gps"?dallHotel()+" (posizione non attiva)":pl.S.hotel?dallHotel():"da "+pl.S.nome;
  $("#iImpT").innerHTML=`<b>${domani()?"Domani ":""}${m2hm(i0)}-${m2hm(f0)}</b>, ${esc(partT)}${IT.ritorno?(STAY.giornata?", fine "+daL(STAY.nome).replace(/^da/,"a"):", fine in hotel"):""}`;
  $("#iImpBtn").classList.toggle("aperta",impAperto);$("#iImp").hidden=!impAperto;
  const ok=pl.out.filter(x=>!x.ko);
    // in cima: solo la prossima tappa con Naviga (niente riepiloghi o note del giorno)
  const nx=prossima(pl);let top="";
  if(nx&&!domani())top+=adviceHtml();
  const L1=ok.length?linkGm(pl):[];const numDi=new Map();ok.forEach((x,i)=>{[x.p,x.ent,x.usc].forEach(y=>{if(y&&y.nome&&!numDi.has(y.nome))numDi.set(y.nome,i+1)})});
  if(L1.length)top+=`<div class="gmrow"><a class="big giallo" data-nav href="${L1[0].u}" target="_blank" rel="noopener">${IC.mappa}<span>Apri in Google Maps</span></a></div>`+(L1.length>1?`<div class="tratte" style="margin-top:8px">${L1.map((l,k)=>{const nd=numDi.get(l.a)||(()=>{const i=ok.findIndex(x=>(x.ent&&x.ent!==x.p&&l.a.includes(x.ent.nome))||l.a.startsWith(x.p.nome.split(",")[0]));return i>=0?i+1:0})();const lab=nd?(l.tappe>0&&nd-l.tappe>=1?(nd-l.tappe)+"-"+nd:String(nd)):(/hotel/i.test(l.a)||l.a===STAY.nome)?"H":String(k+1);return`<a class="${k===0?"on":""}${lab.length>2?" lungo":""}" data-nav href="${l.u}" target="_blank" rel="noopener" aria-label="Tratta ${k+1}: ${esc(daL(l.da))} a ${esc(l.a)}, ${esc(l.modo)}">${lab}</a>`}).join("")}</div>`:"");
  if(!ok.length)top+=`<div class="nota0">Con questi orari non entra nessuna tappa: allarga l'orario o aggiungi posti dai Luoghi.</div>`;
  $("#iTop").innerHTML=top;
  $("#iRicalcola").hidden=!pl.man;
  // timeline
  let h=pl.S.gps?`<li class="tl-n ioS"><span class="np io2"></span><span><b>${m2hm(pl.ini)}</b> · Sei qui, a <b id="ioZ">${esc(zona().n)}</b><span class="iov" id="ioV">${esc(doveTxt(true))}</span></span></li>`:`<li class="tl-n"><span class="np">${pl.S.hotel?"H":"P"}</span><span><b>${m2hm(pl.ini)}</b> · Partenza ${esc(partT)}</span></li>`,n=0;
  const GR=posGrigi(pl);const rigaG=f=>{const m=motivo(f)||{ic:"orologio",t:"Non c'è tempo",d:""},p=f.p;
    return`<li class="tp gr" data-id="${p.id}"><div class="tcard"><span class="tnum">${IC.orologio}</span>${foto(p)}<button class="ti" data-apri="${p.id}"><div class="tn">${esc(p.nome)}</div><div class="tw why" data-why="${esc(m.d)}">${IC[m.ic]||""}<span>${esc(m.t)}</span></div></button><label class="tck"><input type="checkbox" checked data-tog="${p.id}" aria-label="Tieni in coda"></label>${f.chiuso?'<div class="drag" aria-hidden="true"></div>':`<div class="drag" data-drag aria-label="Trascina nel giro">${GRIP}</div>`}</div></li>`};
  const vis=new Set(pl.fuori.filter(f=>!f.chiuso&&f._c!=null).sort((a,b)=>a._c-b._c).slice(0,3));const nasc=pl.fuori.filter(f=>!vis.has(f)).length;
  const grigi=k=>(GR.get(k)||[]).filter(f=>GRtutti||vis.has(f)).map(rigaG).join("");
  h+=grigi(0);
  pl.out.forEach(x=>{const p=x.p;if(!x.ko)n++;
    if(!x.ko)h+=segHtml(x.da,x.ent||p,x.v,x.parti,p.id);
    const a=x.ko?null:alertTappa(p,x.ini,x.fine,true);const qui=!x.ko&&nx&&nx.p.id===p.id&&nx.qui;
    h+=`<li class="tp${x.ko?" ko":""}${qui?" qui":""}" data-id="${p.id}"><div class="tcard"><span class="tnum">${x.ko?"!":n}</span>${foto(p)}
     <button class="ti" data-apri="${p.id}"><div class="tora">${x.ko?"Non entra":m2hm(x.ini)+"-"+m2hm(x.fine)}${qui?" · sei qui":""}</div><div class="tn">${esc(p.nome)}</div>${x.w>5?`<div class="tw">Aspetti ${Math.round(x.w)} min: apre alle ${m2hm(x.ini)}</div>`:""}${p.altro&&!x.ko?`<div class="tw">Traversata da ${esc(x.ent.nome)} a ${esc(x.usc.nome)}${D.transit&&D.transit.crossingHint?", "+esc(D.transit.crossingHint):""}</div>`:""}${x.ko?`<div class="tw">${esc(x.ko)}</div>`:""}</button>
     <label class="tck"><input type="checkbox" checked data-tog="${p.id}" aria-label="Tieni nel giro"></label><div class="drag" data-drag aria-label="Trascina per spostare">${GRIP}</div>${wxHtml(a,"i:"+p.id)}</div></li>`;
    if(!x.ko&&n>0)h+=grigi(n)});
  if(nasc)h+=`<li class="grx"><button data-grx>${GRtutti?"Nascondi i posti fuori dal giro":"Altri "+nasc+" posti fuori dal giro"}</button></li>`;
  if(pl.rit){h+=segHtml(pl.rit.da,STAY,pl.rit.v,pl.rit.parti,"rit");h+=`<li class="tl-n tl-e"><span class="np">H</span><span><b>${m2hm(pl.rit.arr)}</b> · ${STAY.giornata?"Arrivo a "+esc(STAY.nome):"Rientro in hotel"}</span></li>`}
  else if(ok.length)h+=`<li class="tl-n tl-e"><span class="np" style="background:#555">F</span><span><b>${m2hm(pl.fineT)}</b> · Fine del giro</span></li>`;

  const rigaX=(p,cl,sub,btn,nodrag)=>`<li class="xr ${cl}" data-id="${p.id}"><div class="tcard">${foto(p)}<button class="ti" data-apri="${p.id}"><div class="tn">${esc(p.nome)}</div>${sub||""}</button>${btn}${nodrag?'<div class="drag" aria-hidden="true"></div>':`<div class="drag" data-drag aria-label="Trascina nel giro">${GRIP}</div>`}</div></li>`;

  $("#iTappe").innerHTML=h;
  const nt=$("#iNota");if(nt)nt.textContent=(pl.man?"Ordine scelto da te: trascina per cambiarlo.":"Ordine automatico per distanza, orari e gusti: trascina per cambiarlo.")+" Tempi stimati: a piedi fino a "+sogliaPiedi()+" minuti, poi mezzi. Orari da verificare su Google Maps.";
  itiMappa(pl,fit);aggiornaTabN();mettiDot();dispatchEvent(new Event("atlantis:itinerary"))}
// dove mettere nella timeline una tappa che non entra: il punto con la deviazione minore, dove il posto è aperto; le chiuse in fondo
let GRtutti=false;
$("#iTappe").addEventListener("click",e=>{if(e.target.closest("[data-grx]")){GRtutti=!GRtutti;itiRender(false)}});
document.addEventListener("click",e=>{const q=e.target.closest&&e.target.closest("p.dpq");if(q)q.classList.toggle("aperto")});
function posGrigi(pl){const ok=pl.out.filter(x=>!x.ko),slot=new Map(),add=(k,f)=>{if(!slot.has(k))slot.set(k,[]);slot.get(k).push(f)};
  for(const f of pl.fuori){if(f.chiuso||!f.p.lat){add(ok.length,f);continue}let bk=ok.length,bc=1e9;
    for(let k=0;k<=ok.length;k++){const a=k?(ok[k-1].usc||ok[k-1].p):pl.S,b=k<ok.length?(ok[k].ent||ok[k].p):(pl.rit?STAY:null),t=k?ok[k-1].fine:pl.ini;
      const va=viaggio(a,f.p).min;let c=va+(b?viaggio(f.p,b).min-viaggio(a,b).min:0);if(!hx(f.p).some(([o,cl])=>t+va>=o-30&&t+va<cl))c+=90;if(c<bc){bc=c;bk=k}}
    f._c=bc;add(bk,f)}
  return slot}
// motivo breve per cui una tappa resta in coda; il testo lungo si vede toccandolo
function motivo(f){if(f.man&&f.ci)return{ic:"piu",t:"Ci sta: trascinala nel giro",d:"C'è tempo per questa tappa: trascinala nel punto del giro in cui la vuoi."};const t=f.ko||"";const d=t?t.charAt(0).toUpperCase()+t.slice(1)+".":"";
  if(f.chiuso)return{ic:"chiuso",t:/chiuso oggi/.test(t)?"Chiuso oggi":"Chiuso a quest'ora",d};
  if(/^ritmo/.test(t))return{ic:"orologio",t:"Ritmo "+prof().ritmo,d:"Con il ritmo "+prof().ritmo+" il giro tiene al massimo "+capTappe()+" tappe: lo cambi nel Profilo."};
  if(/vicino alla chiusura/.test(t))return{ic:"orologio",t:"Chiude presto",d};
  const ap=t.match(/apre alle (\d+:\d+)/);if(ap)return{ic:"orologio",t:"Apre alle "+ap[1],d};
  if(/chius/.test(t))return{ic:"chiuso",t:"Chiuso quando arrivi",d};
  return{ic:"orologio",t:"Non c'è tempo",d}}
function aggiornaTabN(){const pl=piano();const n=pl?pl.out.filter(x=>!x.ko).length:0;$("#tabN").textContent=n;$("#tabN").hidden=!n}
function itiMappa(pl,fit){lIti.clearLayers();const pts=[[pl.S.lat,pl.S.lng]];
  if(!pl.S.gps)L.marker([pl.S.lat,pl.S.lng],{icon:L.divIcon({className:"",html:pl.S.hotel?'<div class="pin hotel">H</div>':'<div class="npin" style="background:#111;color:#fff;border-color:#fff">P</div>',iconSize:[28,28],iconAnchor:[14,14]})}).addTo(lIti);
  let prev=pl.S,n=0;
  pl.out.filter(x=>!x.ko).forEach(x=>{n++;const p=x.ent||x.p;const a=alertTappa(x.p,x.ini,x.fine,false);
    L.polyline([[prev.lat,prev.lng],[p.lat,p.lng]],{color:"#1e74ff",weight:5,opacity:.85,dashArray:x.v.w?null:"9 9"}).addTo(lIti);
    const mk=L.marker([p.lat,p.lng],{icon:L.divIcon({className:"",html:`<div class="npin" style="background:${catCol(x.p)};color:#fff;border-color:#fff">${n}${a&&a.lvl>=2?"<b></b>":""}</div>`,iconSize:[28,28],iconAnchor:[14,14]}),zIndexOffset:100+n}).addTo(lIti);
    mk.on("click",()=>apriDett(x.p.id));pts.push([p.lat,p.lng]);
    if(x.usc&&x.usc!==x.ent){L.polyline([[p.lat,p.lng],[x.usc.lat,x.usc.lng]],{color:"#1e74ff",weight:5,opacity:.9,dashArray:"2 8"}).addTo(lIti);pts.push([x.usc.lat,x.usc.lng])}
    prev=x.usc||p});
  if(pl.rit){L.polyline([[prev.lat,prev.lng],[STAY.lat,STAY.lng]],{color:"#1e74ff",weight:5,opacity:.8,dashArray:pl.rit.v.w?null:"10 8"}).addTo(lIti);
    if(!pl.S.hotel)L.marker([STAY.lat,STAY.lng],{icon:L.divIcon({className:"",html:'<div class="pin hotel">H</div>',iconSize:[30,30],iconAnchor:[15,15]})}).addTo(lIti).on("click",()=>apriDett("hotel"));pts.push([STAY.lat,STAY.lng])}
  if(fit&&tab==="iti")inquadra(pts,16)}
function metti(id,si){const p=P.find(x=>x.id===id);if(si){delete IT.off[id];if(!IT.sez.includes(p.s))IT.inc[id]=true}else{delete IT.inc[id];IT.off[id]=true;if(IT.manuale)IT.manuale=IT.manuale.filter(x=>x!==id)}}
$("#iTappe").addEventListener("change",e=>{const id=e.target.dataset.tog;if(!id)return;const p=P.find(x=>x.id===id);const prima=istantanea();metti(id,e.target.checked);itiSalva();invalida();
  if(!e.target.checked)toast("Tolto dall'itinerario: "+p.nome,()=>{ripristina(prima);itiSalva();invalida();aggiornaViste()});itiRender(false)});
$("#iTappe").addEventListener("click",e=>{const wy=e.target.closest("[data-why]");if(wy){if(wy.dataset.why&&!toastU)toast(wy.dataset.why);return}const ad=e.target.closest("[data-add]");if(ad){toggleCoda(ad.dataset.add);return}const a=e.target.closest("[data-apri]");if(a)apriDett(a.dataset.apri,true)});
$("#iTop").addEventListener("click",e=>{const f=e.target.closest("[data-fatto]");if(f){fatto(f.dataset.fatto);return}if(e.target.closest("[data-nav]")){fissaOrdine();return}const a=e.target.closest("[data-apri]");if(a)apriDett(a.dataset.apri,true)});
$("#iRicalcola").onclick=()=>{IT.manuale=null;IT.manEsclusi=null;itiSalva();itiRender(true)};
$("#iImpBtn").onclick=()=>{impAperto=!impAperto;itiRender(false);if(impAperto)requestAnimationFrame(fill)};
$("#ritorno").onchange=e=>{IT.ritorno=e.target.checked;itiSalva();itiRender(true)};
$("#partSeg").addEventListener("click",e=>{const b=e.target.closest("[data-part]");if(!b)return;const v=b.dataset.part;IT.manuale=null;
  if(v==="gps"){IT.part={tipo:"gps"};if(!io){gpsNegato=false;gpsOff();gpsOn(true)}}else if(v==="hotel")IT.part={tipo:"hotel"};else{IT.part={tipo:"altro"};itiPartSel()}
  itiSalva();itiRender(true)});
function itiPartSel(){const s=$("#partSel");s.innerHTML=`<option value="">Parti da un posto della lista...</option>`+tappeTutte().map(p=>`<option value="${p.id}">${esc(p.nome)}</option>`).join("");if(IT.part.tipo==="punto")s.value=IT.part.id;if(IT.part.testo)$("#partTxt").value=IT.part.testo}
$("#partSel").onchange=e=>{if(!e.target.value)return;IT.part={tipo:"punto",id:e.target.value};IT.manuale=null;itiSalva();itiRender(true)};
function leggiCoord(t){t=(t||"").trim();let m;
  if(/goo\.gl|maps\.app/.test(t))return{err:"I link brevi di Google Maps qui non si leggono. In Google Maps tieni premuto sul punto: in alto compaiono le coordinate, copiale e incollale qui."};
  for(const re of[/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,/@(-?\d+\.\d+),\s*(-?\d+\.\d+)/,/[?&](?:q|ll|query|destination|origin)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/,/^(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{2,3}\.\d+)$/])if(m=t.match(re))return{lat:+m[1],lng:+m[2]};
  return{err:"Non trovo le coordinate. Incolla un link lungo di Google Maps o due numeri tipo "+D.center.lat+", "+D.center.lng+"."}}
$("#partOk").onclick=()=>{const r=leggiCoord($("#partTxt").value);if(r.err){$("#partInfo").textContent=r.err;return}
  IT.part={tipo:"coord",lat:r.lat,lng:r.lng,nome:r.lat.toFixed(4)+", "+r.lng.toFixed(4),testo:$("#partTxt").value};IT.manuale=null;$("#partTxt").blur();itiSalva();itiRender(true)};
// selettore del tempo a doppio cursore
const PRESET=[["ora","Adesso"],["mattina","Mattina",540,780],["pome","Pomeriggio",840,1140],["sera","Sera",1080,1440],["giorno","Giornata",540,1380]];
$("#preset").innerHTML=PRESET.map(p=>`<button class="chip" data-p="${p[0]}">${p[1]}</button>`).join("");
function presetAttivo(){if(IT.ini==null)return"ora";const p=PRESET.find(p=>p[2]===IT.ini&&p[3]===IT.fine);return p?p[0]:""}
$("#preset").addEventListener("click",e=>{const b=e.target.closest("[data-p]");if(!b)return;const p=PRESET.find(x=>x[0]===b.dataset.p);
  if(p[0]==="ora"){IT.ini=null;IT.fine=null}else{IT.ini=p[2];IT.fine=p[3]}fissaGiorno();IT.manuale=null;itiSalva();itiRender(true)});
$("#tick").innerHTML=[[360,"6"],[720,"12"],[1080,"18"],[1440,"24"],[1680,"4"]].map(([m,t])=>`<span style="left:${(m-300)/1440*100}%">${t}</span>`).join("");
function fill(){const a=+$("#rIni").value,b=+$("#rFine").value;const f=$("#rFill");const W=$(".range").clientWidth-36;if(W<=0)return;f.style.left=(18+(a-300)/1440*W)+"px";f.style.width=Math.max(0,(b-a)/1440*W)+"px"}
let rT=null,rAttivo=false;
function rangeInput(chi){rAttivo=true;let a=+$("#rIni").value,b=+$("#rFine").value;
  if(b-a<60){if(chi==="i"){a=Math.min(a,1680);b=a+60;$("#rFine").value=b}else{b=Math.max(b,360);a=b-60;$("#rIni").value=a}}
  const ora=Math.ceil(adesso()/5)*5;
  IT.ini=(chi==="i"||IT.ini!=null)?a:IT.ini;if(chi==="i"&&Math.abs(a-ora)<15)IT.ini=null;IT.fine=b;IT.manuale=null;fissaGiorno();
  $("#tIni").textContent=m2hm(IT.ini==null?ora:a);$("#tFine").textContent=m2hm(b);$("#tDom").hidden=!domani();fill();
  clearTimeout(rT);rT=setTimeout(()=>{itiSalva();itiRender(false)},180)}
$("#rIni").addEventListener("input",()=>rangeInput("i"));$("#rFine").addEventListener("input",()=>rangeInput("f"));
$("#rIni").addEventListener("change",()=>{rAttivo=false;clearTimeout(rT);itiSalva();itiRender(true)});$("#rFine").addEventListener("change",()=>{rAttivo=false;clearTimeout(rT);itiSalva();itiRender(true)});
["pointerup","touchend","pointercancel"].forEach(ev=>$(".range").addEventListener(ev,()=>setTimeout(()=>{if(rAttivo){rAttivo=false;itiSalva();itiRender(false)}},250)));
$(".range").addEventListener("pointerdown",e=>{const r=$(".range").getBoundingClientRect();const W=r.width-36;const v=300+(e.clientX-r.left-18)/W*1440;
  const a=+$("#rIni").value,b=+$("#rFine").value;const ini=Math.abs(v-a)<=Math.abs(v-b);$("#rIni").style.zIndex=ini?3:2;$("#rFine").style.zIndex=ini?2:3},true);
// riordino trascinando la maniglia (col dito): il sheet va in alto, le righe si compattano, auto-scroll ai bordi
let dg=null,dgRaf=null;
$("#iTappe").addEventListener("pointerdown",e=>{const hd=e.target.closest("[data-drag]");if(!hd||!ultimoPiano)return;e.preventDefault();fermaInerzia();
  // il sheet va in alto e la lista si compatta: la riga trascinata viene rimessa sotto il dito con "off"
  const ol=$("#iTappe");const li=hd.closest("li");const y0el=li.getBoundingClientRect().top;
  if(shStato!=="alto")vai("alto",false);
  ol.classList.add("riordino");
  const lis=[...ol.querySelectorAll("li.tp")];
  // la lista si compatta: sposto la riga in modo che resti sotto il dito
  const off=y0el-li.getBoundingClientRect().top;
  dg={li,lis,off,da:lis.indexOf(li),a:lis.indexOf(li),y0:e.clientY,yl:e.clientY,mids:lis.map(x=>{const r=x.getBoundingClientRect();return r.top+r.height/2}),h:li.getBoundingClientRect().height+8,id:e.pointerId,s0:body.scrollTop};
  try{hd.setPointerCapture(e.pointerId)}catch(x){}li.classList.add("trascino");lis.forEach(x=>{if(x!==li)x.classList.add("sposta")});
  const loop=()=>{if(!dg)return;const br=body.getBoundingClientRect();const bot=Math.min(br.bottom,altoSchermo()-tbH())-20;
    if(dg.yl<br.top+60)body.scrollTop-=7;else if(dg.yl>bot-60)body.scrollTop+=7;dgPosiziona();dgRaf=requestAnimationFrame(loop)};
  dgRaf=requestAnimationFrame(loop)});
function dgPosiziona(){const dy=dg.yl-dg.y0+(body.scrollTop-dg.s0)+dg.off;dg.li.style.transform=`translateY(${dy}px)`;const cy=dg.mids[dg.da]+dy;
  let a=0;dg.mids.forEach((m,j)=>{if(j!==dg.da&&m<cy)a++});dg.a=a;
  dg.lis.forEach((x,j)=>{if(x===dg.li)return;let t=0;if(j>dg.da&&j<=a)t=-dg.h;else if(j<dg.da&&j>=a)t=dg.h;x.style.transform=t?`translateY(${t}px)`:""})}
addEventListener("pointermove",e=>{if(!dg||e.pointerId!==dg.id)return;e.preventDefault();dg.yl=e.clientY;dgPosiziona()},{passive:false});
function dgFine(e){if(!dg)return;if(e&&e.pointerId!==undefined&&e.pointerId!==dg.id)return;const{lis,da,a}=dg;dg=null;cancelAnimationFrame(dgRaf);$("#iTappe").classList.remove("riordino");
  if(a!==da){const ids=lis.map(x=>x.dataset.id);const gr=new Set(lis.filter(x=>x.classList.contains("gr")).map(x=>x.dataset.id));const [m]=ids.splice(da,1);ids.splice(a,0,m);
    const prima=istantanea();const pm=P.find(x=>x.id===m);const entra=gr.has(m);
    if(pm&&!inGiro(pm))metti(m,true);
    IT.manuale=ids.filter(id=>!gr.has(id)||id===m);IT.manEsclusi=[...gr].filter(id=>id!==m);IT.mosso=m;itiSalva();invalida();
    let msg=entra&&pm?"Nel giro: "+pm.nome:"";
    const pl2=piano();if(pm&&pl2&&!pl2.out.some(x=>!x.ko&&x.p.id===m)){const f=pl2.fuori.find(y=>y.p.id===m);const mo=f?motivo(f):null;msg=pm.nome+": "+(mo&&!f.ci?mo.t.toLowerCase():"non ci sta")+", resta in grigio"}
    if(msg)toast(msg,()=>{ripristina(prima);itiSalva();invalida();aggiornaViste()})}
  itiRender(false)}
addEventListener("pointerup",dgFine);addEventListener("pointercancel",dgFine);
$("#iTappe").addEventListener("touchmove",e=>{if(dg&&e.cancelable)e.preventDefault()},{passive:false});

// ===== il puntino "sei qui" nella timeline =====
// su una tappa se sei entro 120 m, altrimenti sul tratto più vicino (entro 500 m) all'altezza della frazione percorsa
function xy(p,o){return[(p.lng-o.lng)*111.32*Math.cos(o.lat*Math.PI/180),(p.lat-o.lat)*110.57]}
function doveSono(pl){if(!io||!pl||domani()||adesso()<pl.ini-15)return null;const ok=pl.out.filter(x=>!x.ko);
  const segD=(a,b)=>{const A=xy(a,io),B=xy(b,io);const dx=B[0]-A[0],dy=B[1]-A[1];const L2=dx*dx+dy*dy;let f=L2?-(A[0]*dx+A[1]*dy)/L2:0;f=Math.max(0,Math.min(1,f));return{f,d:Math.hypot(A[0]+f*dx,A[1]+f*dy)}};
  for(const x of ok){if(km(io,x.ent||x.p)<.12||(x.usc&&km(io,x.usc)<.12))return{t:"tappa",id:x.p.id};if(x.usc&&x.ent&&x.usc!==x.ent&&segD(x.ent,x.usc).d<.3)return{t:"tappa",id:x.p.id}}
  if(pl.S.gps)return{t:"start"};
  const segs=[];let prev=pl.S;ok.forEach(x=>{segs.push({a:prev,b:x.ent||x.p,k:x.p.id,t0:x.parti,t1:x.arr});prev=x.usc||x.ent||x.p});if(pl.rit)segs.push({a:prev,b:STAY,k:"rit",t0:pl.rit.parti,t1:pl.rit.arr});
  const T=adesso();let best=null;for(const sg of segs){const{f,d}=segD(sg.a,sg.b);if(d>=.5)continue;const fuoriOra=Math.max(0,(sg.t0||0)-T,T-(sg.t1||T));const c=d+fuoriOra/60*.5;if(!best||c<best.c)best={t:"seg",k:sg.k,f,d,c}}
  return best}
function mettiDot(){const ol=$("#iTappe");if(!ol||tab!=="iti"||dg)return;ol.querySelectorAll(".iodot,.ioq,li.iofar").forEach(x=>x.remove());ol.querySelectorAll("li.iohere").forEach(x=>x.classList.remove("iohere"));
  const z=$("#ioZ");if(z)z.textContent=zona().n;const vv=$("#ioV");if(vv)vv.textContent=doveTxt(true);if(io&&!domani())doveCerca();
  const pl=ultimoPiano;const d=doveSono(pl);if(d&&d.t==="start")return;
  if(d&&d.t==="tappa"){const li=[...ol.querySelectorAll("li.tp")].find(x=>x.dataset.id===d.id);if(li){li.classList.add("iohere");li.querySelector(".tcard").insertAdjacentHTML("beforeend",'<b class="iodot"></b>');const t=li.querySelector(".tora");if(t&&!/sei qui/.test(t.textContent))t.insertAdjacentHTML("beforeend",'<em class="ioq">Sei qui</em>')}return}
  if(d){const sg=[...ol.querySelectorAll("li.sg")].find(x=>x.dataset.seg===d.k);if(sg){sg.querySelector(".ln").insertAdjacentHTML("beforeend",`<b class="iodot" style="top:${(d.f*100).toFixed(1)}%"></b>`);sg.querySelector(".tx").insertAdjacentHTML("afterbegin",'<em class="ioq">Sei qui</em>')}return}
  // lontano dal giro (o giro non ancora iniziato): una riga in cima che dice dove sei
  if(!io||!pl||domani())return;const ok=pl.out.filter(x=>!x.ko);let b=null,bd=1e9;ok.forEach(x=>{const k=km(io,x.ent||x.p);if(k<bd){bd=k;b=x}});
  const sub=[doveTxt(false),b&&bd>=.3?kmTxt(bd)+" da "+b.p.nome:""].filter(Boolean).join(" · ");
  ol.insertAdjacentHTML("afterbegin",`<li class="tl-n iofar"><span class="np io2"></span><span>Sei a <b>${esc(zona().n)}</b><span class="iov">${esc(sub)}</span></span></li>`)}
// dove sei, in parole: via da Nominatim (al massimo una richiesta ogni 20 s, solo se ti sei mosso di 80 m) e posto del giro vicino
let DOVE=null,doveT=0;
function doveTxt(conVicino){if(!io)return"";const a=[];if(DOVE&&km(DOVE,io)<.12&&DOVE.t)a.push(DOVE.t);
  if(conVicino){let b=null,bd=1e9;for(const p of P){if(p.lat==null||p.altro)continue;const k=km(io,p);if(k<bd){bd=k;b=p}}
    if(b&&bd<.12)a.push("a "+b.nome);else if(b&&bd<.4)a.push("vicino a "+b.nome)}
  if(!a.length&&io.acc>150)a.push("posizione imprecisa (circa "+kmTxt(io.acc/1000)+")");
  return a.join(" · ")}
async function doveCerca(){if(!io||(DOVE&&km(DOVE,io)<.08))return;const t=Date.now();if(t-doveT<20000)return;doveT=t;const o={lat:io.lat,lng:io.lng};
  const j=await jget("https://nominatim.openstreetmap.org/reverse?lat="+o.lat.toFixed(5)+"&lon="+o.lng.toFixed(5)+"&format=jsonv2&zoom=17&accept-language=en",6000);
  if(!j||j.error)return;const ad=j.address||{};const via=ad.road||ad.pedestrian||ad.footway||ad.square||"";const nm=j.name&&j.name!==via&&j.name.length<40?j.name:"";
  DOVE={lat:o.lat,lng:o.lng,t:[nm,via].filter(Boolean).join(", ")||ad.quarter||ad.suburb||""};mettiDot.u=null;mettiDot()}

// ===== Luoghi: scorri una riga a destra per metterla nel giro, a sinistra per toglierla =====
let sw=null;
$("#lista").addEventListener("pointerdown",e=>{const r=e.target.closest(".riga");if(!r||e.target.closest(".qb")||e.button>0)return;const p=P.find(x=>x.id===r.dataset.id);if(!p||statoCoda(p)===null)return;
  sw={r,id:p.id,x:e.clientX,y:e.clientY,pid:e.pointerId,on:false,dx:0,dentro:statoCoda(p)==="giro"}});
addEventListener("pointermove",e=>{if(!sw||e.pointerId!==sw.pid)return;const dx=e.clientX-sw.x,dy=e.clientY-sw.y;
  if(!sw.on){if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){sw=null;return}if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy)*1.4)return;sw.on=true;sw.r.classList.remove("torna");try{sw.r.setPointerCapture(e.pointerId)}catch(x){}}
  let d=sw.dentro?Math.min(0,dx):Math.max(0,dx);d=Math.sign(d)*Math.min(Math.abs(d),140);sw.dx=d;
  sw.r.style.setProperty("--dx",d+"px");sw.r.classList.toggle("swa",d>0);sw.r.classList.toggle("swd",d<0);sw.r.classList.toggle("pronto",Math.abs(d)>=70)});
function swFine(e){if(!sw||(e&&e.pointerId!==sw.pid))return;const t=sw;sw=null;if(!t.on)return;body._noclick=performance.now();
  t.r.classList.add("torna");t.r.style.setProperty("--dx","0px");setTimeout(()=>t.r.classList.remove("swa","swd","pronto","torna"),220);
  if(Math.abs(t.dx)>=70)setTimeout(()=>{const p=P.find(x=>x.id===t.id);if(t.dx>0&&p&&statoCoda(p)==="coda")forzaNelGiro(p);else toggleCoda(t.id)},150)}
// un posto in coda che oggi non entra: lo metto nel giro dove costa meno (l'ordine diventa manuale)
function forzaNelGiro(p){const prima=istantanea();const pl=piano();if(!IT.manuale&&pl){IT.manuale=pl.out.filter(x=>!x.ko).map(x=>x.p.id);IT.manEsclusi=pl.fuori.map(f=>f.p.id)}
  if(IT.manEsclusi)IT.manEsclusi=IT.manEsclusi.filter(x=>x!==p.id);inserisciMeglio(p);itiSalva();invalida();
  toast(statoCoda(p)==="giro"?"Nel giro: "+p.nome:"Oggi non ci sta: "+p.nome,()=>{ripristina(prima);itiSalva();invalida();aggiornaViste()});aggiornaViste()}
addEventListener("pointerup",swFine);addEventListener("pointercancel",swFine);

// ===== aggiungere un posto: ricerca per nome (Photon, OpenStreetMap) o incolla da Google Maps =====
const MK="atlantis-miei:"+D.id;
const CATDEF={musei:{h:[["10:00","18:00"]],dur:75,ar:"dentro"},templi:{h:[["08:00","17:00"]],dur:30,ar:"misto"},panorami:{h:[["09:00","22:00"]],dur:40,ar:"fuori"},shopping:{h:[["10:00","22:00"]],dur:45,ar:"dentro"},svago:{h:[["11:00","23:00"]],dur:90,ar:"dentro"},cibo:{h:[["11:00","22:00"]],dur:60,ar:"dentro"},mercati:{h:[["10:00","20:00"]],dur:40,ar:"fuori"},cultura:{h:[["10:00","18:00"]],dur:60,ar:"misto"},natura:{h:[["07:00","19:00"]],dur:60,ar:"fuori"},notte:{h:[["18:00","26:00"]],dur:60,ar:"misto"},giri:{h:[["07:00","23:00"]],dur:40,ar:"misto"},altro:{h:[["09:00","21:00"]],dur:45,ar:"misto"}};
function salvaMiei(){LSS(MK,P.filter(p=>p.mio))}
function catDa(k,v,nome){k=k||"";v=v||"";
  if(k==="amenity"){if(/^(restaurant|fast_food|cafe|food_court|ice_cream|bbq)$/.test(v))return"cibo";if(/^(bar|pub|nightclub|biergarten)$/.test(v))return"notte";if(v==="marketplace")return"mercati";if(/^(place_of_worship|monastery|theatre|arts_centre)$/.test(v))return"cultura";if(v==="ferry_terminal")return"giri"}
  if(k==="shop")return/^(bakery|confectionery|pastry|tea|coffee|deli)$/.test(v)?"cibo":"mercati";
  if(k==="tourism"){if(/^(museum|gallery|artwork|attraction)$/.test(v))return"cultura";if(/^(viewpoint|picnic_site)$/.test(v))return"natura"}
  if(k==="historic"||k==="heritage")return"cultura";
  if(k==="leisure"&&/^(park|garden|nature_reserve|beach_resort)$/.test(v))return"natura";
  if(k==="natural")return"natura";
  if(k==="highway"&&/^(path|footway|track)$/.test(v))return"natura";
  if((k==="railway"&&/^(funicular|tram_stop)$/.test(v))||k==="aerialway")return"giri";
  const n=(nome||"").toLowerCase();
  if(/temple|monastery|nunnery|church|museum|heritage|mansion|ancestral|walled/.test(n))return"cultura";
  if(/market|bazaar/.test(n))return"mercati";
  if(/\bbar\b|\bpub\b|brewery|cocktail/.test(n))return"notte";
  if(/park|beach|trail|garden|island|bay\b/.test(n)&&!/station|school|car park/.test(n))return"natura";
  if(/restaurant|noodle|dim sum|dumpling|cafe|café|kitchen|tea house|bakery|congee|roast/.test(n))return"cibo";
  if(/ferry|tram|pier|cable car|funicular/.test(n))return"giri";
  return"altro"}
const OSMTIPO={restaurant:"Ristorante",fast_food:"Cibo veloce",cafe:"Caffè",food_court:"Food court",bar:"Bar",pub:"Pub",nightclub:"Locale",marketplace:"Mercato",place_of_worship:"Luogo di culto",museum:"Museo",gallery:"Galleria",attraction:"Attrazione",viewpoint:"Panorama",park:"Parco",garden:"Giardino",peak:"Cima",beach:"Spiaggia",ferry_terminal:"Molo dei traghetti",monastery:"Monastero",artwork:"Opera d'arte"};
let cercaTo=null,cercaN=0,cercaRis=[];
function giaC(x){return P.find(p=>p.tappa!==false&&((x.osm&&p.osm===x.osm)||(km(p,x)<.08&&(p.nome.toLowerCase()===String(x.nome).toLowerCase()||simile(p.nome,x.nome)>=.5))))}
function cercaRender(lst,msg){const r=$("#cercaR");r.hidden=false;cercaRis=lst||[];
  r.innerHTML=locHtml()+(msg?`<div class="cmsg">${esc(msg)}</div>`:"")+(cercaRis.length&&cercaLoc.length?`<div class="csez">Altri posti a ${esc(D.name)}</div>`:"")+cercaRis.map((x,i)=>{const g=giaC(x);
    return`<button class="cr" data-cr="${i}"><span class="cic" style="background:${CAT[x.cat][1]}">${IC[x.cat]}</span><span class="ct"><b>${esc(x.nome)}</b><small>${esc([kmTxt(km(origine(),x)),x.tipo,x.dove].filter(Boolean).join(" · "))}</small></span><span class="cadd">${g?IC.spunta:IC.piu}</span></button>`}).join("")}
function daPhoton(f){const pr=f.properties||{};const[lng,lat]=f.geometry.coordinates;const via=pr.street?(pr.housenumber?pr.housenumber+" ":"")+pr.street:"";const nome=pr.name||via;
  return{nome,lat,lng,cat:catDa(pr.osm_key,pr.osm_value,nome),tipo:OSMTIPO[pr.osm_value]||"",dove:[pr.street,(pr.district||pr.locality||"").replace(/ District$/,"")].filter(Boolean).join(", "),osm:pr.osm_type&&pr.osm_id?pr.osm_type+pr.osm_id:null,gm:[nome,nome!==via?via:"",pr.district].filter(Boolean).join(", ")}}
async function jget(u,ms){const ac=new AbortController();const to=setTimeout(()=>ac.abort(),ms||8000);try{const r=await fetch(u,{signal:ac.signal});if(!r.ok)return null;return await r.json()}catch(e){return null}finally{clearTimeout(to)}}
async function photon(q,pos){const o=pos||origine();
  const j=await jget("https://photon.komoot.io/api/?q="+encodeURIComponent(q)+"&limit=6&lang=en&lat="+o.lat.toFixed(4)+"&lon="+o.lng.toFixed(4)+"&bbox="+[D.bounds.west,D.bounds.south,D.bounds.east,D.bounds.north].join(","));if(!j)throw 0;
  const vis=new Set();return(j.features||[]).map(daPhoton).filter(x=>{const k=x.nome+Math.round(x.lat*1e3)+Math.round(x.lng*1e3);if(!x.nome||vis.has(k))return false;vis.add(k);return true})}
async function photonRev(lat,lng){const j=await jget("https://photon.komoot.io/reverse?lat="+lat+"&lon="+lng+"&lang=en&limit=6&radius=0.1");const fs=(j&&j.features)||[];
  const f=fs.find(f=>/^(tourism|amenity|historic|leisure|shop|natural|heritage)$/.test(f.properties.osm_key)&&f.properties.name&&!/school|centre for the elderly|clinic|office|bank|parking|toilet/i.test(f.properties.name));return f?daPhoton(f):null}
// testo incollato: coordinate dai link lunghi, nome da /maps/place/NOME/ o dalle righe di testo della condivisione
function leggiIncolla(t){const o={};
  for(const re of[/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,/@(-?\d+\.\d+),\s*(-?\d+\.\d+)/,/[?&](?:q|ll|query|destination|center)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/,/(?:^|\s)(-?\d{1,2}\.\d+)\s*,\s*(-?\d{2,3}\.\d+)(?=\s|$)/]){const m=t.match(re);if(m){o.lat=+m[1];o.lng=+m[2];break}}
  const pm=t.match(/\/maps\/place\/([^/@?\s]+)/);if(pm){try{o.nome=decodeURIComponent(pm[1].replace(/\+/g," "))}catch(e){}}
  const qm=t.match(/[?&](?:q|query)=([^&\s]+)/);if(!o.nome&&qm&&!/^-?\d/.test(qm[1])){try{o.nome=decodeURIComponent(qm[1].replace(/\+/g," "))}catch(e){}}
  o.righe=t.split(/\n/).map(x=>x.replace(/https?:\/\/\S+/g,"").trim()).filter(x=>x&&!/^-?\d{1,2}\.\d+\s*,\s*-?\d{2,3}\.\d+\s*$/.test(x));
  o.breve=/maps\.app\.goo\.gl|goo\.gl\/maps/.test(t);return o}
function cercaInput(){const t=$("#cercaT").value;$("#cercaX").hidden=!t;clearTimeout(cercaTo);const n=++cercaN;
  if(!t.trim()){$("#cercaR").hidden=true;$("#cercaR").innerHTML="";cercaRis=[];cercaLoc=[];return}
  if(/https?:\/\/|\n/.test(t)||/^\s*-?\d{1,2}\.\d+\s*,\s*-?\d{2,3}\.\d+\s*$/.test(t)){cercaLoc=[];incolla(t,n);return}
  cercaLoc=t.trim().length>=2?cercaLocale(t):[];
  if(t.trim().length<3){if(cercaLoc.length)cercaRender([],"");else{$("#cercaR").hidden=true;cercaRis=[]}return}
  cercaRender([],"");if(cercaLoc.filter(r=>r.s>=8).length>=3)return;
  cercaTo=setTimeout(async()=>{try{const l=(await photon(inInglese(t.trim()))).filter(x=>!giaC(x)||!cercaLoc.some(r=>r.p===giaC(x)));if(n===cercaN)cercaRender(l,l.length||cercaLoc.length?"":"Nessun posto trovato")}catch(e){if(n===cercaN)cercaRender([],cercaLoc.length?"":"Ricerca non disponibile: sei offline?")}},350)}
async function incolla(t,n){const x=leggiIncolla(t);const nome=x.nome||x.righe[0]||"";
  try{
    if(x.lat!=null){let base=null;
      if(nome){const l=await photon(nome,{lat:x.lat,lng:x.lng});base=l.find(r=>km(r,x)<.15)||null}
      if(!base&&nome){const rv=await photonRev(x.lat,x.lng);if(rv&&km(rv,x)<.08&&simile(rv.nome,nome)>=.5)base=rv}
      if(base)base={...base,lat:x.lat,lng:x.lng};
      else{const rv=nome?null:await photonRev(x.lat,x.lng);const vic=rv&&km(rv,x)<.06;
        base={nome:nome||(vic?rv.nome:"Posto scelto"),lat:x.lat,lng:x.lng,cat:vic?rv.cat:catDa("","",nome),tipo:vic?rv.tipo:"",dove:vic?rv.dove:"",osm:vic?rv.osm:null,gm:x.lat.toFixed(6)+","+x.lng.toFixed(6)}}
      if(n===cercaN)cercaRender([base]);return}
    if(nome){let l=await photon(nome);if(!l.length&&x.righe[1])l=await photon(x.righe.slice(0,2).join(" "));if(n===cercaN)cercaRender(l,l.length?"":"Non trovo: "+nome);return}
    if(n===cercaN)cercaRender([],x.breve?"Il link breve non si legge: scrivi il nome del posto":"Non trovo il posto in questo link")
  }catch(e){if(n===cercaN)cercaRender([],"Ricerca non disponibile: sei offline?")}}
function chiudiCerca(){setTimeout(renderZona,0);$("#cercaT").value="";$("#cercaX").hidden=true;$("#cercaR").hidden=true;$("#cercaR").innerHTML="";cercaRis=[];$("#cercaT").blur()}
function aggiungi(x){const g=giaC(x);
  if(g){chiudiCerca();if(g.h&&!visti[g.id]&&!inGiro(g))toggleCoda(g.id);else toast("È già nei luoghi: "+g.nome);return}
  const d0=CATDEF[x.cat]||CATDEF.altro;
  const p={id:"u"+(x.osm||Date.now().toString(36)),mio:true,s:"mio",cat:x.cat,nome:x.nome,lat:+(+x.lat).toFixed(6),lng:+(+x.lng).toFixed(6),gm:x.gm||x.nome,info:[x.tipo,x.dove].filter(Boolean).join(", ")||x.nome,h:d0.h,hStim:true,dur:d0.dur,ar:d0.ar,modo:"walking",osm:x.osm||null};
  if(P.some(q=>q.id===p.id))p.id+="-"+Date.now().toString(36);
  const prima=istantanea();P.push(p);salvaMiei();metti(p.id,true);if(IT.manuale)inserisciMeglio(p);itiSalva();invalida();
  disegnaPin();renderChips();chiudiCerca();aggiornaViste();
  {const st=statoCoda(p);toast((st==="giro"?"Aggiunto al giro: ":"Aggiunto, in coda: ")+p.nome,()=>{eliminaMio(p.id,true);ripristina(prima);itiSalva();invalida();aggiornaViste()})}
  arricchisci(p)}
function eliminaMio(id,zitto){const i=P.findIndex(p=>p.id===id&&p.mio);if(i<0)return;const p=P[i];const prima=istantanea();
  P.splice(i,1);salvaMiei();delete IT.inc[id];delete IT.off[id];if(IT.manuale)IT.manuale=IT.manuale.filter(x=>x!==id);itiSalva();invalida();
  if(dettId===id)chiudiDett();disegnaPin();renderChips();aggiornaViste();
  if(!zitto)toast("Eliminato: "+p.nome,()=>{P.push(p);salvaMiei();ripristina(prima);itiSalva();invalida();disegnaPin();renderChips();aggiornaViste()})}
// orari di OpenStreetMap per oggi (forme semplici: "Mo-Fr 10:00-20:00; Sa,Su 09:00-21:00", "24/7", "off"); altrimenti null
function orariOggi(t){try{t=String(t).trim();if(t==="24/7")return[["00:00","24:00"]];
  const GG=["Mo","Tu","We","Th","Fr","Sa","Su"];const wd=(new Date(dataLogica()+"T12:00:00Z").getUTCDay()+6)%7;const fm=v=>String(Math.floor(v/60)).padStart(2,"0")+":"+String(v%60).padStart(2,"0");
  let res=null,conGiorni=false;
  for(let r of t.split(";")){r=r.trim();if(!r)continue;const m=r.match(/^((?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?(?:\s*,\s*(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)*)?\s*(.*)$/);if(!m)return null;
    let vale=!m[1];if(m[1]&&m[1]!=="PH")conGiorni=true;if(m[1])for(const tok of m[1].split(/\s*,\s*/)){if(tok==="PH")continue;const[a,b]=tok.split("-");const ia=GG.indexOf(a),ib=b?GG.indexOf(b):ia;if(ia<=ib?(wd>=ia&&wd<=ib):(wd>=ia||wd<=ib))vale=true}
    if(!vale)continue;const z=m[2].trim();if(!z)continue;
    if(/^(off|closed)$/i.test(z)){res=[];continue}
    const iv=[];for(const k of z.split(/\s*,\s*/)){const q=k.match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})\+?$/);if(!q)return null;let a=+q[1]*60+ +q[2],b=+q[3]*60+ +q[4];if(b<=a)b+=1440;iv.push([fm(a),fm(b)])}
    res=iv}
  return res===null&&conGiorni?[]:res}catch(e){return null}}
function simile(a,b){const t=x=>new Set(String(x).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9 ]/g," ").split(/\s+/).filter(w=>w.length>2&&!/^(the|and|hong|kong)$/.test(w)));
  const A=t(a),B=t(b);if(!A.size||!B.size)return 0;let c=0;A.forEach(w=>{if(B.has(w))c++});return c/Math.max(A.size,B.size)}
// orari, Wikipedia e foto per un posto aggiunto: tag di OpenStreetMap (Nominatim), poi Wikidata o ricerca vicino su Wikipedia
async function arricchisci(p){let tags={};
  if(p.osm){const j=await jget("https://nominatim.openstreetmap.org/lookup?osm_ids="+encodeURIComponent(p.osm)+"&format=jsonv2&extratags=1&accept-language=en");const o=j&&j[0];if(o)tags=o.extratags||{}}
  if(!P.includes(p))return;
  const oh=tags.opening_hours?orariOggi(tags.opening_hours):null;if(oh){p.h=oh;p.hStim=false;delete _hx[p.id]}
  let w=null;
  if(tags.wikidata){const j=await jget("https://www.wikidata.org/w/api.php?action=wbgetentities&ids="+encodeURIComponent(tags.wikidata)+"&props=sitelinks&sitefilter=itwiki|enwiki&format=json&origin=*");const e=j&&j.entities&&j.entities[tags.wikidata];const sl=e&&e.sitelinks;if(sl){if(sl.itwiki)w={l:"it",t:sl.itwiki.title};else if(sl.enwiki)w={l:"en",t:sl.enwiki.title}}}
  if(!w&&tags.wikipedia){const m=String(tags.wikipedia).match(/^(it|en):(.+)$/);if(m)w={l:m[1],t:m[2]}}
  if(!w){const j=await jget("https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord="+p.lat+"|"+p.lng+"&gsradius=250&gslimit=10&format=json&origin=*");const l=(j&&j.query&&j.query.geosearch)||[];const b=l.map(x=>({x,s:simile(x.title,p.nome)})).sort((a,b)=>b.s-a.s)[0];if(b&&b.s>=.67)w={l:"en",t:b.x.title}}
  if(w){const j=await jget("https://"+w.l+".wikipedia.org/api/rest_v1/page/summary/"+encodeURIComponent(w.t.replace(/ /g,"_")));
    if(j&&j.extract&&j.type!=="disambiguation"){p.scheda=[{t:"In breve",p:paragrafi(j.extract)}];p.wiki=(j.content_urls&&j.content_urls.mobile&&j.content_urls.mobile.page)||"https://"+w.l+".wikipedia.org/wiki/"+encodeURIComponent(w.t.replace(/ /g,"_"));if(j.thumbnail&&j.thumbnail.source)p.img=j.thumbnail.source}}
  if(!P.includes(p))return;salvaMiei();invalida();disegnaPin();aggiornaViste()}
$("#cerca .ci").innerHTML=IC.cerca;$("#cercaX").innerHTML=IC.x;
$("#cercaT").addEventListener("input",cercaInput);
$("#cercaT").addEventListener("paste",e=>{const t=e.clipboardData&&e.clipboardData.getData("text");if(!t||!/\n|https?:\/\//.test(t))return;e.preventDefault();$("#cercaT").value=t.replace(/\s+/g," ").trim();$("#cercaX").hidden=false;clearTimeout(cercaTo);incolla(t,++cercaN)});
$("#cercaT").addEventListener("focus",()=>{setTimeout(renderZona,0);if(shStato!=="alto")vai("alto");setTimeout(()=>{const c=$("#cerca");if(c.offsetTop<body.scrollTop)body.scrollTop=Math.max(0,c.offsetTop-8)},50)});
$("#cercaT").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("#cercaT").blur()}});
$("#cercaX").onclick=chiudiCerca;
$("#cercaR").addEventListener("click",e=>{const lb=e.target.closest("[data-loc]");if(lb){$("#cercaT").blur();apriDett(lb.dataset.loc,true);return}const b=e.target.closest("[data-cr]");if(b){const x=cercaRis[+b.dataset.cr];if(x)aggiungi(x)}});

// ===== aggiornamenti =====
let ultimoQui=false;
function aggiornaTutto(primo){if(dg)return;invalida();renderZona();renderSugg();if(tab==="posti")renderLista();if(tab==="dett")renderDett();
  const pl=piano(),nx=pl&&prossima(pl),qui=!!(nx&&nx.qui);const cambioQui=qui!==ultimoQui;ultimoQui=qui;
  if((IT.part.tipo==="gps"&&(!ultimoGpsCalc||!io||km(ultimoGpsCalc,io)>.15))||cambioQui){ultimoGpsCalc=io?{lat:io.lat,lng:io.lng}:null;if(tab==="iti")itiRender(false)}
  aggiornaTabN();
  if(primo&&io&&tab==="posti"&&!dettId&&km(io,STAY)<25)inquadra([[io.lat,io.lng]],15)}
function orologio(){const t=oraLocale();$("#orologio").textContent="· "+t.hour+":"+t.minute}
setInterval(()=>{orologio();if(dg)return;invalida();renderZona();renderSugg();if(tab==="posti")renderLista();if(tab==="dett")renderDett();if(tab==="iti")itiRender(false)},60000);
$("#destNome").textContent=D.name;$("#zNome").textContent=D.name;
$("#fonti").innerHTML=D.sourcesHtml||"";
function ricarica(v){location.replace(location.pathname+"?_="+(v||Date.now())+location.hash)}
async function checkVer(){try{const r=await fetch("version.json?c="+Date.now(),{cache:"no-store"});if(!r.ok)return;const j=await r.json();const v=+j.v;if(!(v>VER))return;
  const k="ricaricato-"+v;if(sessionStorage.getItem(k)){$("#nuova").style.display="block";return}sessionStorage.setItem(k,"1");ricarica(v)}catch(e){}}
$("#nuova").onclick=()=>ricarica();
async function meteoAggiorna(forza){await caricaMeteo(forza);if(dg)return;renderZona();aggiornaViste()}
document.addEventListener("visibilitychange",()=>{if(!document.hidden){checkVer();orologio();renderZona();renderSugg();meteoAggiorna(false);caricaAvvisi()}});
checkVer();setInterval(checkVer,120000);setInterval(()=>{meteoAggiorna(true);caricaAvvisi()},30*60000);
// avvio
if(history.state&&history.state.dett)history.back();
$("#cercaT").addEventListener("blur",()=>setTimeout(renderZona,150));
orologio();renderZona();posiziona(altezze()[shStato],false);body.style.overflowY=shStato==="alto"?"auto":"hidden";
if(!prof().fatto)apriOnb(PROF&&PROF.passo||0);
  // who did the onboarding before the hotel question gets asked once, and only that
  else if(STAY.provvisorio&&!LSG("atlantis-stay-chiesto:"+D.id,false)){LSS("atlantis-stay-chiesto:"+D.id,true);apriOnb(DOM.findIndex(d=>d.stay)+1,true)}
(async()=>{
  try{P=window.ATLANTIS_PLACES.slice();P=P.concat(LSG(MK,[]).filter(p=>p&&p.id&&p.lat!=null&&!P.some(q=>q.id===p.id)))}catch(e){$("#sugg").innerHTML='<div class="st">Errore</div><button class="sn">Non riesco a caricare i posti: ricarica la pagina.</button>';return}
  if(filtro!=="tutte"&&!CAT[filtro])filtro="tutte";
  disegnaPin();renderChips();renderLista();
  const t0=LSG("atlantis6-tab","posti");setTab(t0==="iti"||VX[t0]?t0:"posti");if(VX[t0])VX[t0].render();
  posiziona(altezze()[shStato],false);
  if(tab==="iti")itiRender(true);else setTimeout(()=>{if(!io)vistaTutti()},50);
  meteoAggiorna(false);caricaAvvisi();
})();
// app installabile: service worker per l'uso offline (si aggiorna da solo a ogni versione)
if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).catch(()=>{});
$("#cercaT").addEventListener("input",()=>renderZona());
// ---- galleria foto a schermo intero: swipe, contatore, chiudi con X / trascinando giù / back, doppio tocco e pinch per lo zoom
function galFoto(p){const L=[];
  if(p.foto)L.push({url:`${D.images}${p.foto[0]}.jpg?v=${VER}`,autore:p.foto[1],licenza:p.foto[2],link:p.foto[3]});
  else if(p.img)L.push(p.imgCredit?{url:p.img,...p.imgCredit}:{url:p.img,autore:"",licenza:"",link:p.wiki||""});
  (p.galleria||[]).forEach(f=>{if(!L.some(x=>x.url===f.url))L.push(f)});
  return L}
function galN(p){return galFoto(p).length}
// per i posti aggiunti: foto libere della pagina Wikipedia (le immagini della pagina stanno quasi tutte su Commons)
const galCerca={};
async function galDaWiki(p){
  if(!p.mio||!p.wiki||p.galleria||galCerca[p.id])return;galCerca[p.id]=1;
  try{const m=p.wiki.match(/https:\/\/(\w+)(?:\.m)?\.wikipedia\.org\/wiki\/([^#?]+)/);if(!m)return;
    const u=`https://${m[1]}.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&generator=images&gimlimit=30&titles=${m[2]}&prop=imageinfo&iiprop=url|extmetadata|mime|size&iiurlwidth=1280`;
    const j=await (await fetch(u)).json();const L=[];
    for(const pg of (j.query&&j.query.pages)||[]){const ii=pg.imageinfo&&pg.imageinfo[0];if(!ii||ii.mime!=="image/jpeg"||ii.width<800)continue;
      const md=ii.extmetadata||{};const lic=(md.LicenseShortName&&md.LicenseShortName.value)||"";
      if(!/^(CC|Public domain|PD)/i.test(lic))continue;
      const txt=h=>{const d=document.createElement("div");d.innerHTML=h||"";return d.textContent.trim()};
      L.push({url:ii.thumburl||ii.url,autore:txt(md.Artist&&md.Artist.value).slice(0,60),licenza:lic,link:ii.descriptionurl,did:txt(md.ImageDescription&&md.ImageDescription.value).slice(0,90)})
      if(L.length>=6)break}
    p.galleria=L;salvaMiei();if(galOn&&galP===p)galRender(galI)}catch(e){delete galCerca[p.id]}}

let galP=null,galI=0,galOn=false,galHist=false,galZ=null;
const G=()=>$("#gal");
function apriGal(id,i){const p=P.find(x=>x.id===id);if(!p)return;const L=galFoto(p);if(!L.length&&!p.mio)return;
  galP=p;galOn=true;G().hidden=false;G().classList.remove("nascosto","zoom");G().style.setProperty("--ga",1);$("#galT").style.transform="";
  galRender(i||0);galDaWiki(p);
  try{history.pushState({gal:1,dett:history.state&&history.state.dett?1:undefined},"");galHist=true}catch(e){galHist=false}
  $("#galX").focus({preventScroll:true})}
function galRender(i){const L=galFoto(galP);const t=$("#galT");
  t.innerHTML=L.length?L.map((f,k)=>`<div class="gs" data-k="${k}"><div class="gw">…</div><img alt="${esc(f.did||galP.nome)}" draggable="false" ${f.url.startsWith("http")?'crossorigin="anonymous" referrerpolicy="no-referrer"':""} data-src="${esc(f.url)}"></div>`).join(""):`<div class="gs"><div class="gw">Nessuna foto</div></div>`;
  galI=Math.min(i,Math.max(0,L.length-1));t.scrollLeft=galI*t.clientWidth;galCarica();galDid()}
function galCarica(){$$("#galT .gs").forEach((s,k)=>{const im=s.querySelector("img");if(!im||im.src||Math.abs(k-galI)>1)return;
  im.onload=()=>{im.classList.add("ok");const w=s.querySelector(".gw");if(w)w.remove()};
  im.onerror=()=>{if(im.crossOrigin){im.removeAttribute("crossorigin");im.src=im.dataset.src+"";return}const w=s.querySelector(".gw");if(w)w.textContent="Foto non disponibile"};
  im.src=im.dataset.src})}
function galDid(){const L=galFoto(galP);const f=L[galI];
  $("#galN").textContent=L.length>1?`${galI+1} di ${L.length}`:"";
  $("#galF").innerHTML=`<b>${esc(galP.nome)}</b>`+(f?`${f.did?esc(f.did)+"<br>":""}<a href="${esc(f.link||"#")}" target="_blank" rel="noopener">${f.autore?"Foto "+esc(f.autore)+", ":""}${esc(f.licenza||"")}${f.licenza?", ":""}Wikimedia Commons</a>`:"")}
function chiudiGal(){if(!galOn)return;galOn=false;galZoom(null);G().hidden=true;$("#galT").innerHTML="";galP=null}
function galChiudiBack(){if(galHist&&history.state&&history.state.gal)history.back();else chiudiGal()}
window.addEventListener("popstate",e=>{if(galOn&&!(e.state&&e.state.gal)){galHist=false;chiudiGal()}});
document.addEventListener("keydown",e=>{if(!galOn)return;if(e.key==="Escape")galChiudiBack();
  else if(e.key==="ArrowRight"||e.key==="ArrowLeft"){const t=$("#galT");t.scrollTo({left:(galI+(e.key==="ArrowRight"?1:-1))*t.clientWidth,behavior:"smooth"})}});
// apertura: tocco su una foto con data-gal (lista, itinerario, scheda), prima degli altri gestori
document.addEventListener("click",e=>{const g=e.target.closest("[data-gal]");if(!g||e.target.closest("a"))return;e.preventDefault();e.stopPropagation();apriGal(g.dataset.gal,0)},true);

(function(){const t=$("#galT"),g=$("#gal");
  t.addEventListener("scroll",()=>{const k=Math.round(t.scrollLeft/Math.max(1,t.clientWidth));if(k!==galI&&galP){galI=k;galZoom(null);galCarica();galDid()}},{passive:true});
  $("#galX").onclick=e=>{e.stopPropagation();galChiudiBack()};
  // gesti: un dito verticale = trascina per chiudere; doppio tocco = zoom; due dita = pinch; da ingrandita un dito sposta
  let st=null,lastTap=0,tapT=null;
  const pts=new Map();
  const img=()=>{const s=$$("#galT .gs")[galI];return s&&s.querySelector("img.ok")};
  g.addEventListener("pointerdown",e=>{if(e.target.closest("button,a"))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pts.size===2&&img()){const [a,b]=[...pts.values()];const im=img();if(!galZ)galZoom({s:1,x:0,y:0},im);
      st={tipo:"pinch",d0:Math.hypot(a.x-b.x,a.y-b.y),s0:galZ.s,x0:galZ.x,y0:galZ.y,cx:(a.x+b.x)/2,cy:(a.y+b.y)/2};return}
    if(pts.size>1)return;
    st={tipo:"?",x:e.clientX,y:e.clientY,t:Date.now(),gx:galZ?galZ.x:0,gy:galZ?galZ.y:0}});
  g.addEventListener("pointermove",e=>{if(!pts.has(e.pointerId)||!st)return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(st.tipo==="pinch"&&pts.size===2){const [a,b]=[...pts.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);const s=Math.min(5,Math.max(1,st.s0*d/st.d0));
      // tiene fermo il punto fra le dita
      const k=s/st.s0;galZ.s=s;galZ.x=st.cx-(st.cx-st.x0)*k;galZ.y=st.cy-(st.cy-st.y0)*k;galApplica(true);return}
    const dx=e.clientX-st.x,dy=e.clientY-st.y;
    if(st.tipo==="?"){if(Math.hypot(dx,dy)<8)return;st.tipo=galZ?"pan":(Math.abs(dy)>Math.abs(dx)*1.2?"giu":"x")}
    if(st.tipo==="pan"){galZ.x=st.gx+dx;galZ.y=st.gy+dy;galApplica(true)}
    else if(st.tipo==="giu"){const y=Math.max(dy,-40);t.style.transform=`translateY(${y}px)`;g.style.setProperty("--ga",Math.max(.2,1-Math.abs(y)/400));g.classList.add("nascosto")}});
  const fine=e=>{if(!pts.has(e.pointerId))return;pts.delete(e.pointerId);if(!st)return;
    if(st.tipo==="pinch"){if(pts.size<2){if(galZ&&galZ.s<1.05)galZoom(null);else galApplica(false);st=null}return}
    if(pts.size)return;
    const dx=e.clientX-st.x,dy=e.clientY-st.y,dt=Date.now()-st.t;
    if(st.tipo==="giu"){t.style.transition="transform .2s";
      if(dy>110||(dy>40&&dy/dt>.5)){t.style.transform=`translateY(${innerHeight}px)`;g.style.setProperty("--ga",0);setTimeout(()=>{t.style.transition="";t.style.transform="";galChiudiBack()},180)}
      else{t.style.transform="";g.style.setProperty("--ga",1);g.classList.remove("nascosto");setTimeout(()=>t.style.transition="",220)}}
    else if(st.tipo==="pan")galApplica(false);
    else if(st.tipo==="?"&&dt<300&&e.type==="pointerup"){const now=Date.now();
      if(now-lastTap<300){clearTimeout(tapT);lastTap=0;const im=img();if(!im)return;
        if(galZ)galZoom(null);else{const s=2.5;galZoom({s:1,x:0,y:0},im);galZ.s=s;galZ.x=e.clientX*(1-s);galZ.y=e.clientY*(1-s);galApplica(false)}}
      else{lastTap=now;tapT=setTimeout(()=>g.classList.toggle("nascosto"),300)}}
    st=null};
  g.addEventListener("pointerup",fine);g.addEventListener("pointercancel",fine);
})();
// zoom: trasformazione in coordinate dello schermo applicata all'immagine (origine 0 0, rispetto al suo riquadro)
function galZoom(z,im){const old=$$("#galT img.z");old.forEach(i=>{i.classList.remove("z","mv");i.style.transform=""});
  if(!z){galZ=null;G().classList.remove("zoom");return}
  const r=im.getBoundingClientRect();galZ={s:z.s,x:0,y:0,im,ox:r.left,oy:r.top,w:r.width,h:r.height};im.classList.add("z");G().classList.add("zoom")}
function galApplica(mv){if(!galZ)return;const z=galZ;
  // limiti: l'immagine ingrandita non si stacca dai bordi dello schermo
  const W=innerWidth,H=innerHeight,w=z.w*z.s,h=z.h*z.s;
  const minX=w>W?W-w-z.ox*z.s:(W-w)/2-z.ox*z.s,maxX=w>W?-z.ox*z.s:(W-w)/2-z.ox*z.s;
  const minY=h>H?H-h-z.oy*z.s:(H-h)/2-z.oy*z.s,maxY=h>H?-z.oy*z.s:(H-h)/2-z.oy*z.s;
  if(!mv){z.x=Math.min(maxX,Math.max(minX,z.x));z.y=Math.min(maxY,Math.max(minY,z.y))}
  z.im.classList.toggle("mv",!!mv);
  // il punto (X,Y) dello schermo va in X*s+x: l'immagine ha origine nel suo angolo (ox,oy)
  const tx=z.x+z.ox*z.s-z.ox,ty=z.y+z.oy*z.s-z.oy;
  z.im.style.transform=`translate(${tx}px,${ty}px) scale(${z.s})`}

$("#galX").innerHTML=IC.x;
window.atlantis={
  plan:()=>piano(),places:()=>P,visited:()=>visti,position:()=>io,stay:()=>STAY,minute:()=>adesso(),date:()=>dataLogica(),isTomorrow:()=>domani(),
  markDone:id=>fatto(id),openPlace:id=>apriDett(id,true),toast:(text,undo)=>toast(text,undo),refresh:()=>{invalida();aggiornaViste()},
  applyRoute:id=>applicaPiano(id),openOnboarding:(step,only,city)=>apriOnb(step,only,city),icons:IC,categoryOf:p=>catOf(p),
  orderLocked:()=>!!IT.manuale,replanFromHere:()=>{IT.manuale=null;IT.manEsclusi=null;IT.part={tipo:"gps"};itiSalva();invalida();aggiornaViste()},
  map:()=>mappa,sheetTo:state=>vai(state),showTab:t=>{setTab(t);aggiornaViste()}
};
dispatchEvent(new Event("atlantis:ready"));
