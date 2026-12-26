"""Retrieve only source modules and licenses at fixed revisions. No datasets or examples."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha1
from pathlib import Path
from urllib.request import urlopen
import json
import re
import time

ROOT = Path(__file__).resolve().parent / '.sources'
REVISIONS = {
    'continuator': 'ec17dfd43f706938e97c28f3df592d1db4ebb4cc',
    'vo-regular-bp': 'ae05b8799a9698d986afbe2b010194b32aa2c678',
}


def read(url):
    for delay in (1, 2, 4, 0):
        try:
            with urlopen(url, timeout=30) as f:
                return f.read()
        except OSError:
            if not delay:
                raise
            time.sleep(delay)


def download(name, rev):
    items = json.loads(read(f'https://api.github.com/repos/fpachet/{name}/git/trees/{rev}?recursive=1'))
    if items.get('truncated') or items['sha'] != rev:
        raise ValueError(name)
    files = [x for x in items['tree'] if x['type'] == 'blob' and
             (x['path'] in ('LICENSE', 'pyproject.toml') or
              re.fullmatch(r'(?:ctor|utils|midi_stuff|vo_regular_bp)/(?:[\w]+/)*[\w]+\.py', x['path'])
              and not x['path'].startswith('ctor/ui/'))]

    def get(row):
        path = row['path']
        dest = ROOT / name / path
        data = dest.read_bytes() if dest.exists() else read(f'https://raw.githubusercontent.com/fpachet/{name}/{rev}/{path}')
        blob = b'blob %d' % len(data) + bytes([0]) + data
        if sha1(blob).hexdigest() != row['sha']:
            raise ValueError(path)
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)

    with ThreadPoolExecutor(5) as pool:
        list(pool.map(get, files))
    print(name, rev, len(files), 'files verified')


if __name__ == '__main__':
    for name, revision in REVISIONS.items():
        download(name, revision)
