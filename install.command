#!/bin/bash
# Keep Finder launches and Terminal installs in the same clone.
set -euo pipefail
cd "$(dirname "$0")"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

fail() {
  printf 'Orca Patchable: %s\n' "$*" >&2
  exit 1
}

[[ "$(uname -s)" == Darwin ]] || fail "Installation currently requires macOS."
xcode-select -p >/dev/null 2>&1 || fail "Run xcode-select --install, then retry."
[[ -d .git ]] || fail "Clone https://github.com/Edgar-P-yan/orca-patchable.git with Git. A ZIP has no patch history."
python3 -c 'import sys; sys.exit(sys.version_info < (3, 9))' || fail "Install Python 3.9 or newer."
if ! node -e 'process.exit(process.versions.node.split(".")[0] === "24" ? 0 : 1)' 2>/dev/null; then
  for candidate in "$HOME"/.nvm/versions/node/v24.*/bin /opt/homebrew/opt/node@24/bin /usr/local/opt/node@24/bin; do
    if [[ -x "$candidate/node" ]]; then
      export PATH="$candidate:$PATH"
      break
    fi
  done
fi
node -e 'process.exit(process.versions.node.split(".")[0] === "24" ? 0 : 1)' || fail "Install Node.js 24 with npm, then retry."
git var GIT_AUTHOR_IDENT >/dev/null || fail "Set your Git name and email for personal commits."
[[ -z "$(git status --porcelain)" ]] || fail "Commit or set aside your local changes first."
[[ -n "$(git branch --show-current)" ]] || fail "Switch to a local branch first."

version="$(node -p "require('./package.json').packageManager.split('+')[0].split('@')[1]")"
tools="$HOME/.local/share/orca-tools"
export PATH="$HOME/.cache/node/corepack/v1/pnpm/$version:$tools/node_modules/.bin:$PATH"
if [[ "$(pnpm --version 2>/dev/null || true)" != "$version" ]]; then
  printf 'Installing pnpm %s under %s\n' "$version" "$tools"
  npm install --prefix "$tools" --no-audit --no-fund --save-exact "pnpm@$version"
fi

if [[ "$(git branch --show-current)" == main ]]; then
  git switch -c my-orca || fail "Switch to your existing personal branch and run the installer there."
fi
./config/patchable/patchable setup
printf '\nInstalled in %s/Applications. Open Orca Patchable and add this folder as a project:\n%s\n' "$HOME" "$PWD"
