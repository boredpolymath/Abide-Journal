"""Regression test for the shared root identity and wrong-repository deployment."""
from pathlib import Path
import json
import os
import shutil
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
site = root / '.'
with tempfile.TemporaryDirectory(prefix='.identity-check-', dir=root) as directory:
    fixture = Path(directory)
    manifest = json.loads((site / 'manifest.webmanifest').read_text())
    for name in ['index.html','sw.js']:
        shutil.copyfile(site / name, fixture / name)
    for icon in manifest['icons']:
        target = fixture / icon['src']
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(site / icon['src'], target)
    path = fixture / 'manifest.webmanifest'
    def check(value, environment=None):
        path.write_text(json.dumps(value))
        result = subprocess.run([sys.executable,str(root / 'scripts/check-pwa-identity.py'),
            '--site',str(fixture.relative_to(root))],env=environment,capture_output=True,text=True)
        return result.returncode
    assert check(manifest) == 0
    for bad_id in ['./','/','/Another-App/']:
        assert check({**manifest,'id':bad_id}) != 0, bad_id
    assert check({**manifest,'scope':'/'}) != 0
    assert check({**manifest,'start_url':'/'}) != 0
    assert check(manifest,{**os.environ,'GITHUB_REPOSITORY':'boredpolymath/Wrong-App'}) != 0
print('Root identity, copied identity, root scope, root launch and wrong-repository deployments rejected.')
