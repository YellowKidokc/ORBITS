(() => {
  const atlas = "ATLAS_DIGEST",
    prefix = "orbits.trail." + atlas + ".";
  const legacy = DATA.changes.map((c, i) => ({
    ...c,
    id: prefix + "original-" + i,
    map: "spine",
  }));
  const entries = new Map(
    JSON.parse($("saved-trail").textContent).map((e) => [e.id, e]),
  );
  const reviews = /*PYTHON_REPORT*/{};
  function auditDetails(e) {
    const review = reviews[e.id];
    if (!review || review.was !== e.was || review.now !== e.now ||
        review.at !== e.at || review.map !== e.map) return "";
    const rows = review.edits.filter(t=>t.text.trim()).map(t=>
      `<li>${esc(t.op)} <b>${esc(t.text)}</b> · ${t.start}–${t.end}</li>`);
    const result = review.assessment;
    return `<details><summary>Python · ${rows.length} word or punctuation edits</summary>
      <small>${e.id.startsWith(prefix+"original-")?"Recorded summaries":"Recorded wording"} · character offsets start at zero. Whitespace is included in the audit file.</small>
      <ul>${rows.join("")}</ul></details>
      ${result ? `<details><summary>Reverse reconstruction · ${esc(result.python.outcome)}</summary>
      <p>Independent review · ${esc(result.comparison)}</p>
      <pre class="copy">${esc(JSON.stringify(result,null,2))}</pre></details>` : ""}`;
  }
  let error = "";
  function sync() {
    try {
      for (const key of Object.keys(localStorage).filter((k) =>
        k.startsWith(prefix),
      )) {
        const e = JSON.parse(localStorage.getItem(key));
        if (e?.id === key && DATA.datasets[e.map]) entries.set(key, e);
      }
    } catch {
      error = "Browser storage unavailable. Keep a downloaded copy.";
    }
    const local = [...entries.values()].sort((a, b) =>
      a.date.localeCompare(b.date),
    );
    DATA.changes = [...legacy, ...local].filter((e) => e.map === "spine");
    return [...legacy, ...local];
  }
  const target = (map, at) => "atlas:" + atlas + ":" + map + ":" + at;
  const name = (map, at) =>
    (map === "spine" && DATA.names[at]) ||
    DATA.datasets[map].nodes.find((n) => n.id === at)?.title ||
    at;
  const current = () => ({
    map: state.dataset,
    at: (state.dataset === "spine" && line) || state.selected,
  });
  const historyFor = (t) =>
    sync().filter((e) => e.map === t.map && e.at === t.at);
  const original = (t) =>
    t.map === "spine" && edgeOf(t.at)
      ? edgeOf(t.at).line.move
      : DATA.datasets[t.map].nodes.find((n) => n.id === t.at)?.claim ||
        name(t.map, t.at);
  // Preserve every character, including punctuation and whitespace. Positions are
  // zero-based UTF-16 ranges so a selection round-trips through textarea APIs.
  function diff(before, after) {
    const tokens = (s) =>
      Array.from(s.matchAll(/[\p{L}\p{M}\p{N}_'’]+|\s+|./gu), (m) => ({
        text: m[0],
        start: m.index,
        end: m.index + m[0].length,
      }));
    const a = tokens(before),
      b = tokens(after),
      out = [];
    let i = 0,
      j = 0,
      m = a.length,
      n = b.length;
    while (i < m && j < n && a[i].text === b[j].text) {
      i++;
      j++;
    }
    while (i < m && j < n && a[m - 1].text === b[n - 1].text) {
      m--;
      n--;
    }
    // Bound memory on long passages by comparing windows.
    while (i < m || j < n) {
      if (i < m && j < n && a[i].text === b[j].text) {
        i++;
        j++;
        continue;
      }
      const x = Math.min(128, m - i),
        y = Math.min(128, n - j);
      const d = Array.from({ length: x + 1 }, () => new Uint16Array(y + 1));
      for (let p = x - 1; p >= 0; p--)
        for (let q = y - 1; q >= 0; q--)
          d[p][q] =
            a[i + p].text === b[j + q].text
              ? 1 + d[p + 1][q + 1]
              : Math.max(d[p + 1][q], d[p][q + 1]);
      let p = 0,
        q = 0;
      while (p < x || q < y) {
        if (p < x && q < y && a[i + p].text === b[j + q].text) break;
        if (q === y || (p < x && d[p + 1][q] >= d[p][q + 1]))
          out.push({ op: "removed", ...a[i + p++] });
        else out.push({ op: "added", ...b[j + q++] });
      }
      i += p;
      j += q;
    }
    return out;
  }
  function graph() {
    const nodes = new Map(),
      edges = [];
    function node(id, type, data) {
      nodes.set(id, { ...data, id, type });
      return id;
    }
    function link(source, kind, tar) {
      edges.push({ source, kind, target: tar });
    }
    for (const [map, d] of Object.entries(DATA.datasets)) {
      for (const n of d.nodes)
        node(target(map, n.id), "claim", {
          map,
          at: n.id,
          title: n.title,
          claim: n.claim,
        });
      for (const e of d.edges) {
        const a = target(map, e.source),
          b = target(map, e.target);
        link(a, e.kind || "connects", b);
        if (map === "spine") {
          const id = node(target(map, e.line.key), "inference", {
            map,
            at: e.line.key,
            ...e.line,
          });
          link(id, "from", a);
          link(id, "to", b);
        }
      }
    }
    for (const e of sync()) {
      node(e.id, "event", e);
      link(e.id, "records", target(e.map, e.at));
      if (e.previous) link(e.id, "follows", e.previous);
      if (e.about) link(e.id, "reviews", e.about);
      if (e.source)
        link(
          e.id,
          "cites",
          node("source:" + e.source, "source", { title: e.source }),
        );
      if (e.focus)
        link(e.id, "marks", node(e.id + "/focus", "selection", e.focus));
      diff(e.was, e.now).forEach((t, i) =>
        link(
          e.id,
          t.op,
          node(e.id + "/" + i, "token", {
            ...t,
            substantial: e.flagged?.includes(i) ?? false,
          }),
        ),
      );
      if (e.value)
        link(
          e.id,
          "measured",
          node(e.id + "/measurement", "measurement", {
            value: e.value,
            unit: e.unit,
            method: e.method,
          }),
        );
    }
    save(
      JSON.stringify({
        schema: "orbits.atlas.trail.v1",
        atlas,
        nodes: [...nodes.values()],
        edges,
      }),
      "Atlas-graph.json",
      "application/json",
    );
  }
  document.body.insertAdjacentHTML(
    "beforeend",
    '<dialog id="trail" aria-labelledby="trailTitle"><div class="dialoghead"><h3 id="trailTitle"></h3><button id="dismiss">Close ×</button></div><div class="body" id="trailBody"></div></dialog>',
  );
  const modal = $("trail"),
    body = $("trailBody");
  $("dismiss").onclick = () => modal.close();
  function open(title, html) {
    $("trailTitle").textContent = title;
    body.innerHTML = html;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    body.scrollTop = 0;
  }
  function painted(s, changes, op, flagged, interactive) {
    let at = 0,
      html = "";
    const tag = op === "added" ? "ins" : "del";
    for (const [index, t] of changes.entries()) {
      if (t.op !== op) continue;
      const marked = flagged.includes(index);
      const attrs =
        interactive && t.text.trim()
          ? ` data-token="${index}" role="button" tabindex="0" aria-pressed="${marked}" aria-label="Flag ${op} ${esc(t.text)}"`
          : "";
      html +=
        esc(s.slice(at, t.start)) +
        "<" +
        tag +
        attrs +
        ' class="' +
        (marked ? "flag" : "") +
        '">' +
        esc(t.text) +
        "</" +
        tag +
        ">";
      at = t.end;
    }
    return html + esc(s.slice(at));
  }
  function comparison(a, b, flagged = [], interactive = false) {
    const changes = diff(a, b);
    return (
      '<div class="copy">' +
      (a === b
        ? esc(a)
        : "<small>Before</small><br>" +
          painted(a, changes, "removed", flagged, interactive) +
          "<br><small>After</small><br>" +
          painted(b, changes, "added", flagged, interactive)) +
      "</div>"
    );
  }
  function log(t) {
    const rows = (t ? historyFor(t) : sync()).reverse();
    const byId = new Map(rows.map((e) => [e.id, e]));
    open(
      t ? name(t.map, t.at) : "Every change",
      `
      <div class="tools"><button id="write" class="record">Add entry</button><button id="json">Export graph ↓</button><button id="backup">Save portable Atlas ↓</button></div>
      <small>Saved in this browser. Download a portable copy to keep the map and trail together. ${esc(error)}</small>
      <input id="findTrail" type="search" placeholder="Search words, sources, people…" aria-label="Search trail">
      <label><input type="checkbox" id="important"> Substantial only</label><div id="results"></div>`,
    );
    $("write").onclick = () => edit(t || current());
    $("json").onclick = graph;
    $("backup").onclick = backup;
    function show() {
      const q = $("findTrail").value.toLowerCase();
      $("results").innerHTML =
        rows
          .map((e, i) => {
            const title = name(e.map, e.at);
            if (
              ($("important").checked && !e.substantial) ||
              !(title + JSON.stringify(e)).toLowerCase().includes(q)
            )
              return "";
            return `<article><strong>${e.substantial ? "★ Substantial · " : ""}${esc(e.kind)}</strong>
          <button data-open="${i}">${esc(e.map)} · ${esc(title)}</button>
          <p><small>${esc(e.by)} · ${esc(e.date)} · ${esc(e.source)}</small></p>
          ${e.focus ? "<p>Marked <mark>" + esc(e.focus.text) + "</mark> · " + e.focus.start + "–" + e.focus.end + "</p>" : ""}
          ${comparison(e.was, e.now, e.flagged)}
          ${e.value ? "<p>" + esc(e.value + " " + e.unit + " · " + e.method) + "</p>" : ""}
          ${e.about && byId.has(e.about) ? "<small>Follow-up to " + esc(byId.get(e.about).date) + " · " + esc(byId.get(e.about).why) + "</small>" : ""}
          <p class="copy">${esc(e.why)}</p>${e.meaning ? "<p>" + esc(e.meaning) + "</p>" : ""}
          ${auditDetails(e)}
          <button data-review="${i}">Follow up</button></article>`;
          })
          .join("") || "<p>No entries match.</p>";
      body
        .querySelectorAll("[data-review]")
        .forEach((b) => (b.onclick = () => edit(rows[b.dataset.review], true)));
      body.querySelectorAll("[data-open]").forEach(
        (b) =>
          (b.onclick = () => {
            const e = rows[b.dataset.open];
            modal.close();
            if (e.map === "spine") goTo(e.at);
            else {
              line = null;
              state = {
                ...state,
                dataset: e.map,
                selected: e.at,
                q: "",
                relation: "all",
                status: "all",
                trace: "all",
                view: "dependency",
              };
              render();
              center();
            }
            up();
          }),
      );
    }
    $("findTrail").oninput = $("important").onchange = show;
    show();
  }
  function edit(t, review = false) {
    const { map, at } = t,
      prev = historyFor(t).at(-1);
    const was = prev && entries.has(prev.id) ? prev.now : original(t);
    open(
      name(map, at),
      `<form id="recordForm">
      <small>${esc(map)} · ${esc(at)} · ${review ? "Following up on " + esc(t.kind + " by " + t.by + " · " + t.date) : "Original map stays intact. Revisions build on the last saved text."}</small>
      <label>Current wording · select any passage to mark it<textarea id="baseline" readonly></textarea></label>
      <button type="button" id="mark">Mark selection</button> <output id="quote"></output>
      <label>Proposed wording · leave unchanged for a note<textarea id="revision"></textarea></label>
      <div id="compare"></div>
      <div class="pair"><label>Record type<select name="kind" id="kind">${["Observation", "Revision", "Measurement", "Decision", "Question", "Assessment"].map((k) => "<option>" + k + "</option>").join("")}</select></label>
      <label><input type="checkbox" name="star"> ★ Substantial</label></div>
      <div id="measurement" hidden><div class="pair"><label>Value<input name="value"></label><label>Unit or scale<input name="unit"></label></div><label>Method<input name="method"></label></div>
      <label id="semantic" hidden>Meaning<select name="meaning"><option>Unresolved</option><option>Equivalent</option><option>Changed</option></select></label>
      <label>What did you consider and why does it matter?<textarea required name="why"></textarea></label>
      <div class="pair"><label>Recorded by<input name="by" required></label><label>Source or reference<input required name="source"></label></div>
      <p role="alert" id="issue"></p><button class="record">Save entry</button>
      <small>Browser storage only. Download the Atlas to back up your work.</small></form>`,
    );
    const f = $("recordForm"),
      rev = $("revision"),
      base = $("baseline");
    base.value = rev.value = was;
    f.elements.by.value = prev && entries.has(prev.id) ? prev.by : "";
    f.elements.source.value = map + " / " + at;
    const flagged = new Set();
    let focus = null;
    $("compare").onclick = (ev) => {
      const el = ev.target.closest("[data-token]");
      if (!el) return;
      const i = Number(el.dataset.token);
      if (flagged.has(i)) flagged.delete(i);
      else flagged.add(i);
      el.classList.toggle("flag", flagged.has(i));
      el.setAttribute("aria-pressed", String(flagged.has(i)));
    };
    $("compare").onkeydown = (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        ev.target.click();
      }
    };
    $("mark").onclick = () => {
      const start = base.selectionStart,
        end = base.selectionEnd;
      focus = start < end ? { start, end, text: was.slice(start, end) } : null;
      $("quote").textContent = focus
        ? focus.text
        : "Select text in the current wording first.";
    };
    $("kind").onchange = () => {
      const measure = $("kind").value === "Measurement";
      $("measurement").hidden = !measure;
      for (const el of $("measurement").querySelectorAll("input"))
        el.required = measure;
    };
    rev.oninput = () => {
      const changed = rev.value !== was;
      $("semantic").hidden = !changed;
      flagged.clear();
      $("compare").innerHTML = changed
        ? "<small>Click any colored word to flag it as substantial. Editing the text again resets word flags.</small>" +
          comparison(was, rev.value, [], true)
        : "";
      if (changed && $("kind").value === "Observation")
        $("kind").value = "Revision";
    };
    f.onsubmit = (ev) => {
      ev.preventDefault();
      const issue = (s) => ($("issue").textContent = s);
      if (historyFor(t).at(-1)?.id !== prev?.id)
        return issue(
          "Another entry was saved. Copy your draft and reopen this item.",
        );
      const fields = Object.fromEntries(new FormData(f));
      if ([...f.querySelectorAll("[required]")].some((el) => !el.value.trim()))
        return issue("Complete the required fields.");
      if (fields.kind !== "Measurement")
        for (const k of ["value", "unit", "method"]) delete fields[k];
      if (was === rev.value) {
        if (fields.kind === "Revision")
          return issue(
            "Edit the proposed wording or choose a different record type.",
          );
        delete fields.meaning;
      }
      const e = {
        ...fields,
        id: prefix + crypto.randomUUID(),
        map,
        at,
        was,
        now: rev.value,
        focus,
        flagged: [...flagged],
        substantial: !!fields.star || flagged.size > 0,
        date: new Date().toISOString(),
        previous: prev?.id,
        about: review ? t.id : undefined,
      };
      delete e.star;
      try {
        localStorage.setItem(e.id, JSON.stringify(e));
      } catch {
        return issue(
          "Could not save. Check browser storage permissions or available space. Your draft is still here.",
        );
      }
      entries.set(e.id, e);
      render();
      log(t);
    };
  }
  function backup() {
    sync();
    const data = JSON.stringify([...entries.values()]).replaceAll(
      "<",
      "\\u003c",
    );
    const html = pristine.replace(
      /(<script id="saved-trail" type="application\/json">).*?(<\/script>)/s,
      (_, a, b) => a + data + b,
    );
    save(html, "Consilience Atlas with trail.html", "text/html");
  }
  $("download").textContent = "Save Atlas + trail ↓";
  $("download").onclick = backup;
  $("allchanges").onclick = () => log();
  const details = renderDetails;
  renderDetails = function () {
    details();
    const t = current(),
      rows = historyFor(t);
    $("details").insertAdjacentHTML(
      "afterbegin",
      `<div class="tools"><button class="record" id="addTrail">Mark / record</button><button id="viewTrail">Trail · ${rows.length} ${rows.some((e) => e.substantial) ? "★" : ""}</button></div>`,
    );
    $("addTrail").onclick = () => edit(t);
    $("viewTrail").onclick = () => log(t);
  };
  const draw = renderGraph;
  renderGraph = function () {
    draw();
    const history = new Map();
    for (const e of sync().filter(x=>x.map===state.dataset)) {
      if (!history.has(e.at)) history.set(e.at, []);
      history.get(e.at).push(e);
    }
    for (const el of $("canvas").querySelectorAll("svg .node,svg g.pill")) {
      const at=el.dataset.id || el.dataset.line;
      const records=history.get(at);
      if (!records) continue;
      const label = (records.some(x=>x.substantial)?"★ ":"")+records.length;
      const old = el.querySelector("circle.dot");
      if (old) { old.nextElementSibling?.remove(); old.remove(); }
      const title = "View "+records.length+" entries for "+name(state.dataset,at);
      el.insertAdjacentHTML("beforeend", `<g class="historyBadge" transform="translate(${el.dataset.line?-18:197},16)" tabindex="0" role="button" aria-label="${esc(title)}" style="cursor:pointer;pointer-events:all">
        <title>${esc(title)}</title><rect x="-17" y="-12" width="34" height="24" rx="9" style="fill:#e2bd55"/>
        <text text-anchor="middle" y="4" style="fill:#19160e;font:bold 12px system-ui">${label}</text></g>`);
      const button=el.lastElementChild;
      const openHistory=(event)=>{
        event.stopPropagation();event.preventDefault();
        log({map:state.dataset,at});
      };
      button.onclick=openHistory;
      button.onkeydown=event=>{
        if (event.key==="Enter" || event.key===" ") openHistory(event);
      };
    }
  };
  sync();
})();
