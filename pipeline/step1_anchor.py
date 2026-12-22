"""Step 1 (no AI): lock a source file and anchor every word by coordinates.
Anchor = line + word-on-line (counted mechanically) + quote (word, prev, next). Sentences are spans on top."""
import sys, re, json, hashlib, pathlib, shutil
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from splitter import split_sentences
WORD = re.compile(r"[\w'’]+")
src = pathlib.Path(sys.argv[1]); doc = sys.argv[2]
for folder in ('locked','out'):
    pathlib.Path(folder).mkdir(exist_ok=True)
raw = src.read_bytes(); sha = hashlib.sha256(raw).hexdigest(); text = raw.decode('utf-8')
locked = pathlib.Path('locked') / f'{doc}_{sha[:12]}.md'; shutil.copyfile(src, locked)
lines = text.split('\n')
heads = [(i + 1, l) for i, l in enumerate(lines) if l.startswith('#')]
title = next((l.lstrip('# ').strip() for l in lines if l.startswith('# ')), src.stem)
ref = {'title': title, 'doc_id': doc, 'first_heading': heads[0] if heads else None, 'last_heading': heads[-1] if heads else None,
       'source_path': str(src), 'sha256': sha, 'locked_copy': str(locked)}
words, spans, section = [], [], "Preamble"
for ln, line in enumerate(lines, 1):
    m = re.match(r'^## (Q\d\d)\b', line)
    if m: section = m.group(1)
    elif line.startswith("## "): section = f"Section-{ln}"
    if line.startswith('#') or not line.strip(): continue
    toks = [(t.group(0), t.start()) for t in WORD.finditer(line)]
    for wi, (w, _) in enumerate(toks, 1):
        words.append({'line': ln, 'w': wi, 'word': w, 'prev': toks[wi-2][0] if wi > 1 else '', 'next': toks[wi][0] if wi < len(toks) else ''})
    # sentence spans (a layer, not the address)
    clean = line
    pos = 0
    for s in split_sentences(clean):
        n = len(WORD.findall(s))
        if n == 0: continue
        spans.append({'id': f'{doc}.L{ln:05d}W{pos+1:03d}', 'section': section, 'from': [ln, pos + 1], 'to': [ln, pos + n],
                          'text': s, 'fp': hashlib.sha1(s.encode()).hexdigest()[:10]})
        pos += n
out = {'reference_points': ref, 'words': len(words), 'spans': spans}
pathlib.Path(f'out/{doc}_anchors.json').write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
pathlib.Path(f'out/{doc}_words.json').write_text(json.dumps(words, ensure_ascii=False), encoding='utf-8')
secs = sorted({s['section'] for s in spans if s['section']})
print(f"{doc}: sha {sha[:12]} · {len(lines)} lines · {len(words)} words · {len(spans)} sentence spans · sections {len(secs)}: {secs[:1]}..{secs[-1:]}")
print('reference points:', json.dumps({k: ref[k] for k in ('title', 'first_heading', 'last_heading')}, ensure_ascii=False))
