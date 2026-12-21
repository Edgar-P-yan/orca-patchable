---
name: orca-patchable
description: Install, customize, preview, promote, roll back or update this macOS Orca Patchable clone. Use when someone asks an agent working inside Orca to change Orca itself or bring their local patches forward.
---

# Orca Patchable

Read the clone's AGENTS.md. [The command guide](../../../config/patchable/README.md) covers prerequisites, first install, release channels and recovery. The installed command is `~/.local/bin/orca-patchable`. For a first installation run `./install.command` from the clone.

## Locate the correct source

- Use `orca-patchable status` and compare the reported source with `git rev-parse --show-toplevel`. The current session may be in an unrelated project. Switch to the source directory. Never patch a build under `~/.local/share/orca-patchable`, a launcher or the App Store / official installation.
- Read `git status -sb`, `git diff` and `git diff --cached`. Preserve existing work. Dev includes the entire index. If the index already contains unrelated work, separate the changes before building.
- Keep shared distribution changes in build tooling and instructions. For an individual's requested Orca customization use their personal branch. The installer creates `my-orca` from `main`. Keep each customization as a focused commit with the intended behavior and a way to verify it in the commit message. Keep personal commits local unless the user asks to share them.

## Make and verify a change

1. Edit the source. Run focused checks from AGENTS.md with `ORCA_BACKGROUND_LAUNCH=1` and `ORCA_PNPM_GLOBAL_VIRTUAL_STORE=0`. Use the version of pnpm pinned in package.json. Run `pnpm check:changed --base=HEAD` before committing a new patch.
2. Stage only the intended paths including new files. Review `git diff --cached`. Run `orca-patchable dev`. This builds the staged tree, launches a hidden candidate against a temporary home and verifies startup. The selected Dev build changes only after success.
3. Test the requested behavior separately. Use the existing Playwright CDP setup in config/patchable/smoke.cts as a model for a disposable focused probe. Use a hidden seeded profile, never a personal profile. A startup check alone cannot prove a feature works. For manual review tell the user to reopen **Orca Patchable Dev** in their Applications folder. Never activate or terminate their windows.
4. If the user wants only a preview, leave Stable alone. When the intended change works and the user wants it installed, commit the reviewed index, confirm the checkout is clean, then run `orca-patchable install` and `orca-patchable test stable`. Rebuild Dev if any file changed during review. Report the installed commit and that it takes effect on the user's next full quit and reopen of Stable.
5. On failure keep the current Stable running. Use `orca-patchable rollback` if a previous release should be selected. Explain that this changes the selected executable version only. Advise a profile backup before testing a release with a data migration.

## Bring patches forward

The recommended `git clone --depth 1` starts with one commit. Keep the clone shallow for routine work. Use `orca-patchable status` to see personal commits even when the original Orca release is outside the visible history. Direct updates fetch the older commits needed to locate that release before replaying the tooling and personal patches.

Use `orca-patchable sync` for the distribution on origin/main or `orca-patchable update vX.Y.Z` for a specific official release. Choose a single route per branch. Read the update section in the command guide first. Review the saved checkpoint, range-diff, upstream changes and the behavior of each personal commit. Resolve conflicts in the clone. Reapply missing behavior from the checkpoint only where still needed. Test Dev before promotion. Do not push rewritten personal history to the shared branch.
