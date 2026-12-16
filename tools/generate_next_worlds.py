"""Generate Mars and Moon stage data from the editable local design JSON."""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'design/mars-moon-stages.json'
TARGET = ROOT / 'web/next-world-drafts.js'

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    data = json.loads(SOURCE.read_text(encoding='utf-8'))
    body = '// Development stage layouts; generated from design/mars-moon-stages.json.\n'
    body += 'const nextWorldDrafts=' + json.dumps({k: data[k] for k in ('mars', 'moon')}, separators=(',', ':')) + ';\n'
    if args.check:
        if not TARGET.exists() or TARGET.read_text(encoding='utf-8') != body:
            raise SystemExit('Stage data is out of date; run python3 tools/generate_next_worlds.py')
        print('Stage data matches design JSON.')
    else:
        TARGET.write_text(body, encoding='utf-8')
        print('Wrote', TARGET.relative_to(ROOT))

if __name__ == '__main__':
    main()
