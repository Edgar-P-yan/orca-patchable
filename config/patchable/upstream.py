"""Replay the local patch series and compare it with a named checkpoint."""
import json
import re
import subprocess


def git(*args):
    return subprocess.check_output(['git', *args], text=True).strip()


def release_base():
    # A fork need not have imported upstream's tags.
    release = git('log', '-1', '--first-parent', '--format=%H', '--grep=^release: v[0-9]', 'HEAD')
    if not release:
        tag = git('describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*', '--always', 'HEAD')
        if tag.startswith('v'):
            release = git('rev-parse', 'refs/tags/' + tag + '^{commit}')
    # A local version tag on a shallow checkout can point at Patchable itself.
    if release and not git('ls-tree', release, '--', 'config/patchable/patchable'):
        return release


def base(for_update=False):
    release = release_base()
    if release:
        return release
    shared = git('merge-base', 'HEAD', 'refs/remotes/origin/main')
    if not for_update:
        return shared
    # Replaying only personal commits onto stock Orca would drop Patchable itself.
    for count in (8, 32, 128):
        if git('rev-parse', '--is-shallow-repository') != 'true':
            break
        subprocess.run(['git', 'fetch', '--no-tags', f'--deepen={count}', 'origin', shared], check=True)
        release = release_base()
        if release:
            return release
    raise SystemExit('Cannot find the original Orca release. Check the history of origin/main before updating.')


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
        tracking = 'refs/remotes/origin/main'
        old = git('merge-base', 'HEAD', tracking)
        subprocess.run(['git', 'fetch', '--no-tags', 'origin',
                        '+refs/heads/main:' + tracking], check=True)
        new = git('rev-parse', tracking)
    else:
        requested = version(target)
        if git('remote', 'get-url', 'upstream') != 'https://github.com/stablyai/orca.git':
            raise SystemExit('Verify the official upstream URL in the Patchable guide.')
        old = base(for_update=True)
        original = json.loads(git('show', old + ':package.json'))['version']
        if requested <= version('v' + original):
            raise SystemExit('Choose a newer release than ' + original)
        tag = 'refs/tags/' + target
        mode = '--depth=1' if git('rev-parse', '--is-shallow-repository') == 'true' else '--filter=blob:none'
        subprocess.run(['git', 'fetch', mode, '--no-tags', 'upstream', tag + ':' + tag], check=True)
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
