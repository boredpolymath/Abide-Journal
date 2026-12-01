"""Verify this repository's published PWA identity before deployment."""
from pathlib import Path
from urllib.parse import urljoin
import argparse
import json
import os
import re
import subprocess

EXPECTED_REPOSITORY = 'boredpolymath/Abide-Journal'
EXPECTED_TITLE = 'Abide Journal'
CACHE_NAMESPACE = 'abide-journal:'
root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--site', default='.')
args = parser.parse_args()
site = (root / args.site).resolve()
assert site.is_relative_to(root), 'Site must be inside this checkout'
repository = os.environ.get('GITHUB_REPOSITORY')
if repository is None:
    remote = subprocess.check_output(['git', '-C', str(root), 'config', '--get', 'remote.origin.url'], text=True).strip()
    repository = remote.removesuffix('.git').removeprefix('https://github.com/').removeprefix('git@github.com:')
assert repository == EXPECTED_REPOSITORY, 'Repository identity does not match this app'
path = '/' + repository.split('/')[1] + '/'
manifest_url = 'https://boredpolymath.github.io' + path + 'manifest.webmanifest'
manifest = json.loads((site / 'manifest.webmanifest').read_text())
assert manifest.get('id') == path, 'PWA id must be the explicit unique repository path, never ./ or /'
# The manifest specification resolves id against the start URL origin, not its folder.
processed_id = urljoin('https://boredpolymath.github.io/', manifest['id'])
assert processed_id == 'https://boredpolymath.github.io' + path
assert urljoin(manifest_url, manifest['start_url']) == 'https://boredpolymath.github.io' + path, 'Launch URL escapes the app'
assert urljoin(manifest_url, manifest['scope']) == 'https://boredpolymath.github.io' + path, 'Manifest scope escapes the app'
title = re.search(r'<title>(.*?)</title>', (site / 'index.html').read_text(), re.I | re.S)
assert title and title.group(1).strip().startswith(EXPECTED_TITLE), 'Wrong app in deployment folder'
for icon in manifest['icons']:
    asset = (site / icon['src']).resolve()
    assert asset.is_relative_to(site) and asset.is_file(), 'Icon escapes or is missing from the app'
worker = (site / 'sw.js').read_text()
assert 'CACHE_PREFIX' in worker and CACHE_NAMESPACE in worker, 'Missing app-specific cache namespace'
assert not re.search(r'caches\.match\s*\(', worker), 'Global cache lookup can read another app cache'
assert 'key.startsWith(CACHE_PREFIX)' in worker, 'Cache cleanup must be limited to this app namespace'
print(EXPECTED_REPOSITORY + ' identity, scope, icons, cache ownership, and deployment folder verified.')
