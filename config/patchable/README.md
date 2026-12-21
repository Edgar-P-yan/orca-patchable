# Orca Patchable for macOS

Use Orca to change your own copy of Orca. Start from the stock desktop app, ask your agent to try an improvement, use **Orca Patchable Dev** to review it and install it into **Orca Patchable** when ready. A running Stable window stays on its original files until you quit and reopen it.

The shared branch adds build commands and agent instructions. All application code comes from upstream Orca. The two apps are locally built and ad hoc signed. This is a desktop developer installation, without a notarized installer, automatic updates, or the separately packaged mobile app. The workflow was tested on Apple silicon.

## First install on each Mac

Allow at least 15 GB free for dependencies and several builds. Install Git 2.38 or newer, Xcode Command Line Tools with Swift, Python 3.9+ and Node.js 24 with npm. Configure a Git name and email for personal commits. Run these commands in Terminal as your regular user.

```sh
git clone --depth 1 https://github.com/Edgar-P-yan/orca-patchable.git
cd orca-patchable
./install.command
```

This shallow clone starts with the latest commit on `main`. You can build, commit patches and sync updates right away. For older history, run `git fetch --unshallow origin` in the clone. Existing full and partial clones work as they are.

The installer selects the pinned pnpm version and, if needed, installs it under `~/.local/share/orca-tools`. It creates a personal branch called `my-orca` when run from `main`. It installs dependencies in the clone, registers the official upstream remote, links `~/.local/bin/orca-patchable`, and builds and tests both applications. Leave the clone in its original location. One clone controls this installation per macOS account. The first run downloads pinned dependencies and compiles native helpers. The two builds can take several minutes.

If the command is missing from your terminal PATH, use `~/.local/bin/orca-patchable` or add `export PATH="$HOME/.local/bin:$PATH"` to your shell configuration. If setup is interrupted, rerun `./install.command` in the same folder. After a successful install use the commands below for updates.

Open **Orca Patchable** from your home Applications folder in Finder. Complete onboarding and add the cloned folder as a project. Start a Codex or Claude session there. The agent instructions and the [repo skill](../../.agents/skills/orca-patchable/SKILL.md) travel with your clone.

> Use the Orca Patchable workflow. Make the sidebar more compact, build Dev, test it and let me review it before installing.

Open **Orca Patchable Dev** to try the result. If it was already open, quit and reopen Dev. When ready, tell the agent

> Commit the changes I reviewed, install them in Stable and verify the installed build. Leave my current window running.

After installation, quit and reopen **Orca Patchable** when convenient. You can continue your current session until then.

## Commands

| Command                           | Effect                                                                                                                                                                     |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `orca-patchable status`           | Show the editable clone, local commits, and selected Stable, previous and Dev builds.                                                                                      |
| `orca-patchable dev`              | Build and test the staged Git tree in a private directory. Select it for the next Dev launch.                                                                              |
| `orca-patchable test dev`         | Exercise the installed Dev launcher in a hidden window with a disposable home and print a screenshot path.                                                                 |
| `orca-patchable install`          | Require a clean commit matching Dev's tree. Rebuild independently, verify startup, tag the commit, retain the previous release and atomically change the Stable selection. |
| `orca-patchable test stable`      | Verify the selected Stable launcher using a temporary profile.                                                                                                             |
| `orca-patchable rollback`         | Test and swap the previous and current Stable selections. Run again to switch back.                                                                                        |
| `orca-patchable sync`             | Fetch the shared main branch and replay your local commits on top.                                                                                                         |
| `orca-patchable update vX.Y.Z`    | Fetch a specific release directly from stablyai/orca and replay the whole patch series.                                                                                    |
| `orca-patchable audit CHECKPOINT` | Compare the patch series before and after the update using its printed recovery tag.                                                                                       |

For a manual patch, work on your personal branch. Review and stage the intended files with `git add`. Untracked files are excluded until staged. Review `git diff --cached`, run the project checks in [AGENTS.md](../../AGENTS.md) and build Dev. After verifying the change, commit the same tree with `git commit`, then install. A failed build never selects its candidate. Check the first error in the build output and rerun the command after fixing it.

## Moving from the original snapshot

New installs can skip this section. The first standalone release, `patchable-0.1.0`, used a snapshot of Orca. Its original tag is unchanged. If you cloned that release, migrate your personal branch once before your next sync. These commands assume your personal branch is named `my-orca` and your commits descend from the original distribution tip. Check that the working tree is clean and that the log shows only your personal commits.

```sh
git switch my-orca
git status --short
git log --oneline 0ebc2a4259b68d37e466010c98dfc182116f4b05..HEAD
```

If you see unrelated changes, merge commits or an unknown revision, stop and review the branch with your agent. Otherwise save a local recovery branch and replay your changes.

```sh
git branch before-history-migration
git remote set-branches origin main
git config remote.origin.tagOpt --no-tags
git config remote.origin.promisor true
git config remote.origin.partialclonefilter blob:none
git fetch --no-tags --filter=blob:none origin +refs/heads/main:refs/remotes/origin/main
git rebase --onto origin/main 0ebc2a4259b68d37e466010c98dfc182116f4b05 my-orca
```

Run `git rebase --abort` to cancel an in-progress migration. After it succeeds, compare your changes with `before-history-migration` and verify them in Dev. No reinstall is needed to read the restored history.

## Updates and recovery

**Recommended for users** — Stay on a personal branch based on origin/main. Run `orca-patchable sync` from a clean working tree. This updates your clone only. Check the diff, rerun the project checks and `orca-patchable dev`, then install after review. Regular users need no push access. Keep personal work as small local commits. Use a separate personal remote if you want to back up your branch or move those patches to another Mac.

**Direct upstream updates** — If the distribution has not picked up a desired fix, use a separate branch and `orca-patchable update vX.Y.Z` with an actual release tag. The official remote must be `https://github.com/stablyai/orca.git`. This route rebases the distribution tooling and your own patches onto the official release. In a shallow clone, the command fetches older commits from `origin` as needed to find the original release. If it cannot find that release, it stops before rebasing. Use this route consistently on that branch. Mixing the two histories can duplicate patches. Distribution maintainers should publish a new branch for an incompatible history change and coordinate migration with users.

Each update saves the original tip under `patchable/before/...`. Record the printed tag. Git replays commits, stops on conflicts and shows a range-diff on success. If a patch changed or disappeared, compare the affected files and try the behavior in Dev. An upstream fix may already cover it. A clean textual rebase cannot guarantee the original behavior survived.

- For a conflict, inspect `git status`, resolve files, stage them and run `git rebase --continue`. Repeat until done, then run `orca-patchable audit CHECKPOINT` with the printed tag.
- To cancel an in-progress replay use `git rebase --abort`. After a finished replay, recover the original series on a new branch with `git switch -c recovered CHECKPOINT`. The current branch remains available.
- Inspect an individual patch with `git show COMMIT`. Reapply a wholly missing patch with `git cherry-pick COMMIT` or adapt only the missing behavior. Verify each customization in Dev.
- To recover from a broken Stable build use `~/.local/bin/orca-patchable rollback` in Terminal. If a checkout conflict broke the command itself, abort the rebase or switch to the last known working branch first. Stable release tags are listed by `git tag --list 'patchable/releases/*'`.

## Files and data

- The clone is the source of truth for your work. The app launchers live in `~/Applications`. Your stock Orca installation and Orca Sections are independent.
- Profiles are `~/Library/Application Support/orca-patchable` and `~/Library/Application Support/orca-patchable-dev`. They start empty. They can still access the same repositories, external CLI configurations and macOS Keychain. Use a scratch repo and test accounts in Dev when needed. Running a local build executes code with your account's permissions.
- Back up the entire Stable profile with the app fully quit before a release that might migrate data. Rollback switches code and leaves the Git checkout and profiles alone. It cannot reverse a database migration.
- `~/.local/share/orca-patchable` holds build snapshots and the stable, previous and dev links. Each build has its own files and native dependencies. The launcher resolves a single build at startup. Never patch those snapshots. They can consume several GB each. After closing both apps and their background sessions, move unused build folders to Trash only after confirming they are absent from `orca-patchable status`. Older sessions may still need files from earlier launches.
