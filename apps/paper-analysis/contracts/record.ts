import { atomRegistry, lensCandidates, concepts } from "./atoms";
import type { OrbitsReport } from "./orbits";
import type { PaperReading } from "./paper";

export function splitSections(text: string, limit = 16000) {
  if (!Number.isInteger(limit) || limit < 2)
    throw Error("Invalid section limit");
  const parts: string[] = [];
  for (let block of text.split(/(?=^#{1,6}[ \t]+)/mu)) {
    while (block.length > limit) {
      let end = block.lastIndexOf("\n", limit - 1) + 1;
      if (!end) end = block.lastIndexOf(" ", limit - 1) + 1;
      if (!end) end = limit - Number(/[\uD800-\uDBFF]/.test(block[limit - 1]));
      parts.push(block.slice(0, end));
      block = block.slice(end);
    }
    if (block) parts.push(block);
  }
  // Fill each section up to the limit, so the reader sees headings beside their argument.
  const sections: string[] = [];
  for (const part of parts) {
    const last = sections.length - 1;
    if (last >= 0 && sections[last].length + part.length <= limit)
      sections[last] += part;
    else sections.push(part);
  }
  return sections;
}

export function verifyQuote(text: string, quote: string) {
  return quote.trim() && text.includes(quote) ? "exact" : "unresolved";
}

export async function hashSource(text: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text)
  );
  return Array.from(new Uint8Array(digest), x =>
    x.toString(16).padStart(2, "0")
  ).join("");
}

export async function makeRecord(reports: OrbitsReport[], paper?: PaperReading) {
  const first = reports[0];
  const text = reports.map(r => r.source.text).join("");
  const lines = text.split("\n");
  const heads = lines.flatMap((s, i) =>
    s.startsWith("#") ? [[i + 1, s]] : []
  );
  const tokens = (s: string) => s.match(/[\p{L}\p{N}_'’]+/gu) ?? [];
  const anchors = lines.flatMap((line, i) =>
    line.startsWith("#")
      ? []
      : tokens(line).map((word, j, a) => ({
          line: i + 1,
          w: j + 1,
          word,
          prev: a[j - 1] ?? "",
          next: a[j + 1] ?? "",
        }))
  );
  const rows = lines.flatMap((line, i) => {
    if (line.startsWith("#")) return [];
    let w = 1;
    return line.split(/(?<=[.!?])\s+(?=[A-Z"“(])/u).flatMap(sentence => {
      const count = tokens(sentence).length;
      if (!count) return [];
      const from = [i + 1, w];
      w += count;
      return [
        {
          id: first.run_id + ".L" + (i + 1) + "W" + from[1],
          from,
          to: [i + 1, w - 1],
          text: sentence,
          atom_candidates: lensCandidates(sentence),
          mode: "E",
        },
      ];
    });
  });
  const cases = reports.flatMap((r, i) =>
    r.claims.map(c => ({
      id: i + 1 + "." + c.id,
      claim: c.claim,
      mode: "G",
      status: "proposed",
      evaluation: "not_checked",
      standing: "Asserted",
      bridge: c.bridge ?? null,
      rival: c.rival ?? null,
      discriminator: c.discriminator ?? null,
      lens_atoms: c.lens_refs.map(key => concepts[`LENS.${key}`].id),
      support: c.source_support.map(s => ({
        atom_candidates:
          verifyQuote(r.source.text, s.quote) === "exact"
            ? lensCandidates(s.quote)
            : [],
        ...s,
        verification: verifyQuote(r.source.text, s.quote),
      })),
      tests: [{ kind: "kill-condition", label: c.kill_condition }],
    }))
  );
  const links = reports.flatMap((r, i) =>
    r.claims.flatMap(c =>
      c.dependencies.map(target => ({
        from: i + 1 + "." + c.id,
        to: i + 1 + "." + target,
        type: "Depends on",
        mode: "G",
        status: "proposed",
      }))
    )
  );
  return {
    schema: "orbits.record.v1",
    atom_registry: atomRegistry,
    event_atoms: reports.flatMap((r, i) =>
      r.events.map(event => ({
        section: i + 1,
        event_id: event.id,
        mode: "G",
        status: "proposed",
        state: concepts[`STATE.${event.state}`].id,
        gate: event.gate ? concepts[`GATE.${event.gate}`].id : null,
      }))
    ),
    run_id: first.run_id,
    source: { text, title: first.source.title },
    reference_points: {
      title: first.source.title,
      doc_id: first.run_id,
      first_heading: heads[0] ?? null,
      last_heading: heads.at(-1) ?? null,
      sha256: await hashSource(text),
    },
    anchors,
    rows,
    cases,
    links,
    grades: [],
    reviews: [],
    reports,
    ...(paper ? { paper } : {}),
  };
}
