const HKO_KINDS = ["WTCSGNL", "WRAIN", "WTS", "WMSGNL", "WCOLD", "WHOT", "WL", "WTMW"];

const hko = {
  format: "json",
  read(json) {
    return Object.keys(json ?? {})
      .filter(kind => HKO_KINDS.includes(kind) && json[kind] && json[kind].actionCode !== "CANCEL")
      .map(kind => ({
        code: kind,
        name: json[kind].name || kind,
        severe: /TC8|TC9|TC10|WRAINR|WRAINB/.test(json[kind].code || ""),
        outdoorRisk: kind === "WTS" || kind === "WRAIN",
        thunder: kind === "WTS",
      }));
  },
};

const none = { format: "none", read: () => [] };

const FEEDS = Object.freeze({ hko, none });

export function warningFeed(name) {
  return FEEDS[name] ?? none;
}
