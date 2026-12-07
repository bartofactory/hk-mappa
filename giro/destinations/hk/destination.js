// Destination pack: Hong Kong. The engine (index.html) knows nothing about the city: everything
// specific to it is here or in places.json. Times are logical minutes (the day starts at dayStartsAt).
window.ATLANTIS_DESTINATION = {
  id: "hk",
  name: "Hong Kong",
  timeZone: "Asia/Hong_Kong",
  center: { lat: 22.30, lng: 114.17, zoom: 12 },
  bounds: { south: 22.15, west: 113.82, north: 22.57, east: 114.45 },
  catalog: "destinations/hk/places.json",
  images: "destinations/hk/img/",

  // Which list a place starts in ("s" in places.json).
  sections: { stasera: "Stasera", citta: "Città", domani: "New Territories", alt: "Alternative" },
  categoryLabels: { giri: "Tram e barche" },
  onboarding: {
    mixedMobilityHint: "oltre i 20 minuti MTR o tram",
    treatHint: "pesce a Lei Yue Mun, SoHo",
    seen: ['starferry', 'tram', 'temple', 'ladies', 'wts', 'tstprom', 'lkf', 'taikwun', 'linheung'],
  },

  // Districts for "where am I": [name, lat, lng, area].
  areas: { I: "Hong Kong Island", K: "Kowloon", N: "New Territories", L: "Isole" },
  zones: [["Kennedy Town",22.2820,114.1285,"I"],["Sai Ying Pun",22.2860,114.1425,"I"],["Sheung Wan",22.2866,114.1505,"I"],["Central",22.2815,114.1580,"I"],["Mid-Levels",22.2775,114.1500,"I"],["The Peak",22.2710,114.1500,"I"],["Admiralty",22.2790,114.1650,"I"],["Wan Chai",22.2770,114.1730,"I"],["Causeway Bay",22.2800,114.1845,"I"],["Happy Valley",22.2690,114.1830,"I"],["North Point",22.2910,114.2000,"I"],["Quarry Bay",22.2860,114.2130,"I"],["Shau Kei Wan",22.2790,114.2290,"I"],["Chai Wan",22.2650,114.2380,"I"],["Shek O",22.2310,114.2510,"I"],["Pok Fu Lam",22.2600,114.1350,"I"],["Aberdeen",22.2480,114.1540,"I"],["Wong Chuk Hang",22.2480,114.1680,"I"],["Repulse Bay",22.2360,114.1970,"I"],["Stanley",22.2190,114.2110,"I"],["Tsim Sha Tsui",22.2980,114.1720,"K"],["Jordan",22.3050,114.1710,"K"],["Yau Ma Tei",22.3125,114.1705,"K"],["Mong Kok",22.3190,114.1700,"K"],["Prince Edward",22.3245,114.1685,"K"],["Tai Kok Tsui",22.3210,114.1610,"K"],["Sham Shui Po",22.3305,114.1625,"K"],["Cheung Sha Wan",22.3355,114.1560,"K"],["Mei Foo",22.3380,114.1390,"K"],["Ho Man Tin",22.3130,114.1820,"K"],["Hung Hom",22.3030,114.1850,"K"],["To Kwa Wan",22.3170,114.1900,"K"],["Kowloon City",22.3280,114.1910,"K"],["Kowloon Tong",22.3370,114.1760,"K"],["Wong Tai Sin",22.3420,114.1950,"K"],["Diamond Hill",22.3400,114.2010,"K"],["Kwun Tong",22.3120,114.2250,"K"],["Lei Yue Mun",22.2830,114.2380,"K"],["Kai Tak",22.3060,114.2000,"K"],["West Kowloon",22.3020,114.1590,"K"],["Tsuen Wan",22.3710,114.1140,"N"],["Kwai Chung",22.3600,114.1300,"N"],["Sha Tin",22.3820,114.1880,"N"],["Tai Po",22.4500,114.1680,"N"],["Sheung Shui",22.5010,114.1280,"N"],["San Tin",22.4990,114.0760,"N"],["Kam Tin",22.4400,114.0640,"N"],["Yuen Long",22.4450,114.0220,"N"],["Ping Shan",22.4460,114.0080,"N"],["Tin Shui Wai",22.4580,114.0040,"N"],["Tuen Mun",22.3910,113.9760,"N"],["Sai Kung",22.3810,114.2700,"N"],["Tung Chung",22.2890,113.9420,"L"],["Cheung Chau",22.2100,114.0280,"L"]],

  // The harbour: a walk can never cross it. South of the line is one side, north the other.
  // Each step is [from longitude, latitude of the line from there eastwards].
  divide: { steps: [[-180, 22.2905], [114.185, 22.2985], [114.225, 22.2815]], southSide: "i", northSide: "k" },

  transit: {
    defaultMode: { t: "MTR", ic: "mtr" },
    closed: { from: 1485, to: 1800, mode: { t: "taxi (MTR chiusa)", ic: "taxi" } },
    corridors: [{ mode: { t: "tram o MTR", ic: "tram" }, side: "i", south: 22.274, north: 22.292, west: 114.127, east: 114.229, maxKm: 3.5 }],
    mixedHint: "MTR o tram",
    lastServiceHint: "Gli ultimi MTR partono verso le 00:30.",
  },

  themedRoutes: [
    {id:"storia",t:"Giorno storico",ic:"cultura",ids:["chilin","wts","kwcp","palace","storia","tinhau","linheung","taikwun","bluehouse"],cat:["cultura"],ini:570,fine:1050},
    {id:"mercati",t:"Mercati e street food",ic:"mercati",ids:["uccelli","fayuen","sneakers","ladies","apliu","ssp","temple","hingkee","graham","seafood"],cat:["mercati","cibo"],ini:840,fine:1380},
    {id:"sera",t:"Sera in città",ic:"notte",ids:["ktown","tram","taikwun","pmq","soho","lkf","barsyp"],cat:["notte","giri","natura"],ini:990,fine:1500},
    {id:"kowloon",t:"Kowloon di sera",ic:"giri",ids:["starferry","tstprom","temple","hingkee","ladies","sneakers","fayuen"],cat:["giri","mercati","cibo"],ini:1020,fine:1410},
    {id:"central",t:"Central e Sheung Wan a piedi",ic:"piedi",ids:["linheung","seafood","graham","pmq","taikwun","hkpark","bluehouse","tram"],cat:["cultura","mercati","cibo"],ini:600,fine:1080},
    {id:"mare",t:"Mare e isole",ic:"nave",ids:["cheungchau","stanley","aberdeen","dragon","leiyuemun"],cat:["natura","giri"],ini:540,fine:1080},
    {id:"villaggi",t:"Villaggi murati",ic:"cultura",ids:["tang","tsui","kathing","taifutai","taiwingwah"],cat:["cultura","cibo"],ini:570,fine:1050,poco:false},
],

  weather: {
    points: { urb: [22.30, 114.17], sud: [22.22, 114.21], ntw: [22.45, 114.03], cc: [22.21, 114.03] },
    // The nearest point would put Aberdeen with the city: the south side has its own weather.
    pointOf(p) { if (p.lng < 114.09 && p.lat < 22.3) return "cc"; if (p.lat > 22.39) return "ntw"; if (p.lat < 22.262) return "sud"; return "urb"; },
    credit: "Open-Meteo e Osservatorio di Hong Kong",
    // Official warnings of the Hong Kong Observatory, translated to { code, name, severe }.
    warnings: {
      source: "Osservatorio di Hong Kong",
      url: "https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=warnsum&lang=en",
      read(json) {
        const kinds = ["WTCSGNL", "WRAIN", "WTS", "WMSGNL", "WCOLD", "WHOT", "WL", "WTMW"];
        return Object.keys(json || {}).filter(k => kinds.includes(k) && json[k] && json[k].actionCode !== "CANCEL")
          .map(k => ({
            code: k,
            name: json[k].name || k,
            severe: /TC8|TC9|TC10|WRAINR|WRAINB/.test(json[k].code || ""),
            outdoorRisk: k === "WTS" || k === "WRAIN",
            thunder: k === "WTS",
          }));
      },
      severeHint: "Traghetti, musei e parchi possono chiudere: controlla prima di andare.",
      sample: { WTS: { name: "Thunderstorm Warning", code: "WTS" }, WTCSGNL: { name: "Signal No. 8", code: "TC8NE" } },
    },
  },

  sourcesHtml: 'Orari da <a href="https://www.amo.gov.hk" target="_blank" rel="noopener">Antiquities and Monuments Office</a>, Time Out Hong Kong, Guida Michelin, Lonely Planet, Discover Hong Kong, SCMP. Possono cambiare: in caso di dubbio guarda Google Maps. Tempi stimati in linea d\'aria. Meteo <a href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo</a>, avvisi <a href="https://www.hko.gov.hk" target="_blank" rel="noopener">Hong Kong Observatory</a>. Mappe &copy; OpenStreetMap. Foto da Wikimedia Commons, autori e licenze sulle foto.',
};
