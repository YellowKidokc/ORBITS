import index from "./atom-index.json";

export const atomRegistry = index.registry;
export const concepts = index.concepts;

const rules = Object.entries(index.senses).map(([id, sense]) => ({
  id,
  sense,
  // Python's Unicode word class is wider than JavaScript's ASCII \w.
  pattern: new RegExp(
    sense.pattern.replaceAll("\\w", "[\\p{L}\\p{N}_]"),
    "giu"
  ),
  exclude: sense.exclude ? new RegExp(sense.exclude, "i") : null,
  terms: new Map(Object.entries<string[]>(sense.terms)),
}));

export function lensCandidates(text: string) {
  const hidden = [
    ...text.matchAll(/\[\[[^\]\n|]+\||^\s*(?:field|witnesses)\s*:/gim),
  ];
  const matches = rules.flatMap(({ id, sense, pattern, exclude, terms }) =>
    [...text.matchAll(pattern)].flatMap(hit => {
      const start = hit.index;
      const quote = hit[0];
      if (
        exclude?.test(quote) ||
        hidden.some(m => m.index <= start && start < m.index + m[0].length)
      )
        return [];
      return [
        {
          atom_id: id,
          name: sense.name,
          lens_id: sense.lens,
          quote,
          start,
          end: start + quote.length,
          catalog_ids: terms.get(quote.toLowerCase()) ?? [],
          mode: "C",
          status: "REVIEW_REQUIRED",
        },
      ];
    })
  );
  matches.sort(
    (a, b) =>
      a.start - b.start ||
      (a.atom_id < b.atom_id ? -1 : a.atom_id > b.atom_id ? 1 : 0)
  );
  // Serialized offsets use code points so Python and browser readers agree.
  let offset = 0,
    points = 0;
  for (const match of matches) {
    points += Array.from(text.slice(offset, match.start)).length;
    offset = match.start;
    match.start = points;
    match.end = points + Array.from(match.quote).length;
  }
  return matches;
}

export function lensSuggestions(text: string) {
  const byId = new Map<
    string,
    { name: string; question: string; lens: string; words: Set<string> }
  >();
  for (const line of text.split("\n")) {
    if (line.startsWith("#")) continue;
    for (const hit of lensCandidates(line)) {
      const id = hit.atom_id as keyof typeof index.senses;
      if (!byId.has(id))
        byId.set(id, {
          name: hit.name,
          question: index.senses[id].question,
          lens: hit.lens_id,
          words: new Set(),
        });
      byId.get(id)!.words.add(hit.quote);
    }
  }
  return [...byId.entries()];
}
