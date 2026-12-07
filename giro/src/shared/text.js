export function normalize(text) {
  return String(text ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9㐀-鿿]+/g, " ").trim();
}

export function wordsOf(text) {
  return [...new Set(normalize(text).split(" ").filter(Boolean))];
}

export function levenshtein(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let rowMinimum = i;
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMinimum = Math.min(rowMinimum, current[j]);
    }
    if (rowMinimum > max) return max + 1;
    previous = current;
  }
  return previous[b.length];
}

export function nameSimilarity(a, b, ignoredWords = []) {
  const ignored = new Set(["the", "and", ...ignoredWords.map(normalize)]);
  const tokens = text => new Set(normalize(text).split(" ").filter(word => word.length > 2 && !ignored.has(word)));
  const left = tokens(a);
  const right = tokens(b);
  if (!left.size || !right.size) return 0;
  let shared = 0;
  for (const word of left) if (right.has(word)) shared++;
  return shared / Math.max(left.size, right.size);
}

export function firstSentence(text, maxLength = 150) {
  const match = String(text ?? "").match(/^.*?[.!?](\s|$)/);
  let sentence = (match ? match[0] : String(text ?? "")).trim();
  if (sentence.length > maxLength) sentence = `${sentence.slice(0, maxLength - 3).replace(/\s\S*$/, "")}...`;
  return sentence;
}

export function capitalize(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
}
