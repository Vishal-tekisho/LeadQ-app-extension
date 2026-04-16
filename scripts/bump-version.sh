#!/usr/bin/env bash
# scripts/bump-version.sh — Bump LeadQ version across package.json + wxt.config.ts
#
# Usage:  bash scripts/bump-version.sh patch|minor|major
#
# What it does:
#   1. Reads current version from leadq-extension/package.json
#   2. Increments the correct semver component
#   3. Writes the new version back to package.json
#   4. Updates the version field in wxt.config.ts manifest block
#   5. Commits and tags with vX.Y.Z
#
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PACKAGE_JSON="$REPO_ROOT/leadq-extension/package.json"
WXT_CONFIG="$REPO_ROOT/leadq-extension/wxt.config.ts"

# ── Validate arg ───────────────────────────────────────────────────────────────
BUMP="${1:-}"
if [[ "$BUMP" != "patch" && "$BUMP" != "minor" && "$BUMP" != "major" ]]; then
  echo "Usage: $0 patch|minor|major" >&2
  exit 1
fi

# ── Read current version ───────────────────────────────────────────────────────
CURRENT=$(node -p "require('$PACKAGE_JSON').version")
echo "Current version: $CURRENT"

IFS='.' read -r MAJOR MINOR PATCH <<< "$CURRENT"

# ── Calculate new version ──────────────────────────────────────────────────────
case "$BUMP" in
  major) MAJOR=$((MAJOR + 1)); MINOR=0; PATCH=0 ;;
  minor) MINOR=$((MINOR + 1)); PATCH=0 ;;
  patch) PATCH=$((PATCH + 1)) ;;
esac

NEW_VERSION="${MAJOR}.${MINOR}.${PATCH}"
echo "New version:     $NEW_VERSION"

# ── Update package.json ────────────────────────────────────────────────────────
node -e "
const fs = require('fs');
const pkg = JSON.parse(fs.readFileSync('$PACKAGE_JSON', 'utf8'));
pkg.version = '$NEW_VERSION';
fs.writeFileSync('$PACKAGE_JSON', JSON.stringify(pkg, null, 2) + '\n');
"
echo "Updated package.json"

# ── Update wxt.config.ts manifest version field ────────────────────────────────
# Matches:  version: 'X.Y.Z',
sed -i "s/version: '[0-9]\+\.[0-9]\+\.[0-9]\+'/version: '$NEW_VERSION'/" "$WXT_CONFIG"
echo "Updated wxt.config.ts"

# ── Git commit + tag ───────────────────────────────────────────────────────────
cd "$REPO_ROOT"
git add "$PACKAGE_JSON" "$WXT_CONFIG"
git commit -m "chore: bump version to v${NEW_VERSION}"
git tag "v${NEW_VERSION}"

echo ""
echo "Done. To publish:"
echo "  git push --follow-tags"
