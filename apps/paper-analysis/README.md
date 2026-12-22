# ORBITS Research Studio

Use Node 24 and npm in this directory. Run `npm ci` and `npm run dev`. Open the local address printed by Vite. SQLite initializes automatically in `orbits.sqlite`. Set `ORBITS_DB` before launch to choose another file. Use a new file for this schema. Existing MySQL data stays separate.

The worked example, local record viewer and exports work offline. Set `DEEPSEEK_API_KEY` in the server environment or an ignored local `.env` to analyze a paper. Restart after setting the key. Never prefix it with VITE_. Run only on a trusted local machine. The app has no account isolation. Both uploads and exported files may contain the complete private paper.

**New analysis** sends the source and relevant context to DeepSeek. Check the planned call count before starting. The server runs Survey, ORBITS, Adversarial and Synthesis in sequence per section. A failed run keeps completed sections for inspection. No automatic retries. Choose a section above the report. **Export** saves the whole completed record. **Open record** previews a local JSON file without sending it to a model.

Run `npm run check`, `npm run lint`, `npm test`, and `npm run build`. Use `npm start` after building. Tests use a simulated DeepSeek HTTP response and in-memory SQLite. See [the shared record and hosting notes](../../docs/ORBITS_LOCAL.md).
