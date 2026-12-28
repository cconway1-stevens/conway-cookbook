export const normalizeLine = line => line.trim().replace(/\s+/g,' ');
export function servingCount(text) {
  const m=normalizeLine(String(text)).match(/^(?:serves )?(\d+(?:\.\d+)?)(?: (?:servings?|portions?))?$/i);
  const count=Number(m?.[1]);
  return Number.isFinite(count) && count>0 && count<=Number.MAX_SAFE_INTEGER ? count : null;
}
export function sameLines(lines,items) {
  return lines.length===items.length && lines.every((line,i)=>normalizeLine(line)===normalizeLine(items[i].line));
}
