// Only snapshots separately reviewed for independent provenance may be published.
// Prior API jobs carried forward sources, so sources alone do not authorize a snapshot.
const approved = new Set(['classic-daiquiri','cranberry-orange-spritz','vanilla-rice-krispies-treats']);
export const independentNutrition = (id, snapshot) => approved.has(id) &&
  snapshot?.provenance === 'independent' &&
  Array.isArray(snapshot.sources) && snapshot.sources.length > 0 &&
  snapshot.sources.every(source => typeof source.url === 'string' && /^https:\/\//i.test(source.url) && !/spoonacular/i.test(source.url + ' ' + source.name));
