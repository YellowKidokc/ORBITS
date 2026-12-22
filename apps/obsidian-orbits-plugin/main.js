const { Plugin, PluginSettingTab, Setting, Notice, requestUrl } = require('obsidian');
const STEPS = [
  ['possibility', 'Possibility space', 'What could happen? The real options before selection.'],
  ['selection', 'Selection', 'What selects one option, and by what?'],
  ['frame', 'Frame', 'The rule, code, basis, or law the selection happens inside.'],
  ['record', 'Irreversible record', 'What makes the result permanent / history?'],
  ['boundary', 'Boundary', 'What can, may, or must happen; limits.'],
  ['failure', 'Failure', 'How the process goes wrong or is corrupted.'],
  ['repair', 'Repair', 'How it is restored, and whether repair comes from INSIDE or OUTSIDE the failed thing.'],
];
const DEFAULTS = { apiKey: '', model: 'deepseek-chat', baseUrl: 'https://api.deepseek.com' };
const PROMPT = `You map a text onto the seven-step Operator Grammar. Steps:
${STEPS.map((s, i) => `${i + 1}. ${s[0]} (${s[1]}): ${s[2]}`).join('\n')}
Find every DOMAIN (a system or process) the text describes (e.g. quantum measurement, DNA, a person's decision).
For each domain and each step give: "text" (<= 20 words, your summary) and "quote" (an EXACT substring copied from the text that supports it), or "text":"not stated","quote":"" if the text does not say.
For repair also give "source": "outside" | "inside" | "not stated" (does repair come from outside the failed thing?).
Never invent content not in the text. Return JSON: {"domains":[{"name":"..","steps":{"possibility":{"text":"..","quote":".."}, ... ,"repair":{"text":"..","quote":"..","source":".."}}}]}`;
const norm = s => (s || '').replace(/\s+/g, ' ').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").trim().toLowerCase();
const esc = s => String(s || '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

module.exports = class OrbitsGrammar extends Plugin {
  async onload() {
    this.settings = Object.assign({}, DEFAULTS, await this.loadData());
    this.addSettingTab(new Tab(this.app, this));
    this.addCommand({ id: 'map-note', name: 'Map current note to the Operator Grammar', callback: () => this.mapNote() });
    this.addRibbonIcon('git-fork', 'ORBITS: Operator Grammar', () => this.mapNote());
  }
  async mapNote() {
    const file = this.app.workspace.getActiveFile();
    if (!file) return new Notice('Open a note first.');
    if (!this.settings.apiKey) return new Notice('Set your DeepSeek API key in the plugin settings.');
    const text = await this.app.vault.read(file);
    const body = text.replace(/^---[\s\S]*?---\n/, '').slice(0, 60000);
    new Notice('ORBITS: reading the note…');
    let out;
    try {
      const r = await requestUrl({ url: this.settings.baseUrl.replace(/\/$/, '') + '/chat/completions', method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.settings.apiKey },
        body: JSON.stringify({ model: this.settings.model, temperature: 0, response_format: { type: 'json_object' },
          messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: body }] }) });
      out = JSON.parse(r.json.choices[0].message.content);
    } catch (e) { return new Notice('ORBITS: request failed: ' + e.message); }
    const hay = norm(body); let checked = 0, failed = 0;
    for (const d of out.domains || []) for (const [k] of STEPS) {
      const c = (d.steps || {})[k] || { text: 'not stated', quote: '' }; d.steps[k] = c;
      if (c.quote) { checked++; c.verified = hay.includes(norm(c.quote)); if (!c.verified) failed++; }
    }
    const md = this.render(file, out, checked, failed);
    const path = file.path.replace(/\.md$/, '') + ' - Operator Grammar.md';
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing) await this.app.vault.modify(existing, md); else await this.app.vault.create(path, md);
    await this.app.workspace.openLinkText(path, '', true);
    new Notice(`ORBITS: ${(out.domains || []).length} domains · ${checked - failed}/${checked} quotes verified`);
  }
  render(file, out, checked, failed) {
    const L = [`---\nsource: "[[${file.basename}]]"\nmode: G-proposed\nclassifier: ${this.settings.model}\ndate: ${new Date().toISOString().slice(0, 10)}\nquotes_verified: ${checked - failed}/${checked}\n---`,
      `# ${file.basename}: Operator Grammar`, '',
      `> [!warning] AI proposal (G), not a finding\n> Every cell must quote the note. ✓ = the quote was found in the note by code; ✗ = NOT found (treat the cell as unsupported). Repair source is the model's reading of the text, to be checked.`, '',
      '| Domain | ' + STEPS.map(s => s[1]).join(' | ') + ' |', '|' + '---|'.repeat(STEPS.length + 1)];
    for (const d of out.domains || []) {
      L.push(`| **${esc(d.name)}** | ` + STEPS.map(([k]) => { const c = d.steps[k];
        const mark = c.quote ? (c.verified ? ' ✓' : ' ✗') : '';
        const src = k === 'repair' && c.source ? ` **[${esc(c.source)}]**` : '';
        return esc(c.text) + src + mark; }).join(' | ') + ' |');
    }
    L.push('', '## Quotes', '');
    for (const d of out.domains || []) {
      L.push(`### ${d.name}`);
      for (const [k, name] of STEPS) { const c = d.steps[k]; if (c.quote) L.push(`- **${name}** ${c.verified ? '✓' : '✗ NOT FOUND'}: "${c.quote}"`); }
      L.push('');
    }
    L.push('## The gate question', '', 'Across the domains, does **repair** come from outside the failed thing? Rows marked **[outside]** with a ✓ quote are the evidence; the human row (if present) is the claim being tested, not evidence for it. *IC-2: structural correspondence, identity not claimed.*');
    return L.join('\n') + '\n';
  }
};
class Tab extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const { containerEl: c } = this; c.empty();
    c.createEl('p', { text: 'Your key is stored only in this vault (plugin data.json), never in a note or the repo.' });
    new Setting(c).setName('DeepSeek API key').addText(t => { t.inputEl.type = 'password'; t.setValue(this.plugin.settings.apiKey).onChange(async v => { this.plugin.settings.apiKey = v.trim(); await this.plugin.saveData(this.plugin.settings); }); });
    new Setting(c).setName('Model').addText(t => t.setValue(this.plugin.settings.model).onChange(async v => { this.plugin.settings.model = v.trim(); await this.plugin.saveData(this.plugin.settings); }));
    new Setting(c).setName('API base URL').setDesc('Any OpenAI-compatible endpoint').addText(t => t.setValue(this.plugin.settings.baseUrl).onChange(async v => { this.plugin.settings.baseUrl = v.trim(); await this.plugin.saveData(this.plugin.settings); }));
  }
}
