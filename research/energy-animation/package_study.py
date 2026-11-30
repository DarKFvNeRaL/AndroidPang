"""Package only the explicitly unfinished local review study."""
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / 'art/energy-character/animation-pack'
# Keep the previous review ZIP intact; this revision has a distinct name.
OUTPUT = ROOT / 'Energy-character-motion-WIP-v2.zip'
FILES = ['README.md', 'preview.html', 'metadata.json', 'metadata.js'] + [
    f'sheets/WIP_{name}.webp' for name in (
        'Idle', 'Walk_Left', 'Walk_Right', 'Climb_Ladder', 'Descend_Ladder',
        'Shoot_Up', 'Shoot_Up_Left', 'Shoot_Up_Right')]

with zipfile.ZipFile(OUTPUT, 'w') as z:
    for name in FILES:
        path = PACK / name
        if not path.is_file():
            raise FileNotFoundError(path)
        info = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
        info.external_attr = 0o644 << 16
        info.compress_type = zipfile.ZIP_STORED if name.endswith('.webp') else zipfile.ZIP_DEFLATED
        z.writestr(info, path.read_bytes())
print(f'{OUTPUT}: {OUTPUT.stat().st_size:,} bytes, {len(FILES)} files')
