"""Build a deterministic, allowlisted extension ZIP using only Python stdlib."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
EXTENSION = ROOT / 'extension'
RUNTIME_FILES = (
    'manifest.json', 'background.js', 'windows.js', 'detached.js', 'persistence.js', 'core.js', 'content-layout.js', 'drafts.js', 'title-rename.js', 'memory-debug.js', 'memory-panel.js', 'workspace.js',
    'options.html', 'options.css', 'options.js',
    'popup.html', 'popup.css', 'popup.js',
)
REPO_FILES = (
    'scripts/process-memory.mjs',
    'README.md', 'LICENSE', 'SECURITY.md',
    'docs/README.md', 'docs/privacy.md', 'docs/changelog.md', 'docs/development.md', 'docs/usage.md',
    'tests/README.md', 'tests/docs/README.md', 'tests/docs/qa-runbook.md', 'tests/docs/coverage.md',
    'tests/qa/README.md', 'tests/qa/requirements.json', 'tests/qa/required-cases.json',
    'tests/qa/history-requirements.json', 'tests/qa/case-aliases.json', 'tests/qa/live-results.example.json',
)
DOC_ASSETS = (
    'docs/assets/icons/add.png',
    'docs/assets/icons/branch.png',
    'docs/assets/icons/close.png',
    'docs/assets/icons/detach.png',
    'docs/assets/icons/fold.png',
    'docs/assets/icons/foldAll.png',
    'docs/assets/icons/link.png',
    'docs/assets/icons/main.png',
    'docs/assets/icons/more.png',
    'docs/assets/icons/move.png',
    'docs/assets/icons/reload.png',
    'docs/assets/icons/restore.png',
    'docs/assets/icons/settings.png',
    'docs/assets/icons/sidebar.png',
    'docs/assets/icons/tabs.png',
    'docs/assets/icons/wide.png',
    'docs/assets/provenance.json',
    'docs/assets/tab-toolbar.png',
)
FILES = {name: EXTENSION / name for name in RUNTIME_FILES}
FILES.update({name: ROOT / name for name in REPO_FILES + DOC_ASSETS})


def archive_bytes():
    out = io.BytesIO()
    # Stored entries avoid cross-zlib-version differences. Times/modes are fixed.
    with zipfile.ZipFile(out, 'w', compression=zipfile.ZIP_STORED) as archive:
        for name in sorted(FILES):
            path = FILES[name]
            if path.is_symlink() or not path.is_file():
                raise ValueError(f'Expected a regular source file: {name}')
            info = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, path.read_bytes())
    return out.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Validate an existing package against source')
    args = parser.parse_args()
    check = subprocess.run([sys.executable, str(ROOT / 'scripts/check-version.py'), '--print-zip'],
                           stdout=subprocess.PIPE, text=True)
    if check.returncode:
        raise SystemExit(check.returncode)
    manifest = json.loads((EXTENSION / 'manifest.json').read_text(encoding='utf-8'))
    version = manifest['version']
    if not re.fullmatch(r'\d+\.\d+\.\d+(?:\.\d+)?', version):
        raise ValueError('Invalid manifest version')
    target = ROOT / 'dist' / f'chatgpt-split-view-v{version}-candidate.zip'
    # Keep the original version-only path for the QA evidence tools.
    named = target.with_name(check.stdout.strip())
    expected = archive_bytes()
    if args.check:
        if target.read_bytes() != expected or named.read_bytes() != expected:
            raise ValueError('Package bytes differ from current allowlisted source')
    else:
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(expected)
        named.write_bytes(expected)
    with zipfile.ZipFile(target) as archive:
        if archive.testzip() is not None or set(archive.namelist()) != set(FILES):
            raise ValueError('Archive integrity or allowlist mismatch')
    print(f'PASS: {named.relative_to(ROOT)} ({len(expected)} bytes)')
    print(f'SHA256 {hashlib.sha256(expected).hexdigest()}')


if __name__ == '__main__':
    main()
