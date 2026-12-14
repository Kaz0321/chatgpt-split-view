"""Check the extension, npm metadata, user-facing docs and reachable release tags."""
import argparse
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
VERSION = r'(?:0|[1-9][0-9]{0,4})(?:\.(?:0|[1-9][0-9]{0,4})){2}'
SERIES = {
    '1.0': ('main', '通常版', 'main'),
    '1.1': ('feat/pane-memory-diagnostics', 'メモリ診断版', 'memory-diagnostics'),
}


def read(path):
    return (ROOT / path).read_text(encoding='utf-8')


def require(condition, reason):
    if not condition:
        raise SystemExit(f'Version check failed: {reason}')


def parts(version):
    return tuple(map(int, version.split('.')))


def check_files():
    manifest = json.loads(read('extension/manifest.json'))
    version = manifest['version']
    require(re.fullmatch(VERSION, version) and 0 < max(parts(version)) <= 65535,
            f'invalid extension version {version}')
    series = version.rsplit('.', 1)[0]
    require(series in SERIES, f'unknown series {series}')
    branch, label, channel = SERIES[series]
    display = f'{version} {label} ({branch})'
    name = f'ChatGPT Split View — {label}'
    require(manifest.get('version_name') == display, f'expected version_name {display}')
    require(manifest['name'] == manifest['action']['default_title'] == name, f'expected {name}')
    lock = json.loads(read('package-lock.json'))
    for source, actual in [
        ('package.json', json.loads(read('package.json'))['version']),
        ('package-lock.json', lock['version']),
        ('package-lock.json packages[""]', lock['packages']['']['version']),
    ]:
        require(actual == version, f'{source} has {actual}, expected {version}')
    for path, pattern in [
        ('README.md', r'^\*\*([^*\n]+)\*\*'),
        ('docs/usage.md', r'^\*\*拡張内のバージョン表示: ([^*\n]+)\*\*'),
        ('docs/changelog.md', r'^## (\S+)'),
    ]:
        match = re.search(pattern, read(path), re.MULTILINE)
        expected = version if path == 'docs/changelog.md' else display
        require(match and match[1] == expected, f'{path} must show {expected} first')
    return version, branch, channel


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, encoding='utf-8').strip()


def check_history(version, expected_branch, proposed):
    if not (ROOT / '.git').exists():
        require(proposed is None, 'tag checks require a Git checkout')
        return
    branch = git('branch', '--show-current')
    if branch in {item[0] for item in SERIES.values()}:
        require(branch == expected_branch, f'{version} belongs to {expected_branch}, not {branch}')
    if subprocess.run(['git', 'rev-parse', '--verify', '--quiet', 'HEAD'], cwd=ROOT,
                      stdout=subprocess.DEVNULL).returncode:
        require(proposed is None, 'no commit to tag')
        return
    series = version.rsplit('.', 1)[0]
    tags = git('tag', '--merged', 'HEAD', '--list', f'v{series}.*').splitlines()
    releases = [t for t in tags if re.fullmatch('v' + VERSION, t)]
    if releases:
        latest = max(releases, key=lambda t: parts(t[1:]))
        require(parts(version) >= parts(latest[1:]), f'{version} is older than {latest}')
        if parts(version) == parts(latest[1:]):
            # A stale tag number may exceed the version actually shipped in its manifest.
            old = json.loads(git('show', f'{latest}:extension/manifest.json'))
            changed = git('diff', '--name-only', latest, '--', 'extension')
            untracked = git('ls-files', '--others', '--exclude-standard', '--', 'extension')
            require(parts(old['version']) < parts(version) or (not changed and not untracked),
                    f'extension changed since {latest}, bump the version')
    if proposed is not None:
        require(branch == expected_branch, f'create tags on {expected_branch}')
        require(proposed == 'v' + version, f'expected tag v{version}, got {proposed}')
        require(git('rev-parse', '--is-shallow-repository') == 'false', 'fetch full history and tags')
        require(not git('status', '--porcelain'), 'commit changes before tagging')
        require(not git('tag', '--list', proposed), f'{proposed} already exists, never move it')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--tag', help='validate a proposed new tag without creating it')
    parser.add_argument('--print-zip', action='store_true')
    args = parser.parse_args()
    version, branch, channel = check_files()
    check_history(version, branch, args.tag)
    if args.print_zip:
        print(f'chatgpt-split-view-{channel}-v{version}-candidate.zip')
    else:
        print(f'PASS: {branch} v{version}')
