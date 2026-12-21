"""Replay the local patch series and compare it with a named checkpoint."""
import json
import re
import subprocess


def git(*args):
    return subprocess.check_output(['git', *args], text=True).strip()


def base(ref='HEAD'):
    # A fork need not have imported upstream's tags.
    release = git('log', '-1', '--first-parent', '--format=%H', '--grep=^release: v[0-9]', ref)
    if release:
        return release
    return git('describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*', ref)


def version(name):
    if not name or not re.fullmatch(r'v\d+\.\d+\.\d+', name):
        raise SystemExit('Specify an upstream release such as v1.4.305.')
    return tuple(map(int, name[1:].split('.')))


def review(checkpoint):
    if not checkpoint or not checkpoint.startswith('patchable/before/'):
        raise SystemExit('Pass the patchable/before/... tag printed by the update.')
    old, new = git('tag', '-l', checkpoint, '--format=%(subject)').split()
    if not all(re.fullmatch('[a-f0-9]{40}', ref) for ref in (old, new)):
        raise SystemExit('Unexpected checkpoint data.')
    git('merge-base', '--is-ancestor', new, 'HEAD')
    before = old + '..' + checkpoint
    after = new + '..HEAD'
    if not git('rev-list', '-1', before):
        print('No personal commits to replay.')
        return
    subprocess.run(['git', '--no-pager', 'range-diff', before, after], check=True)
    lost = set(git('diff', '--name-only', before).splitlines()) - set(
        git('diff', '--name-only', after).splitlines())
    if lost:
        print('Files that no longer differ from the new base:')
        for name in sorted(lost):
            print(' ', name)
        raise SystemExit('Review upstream equivalents, renames and possible lost changes before promotion.')
    print('Compare every changed or dropped patch with the checkpoint and test its behavior in Dev.')


def update(target, stamp, distribution=False):
    if git('status', '--porcelain') or not git('branch', '--show-current'):
        raise SystemExit('Begin on a clean local branch.')
    if distribution:
        tracking = 'refs/remotes/origin/patchable'
        old = git('merge-base', 'HEAD', tracking)
        subprocess.run(['git', 'fetch', '--no-tags', 'origin',
                        '+refs/heads/patchable:' + tracking], check=True)
        new = git('rev-parse', tracking)
    else:
        old = git('rev-parse', base() + '^{commit}')
        original = json.loads(git('show', old + ':package.json'))['version']
        if version(target) <= version('v' + original):
            raise SystemExit('Choose a newer release than ' + original)
        if git('remote', 'get-url', 'upstream') != 'https://github.com/stablyai/orca.git':
            raise SystemExit('Verify the official upstream URL in the Patchable guide.')
        tag = 'refs/tags/' + target
        subprocess.run(['git', 'fetch', '--depth=1', '--no-tags', 'upstream', tag + ':' + tag], check=True)
        new = git('rev-parse', tag + '^{commit}')
    if old == new:
        print('Already up to date.')
        return
    if git('rev-list', '--merges', old + '..HEAD'):
        raise SystemExit('Local series contains merges. Review it manually before rebasing.')
    checkpoint = 'patchable/before/' + stamp
    git('tag', '-a', checkpoint, '-m', old + ' ' + new, 'HEAD')
    print('Recovery tag:', checkpoint, flush=True)
    print('After resolving conflicts, run orca-patchable audit', checkpoint, flush=True)
    subprocess.run(['git', 'rebase', '--reapply-cherry-picks', '--empty=keep',
                    '--onto', new, old], check=True)
    review(checkpoint)
