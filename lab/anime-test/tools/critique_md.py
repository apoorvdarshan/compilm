# Turns the verdicts of a critic panel (a workflow journal) into a Markdown file kept with the round's stills.
#   python3 tools/critique_md.py <journal.jsonl> <out.md> "<title>"
import json
import sys

journal, out, title = sys.argv[1], sys.argv[2], sys.argv[3]
labels, results = {}, []
for line in open(journal):
    d = json.loads(line)
    if d.get('type') == 'started':
        labels[d.get('key')] = d.get('label')
    elif d.get('type') == 'result' and d.get('result'):
        r = d['result']
        if isinstance(r, str):
            try:
                r = json.loads(r)
            except ValueError:
                continue
        results.append((labels.get(d.get('key'), '?'), r))
md = [f'# {title}', '']
for label, r in results:
    md += [f'## {label}: {r.get("score", "?")}/10', '', r.get('verdict', ''), '',
           f'**What makes it a mannequin:** {r.get("mannequin_risk", "")}', '']
    for i in r.get('issues', []):
        md += [f'- **{i["severity"]}** ({i["view"]}): {i["what"]}', f'  - Fix: {i["fix"]}']
    md += ['', '**Keep:**'] + [f'- {k}' for k in r.get('keep', [])] + ['']
open(out, 'w').write('\n'.join(md))
print(len(results), 'verdicts ->', out)
