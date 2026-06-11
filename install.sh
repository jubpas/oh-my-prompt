#!/usr/bin/env bash
#
# install.sh — build the `th` CLI and install it to ~/.local/bin.
#
# Compiles src/cli/th.ts into a self-contained dist/th.js via `bun build`,
# then copies it to ~/.local/bin/th and marks it executable. No sudo required.

set -eu

# Resolve the project root (the directory holding this script) so the relative
# build path works regardless of the caller's current working directory.
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

INSTALL_DIR="$HOME/.local/bin"
TARGET="$INSTALL_DIR/th"

# 1. Build the self-contained CLI bundle. If the build fails, abort with exit 1.
echo "Building th CLI..."
if ! bun build src/cli/th.ts --outfile dist/th.js --target bun; then
  echo "install.sh: error: 'bun build' failed; aborting." >&2
  exit 1
fi

# 2. Ensure the install directory exists.
mkdir -p "$INSTALL_DIR"

# 3. Install the bundle as an executable `th` command (copy, not symlink, so the
#    binary is self-contained and survives moving/removing the source tree).
cp dist/th.js "$TARGET"
chmod +x "$TARGET"

# 4. Report success and remind the user about PATH and required env vars.
echo "th installed to ~/.local/bin/th — make sure ~/.local/bin is in your PATH"
echo ""
echo "Required environment variable:"
echo "  THAI_REWRITE_API_KEY    API key for the LLM provider (required for rewriting)"
