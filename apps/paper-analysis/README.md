# ORBITS Research Studio

Use Node 24 and npm in this directory. Run `npm ci` and `npm run dev`. Open the local address printed by Vite. SQLite initializes automatically in `orbits.sqlite`. Set `ORBITS_DB` before launch to choose another file. Use a new file for this schema. Existing MySQL data stays separate.

The worked example, local record viewer and exports work offline. Set `DEEPSEEK_API_KEY` in the server environment or an ignored local `.env` to analyze a paper. Restart after setting the key. Never prefix it with VITE_. Run only on a trusted local machine. The app has no account isolation. Both uploads and exported files may contain the complete private paper.

**New analysis** sends the source and relevant context to DeepSeek. Check the planned call count before starting. The server runs The whole paper is read first: the discovery questions, then its arguments, then four calls per argument (levels 1–5 of `contracts/spine.json`, levels 6–11, the case against it, levels 12–13), then all arguments together. After that Survey, ORBITS, Adversarial and Synthesis run in sequence per section. A statement keeps one ID wherever it is used, and its role belongs to each argument. An axiom is tested by removing it. Series assessment is not built yet. `/atlas/` draws every finished scan from those records. Set `ADVERSARY_KEY`, `ADVERSARY_URL` and `ADVERSARY_MODEL` to have a different OpenAI-compatible AI argue the case against. It receives the whole paper. Without all three, DeepSeek does it and the report says so. A failed run keeps completed sections for inspection. No automatic retries. **Continue the scan** picks up a stopped run and keeps its finished sections. Sections hold up to 16,000 characters. Choose a section above the report. **Export** saves the whole completed record. **Open record** previews a local JSON file without sending it to a model.

Run `npm run check`, `npm run lint`, `npm test`, and `npm run build`. Use `npm start` after building. Tests use a simulated DeepSeek HTTP response and in-memory SQLite. See [the shared record and hosting notes](../../docs/ORBITS_LOCAL.md).

## Word by word

**Word by word** above a finished report opens Record Foundation in a new tab with that paper loaded. The page is a copy of `../record-foundation/index.html` in `public/words`. The guide at `/guide/` is a copy of `../guided/index.html` in `public/guide`. A test fails if either copy differs. Changes made there stay in that tab until exported.

## Run on Cloudflare

The Worker in `worker/` serves the same app with D1 for storage and a Workflow for each scan. Every request needs the password in `ORBITS_PASSWORD`, at least 12 characters. Any user name works. Without a password set, nothing is served. Anyone with the password can read every saved paper and spend DeepSeek credit.

Use a Deploy to Cloudflare button for this folder, or run `npm run deploy` with Wrangler signed in and a real `database_id`. Set `DEEPSEEK_API_KEY` and `ORBITS_PASSWORD` as Worker secrets. Papers over 300,000 characters are refused before any AI call. No automatic retries.

To try it locally, copy `.dev.vars.example` to `.dev.vars`, fill it in, then run `npm run build`, `npx wrangler d1 migrations apply DB --local` and `npx wrangler dev`.
