# Orca Patchable

**Ask your coding agent to change Orca, try the result in a separate app, and keep working in the original window.**

Orca Patchable is an independent macOS distribution based on [Orca v1.4.304](https://github.com/stablyai/orca/tree/v1.4.304). It starts with the upstream application code unchanged. Your customizations live in your own Git clone.

## Install on your Mac

You need Xcode Command Line Tools with Swift, Git 2.38+, Python 3.9+, Node.js 24 with npm, a configured Git identity and about 15 GB free. Tested on Apple silicon. Use a Git clone so you can save and update your patches.

```sh
git clone --depth 1 https://github.com/Edgar-P-yan/orca-patchable.git
cd orca-patchable
./install.command
```

This downloads the latest version of `main`. You can commit patches and sync updates without downloading the full history. If you cloned the original `patchable-0.1.0` snapshot, follow the [one-time migration](../config/patchable/README.md#moving-from-the-original-snapshot).

Keep the cloned folder. The installer creates a personal `my-orca` branch, sets up the build tools and installs two locally signed apps in `~/Applications`. Your existing Orca installation stays where it is.

| App                    | When to open it                                              |
| ---------------------- | ------------------------------------------------------------ |
| **Orca Patchable**     | Your daily work and the agent session that edits your clone  |
| **Orca Patchable Dev** | A preview with its own profile, dependencies and build files |

## Try a change

Open **Orca Patchable**, add the cloned folder as a project, and start a Codex or Claude session there. Try asking

> Use the Orca Patchable workflow. Make the sidebar more compact, build Dev and test it. Leave Stable running while I review it.

Open **Orca Patchable Dev** to try the change. When you're happy with it, tell your agent

> Commit this patch, install it in Stable and verify the installed version.

Your open Stable window keeps using its existing build. Quit and reopen it when you want the new version. If you need to switch back, run `~/.local/bin/orca-patchable rollback` and reopen Stable. Rollback switches code only. Back up your profile before updates that migrate data.

## Keep your patches

Run `~/.local/bin/orca-patchable sync` from a clean personal branch to replay your commits on the latest distribution. Review the patch comparison and try the result in Dev before installing it. A direct update from an official Orca release is also available.

- [Installation, commands, data and recovery](../config/patchable/README.md)
- [Agent workflow for Codex and Claude](../.agents/skills/orca-patchable/SKILL.md)
- [Upstream Orca documentation](https://github.com/stablyai/orca/tree/v1.4.304) · [MIT license](../LICENSE)

This is a local developer build. It has separate application profiles, and both apps can access your local files, repositories and external agent accounts.
