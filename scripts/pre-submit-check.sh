#!/usr/bin/env bash
# scripts/pre-submit-check.sh — Pre-flight validation before Chrome Web Store submission
#
# Usage:  bash scripts/pre-submit-check.sh
#
# Checks:
#   1. Manifest version matches package.json version
#   2. No console.log calls in .output/ JS
#   3. Zip artifact is < 10 MB
#   4. Permissions only from the approved list
#   5. No .env files packaged in the zip
#
set -uo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
EXTENSION_DIR="$REPO_ROOT/leadq-extension"
OUTPUT_DIR="$EXTENSION_DIR/.output/chrome-mv3"
PACKAGE_JSON="$EXTENSION_DIR/package.json"
MANIFEST_JSON="$OUTPUT_DIR/manifest.json"

PASS=true

# ── Helpers ────────────────────────────────────────────────────────────────────
ok()   { echo "  PASS ✓  $1"; }
fail() { echo "  FAIL ✗  $1"; PASS=false; }

echo ""
echo "LeadQ Pre-Submit Checks"
echo "══════════════════════════════════════════════════════"

# Guard: output must exist
if [[ ! -d "$OUTPUT_DIR" ]]; then
  echo "  ERROR: $OUTPUT_DIR not found. Run 'pnpm run build' first." >&2
  exit 1
fi
if [[ ! -f "$MANIFEST_JSON" ]]; then
  echo "  ERROR: manifest.json not found at $MANIFEST_JSON" >&2
  exit 1
fi

# ── Check 1: Version consistency ───────────────────────────────────────────────
echo ""
echo "Check 1 — Version matches package.json"
PKG_VERSION=$(node -p "require('$PACKAGE_JSON').version")
MANIFEST_VERSION=$(node -p "require('$MANIFEST_JSON').version")
if [[ "$PKG_VERSION" == "$MANIFEST_VERSION" ]]; then
  ok "package.json ($PKG_VERSION) == manifest.json ($MANIFEST_VERSION)"
else
  fail "Version mismatch: package.json=$PKG_VERSION, manifest.json=$MANIFEST_VERSION"
fi

# ── Check 2: No console.log in output ──────────────────────────────────────────
echo ""
echo "Check 2 — No console.log in .output/"
CONSOLE_HITS=$(grep -rl "console\.log" "$OUTPUT_DIR" --include="*.js" 2>/dev/null || true)
if [[ -z "$CONSOLE_HITS" ]]; then
  ok "No console.log found in .output/"
else
  fail "console.log found in:"
  while IFS= read -r f; do
    echo "         $f"
  done <<< "$CONSOLE_HITS"
fi

# ── Check 3: Zip < 10 MB ───────────────────────────────────────────────────────
echo ""
echo "Check 3 — Zip artifact < 10 MB"
ZIP_FILE=$(ls "$EXTENSION_DIR/.output/"*.zip 2>/dev/null | head -1)
if [[ -z "$ZIP_FILE" ]]; then
  fail "No .zip found in $EXTENSION_DIR/.output/ — run 'pnpm zip' first"
else
  ZIP_SIZE=$(stat -c%s "$ZIP_FILE" 2>/dev/null || stat -f%z "$ZIP_FILE")
  ZIP_KB=$(( ZIP_SIZE / 1024 ))
  MAX_SIZE=$(( 10 * 1024 * 1024 ))
  if [[ "$ZIP_SIZE" -lt "$MAX_SIZE" ]]; then
    ok "$(basename "$ZIP_FILE") is ${ZIP_KB} KB (limit: 10240 KB)"
  else
    fail "$(basename "$ZIP_FILE") is ${ZIP_KB} KB — exceeds 10 MB limit"
  fi
fi

# ── Check 4: Permissions only from approved list ───────────────────────────────
echo ""
echo "Check 4 — Permissions from approved list only"
APPROVED=("activeTab" "scripting" "storage" "identity" "notifications")
ACTUAL_PERMS=$(node -p "
  const m = require('$MANIFEST_JSON');
  JSON.stringify((m.permissions || []).concat(m.optional_permissions || []))
")
UNAPPROVED=()
for perm in $(echo "$ACTUAL_PERMS" | node -e "
  const d = require('fs').readFileSync('/dev/stdin','utf8').trim();
  console.log(JSON.parse(d).join('\n'));
"); do
  FOUND=false
  for a in "${APPROVED[@]}"; do
    [[ "$perm" == "$a" ]] && FOUND=true && break
  done
  [[ "$FOUND" == false ]] && UNAPPROVED+=("$perm")
done
if [[ ${#UNAPPROVED[@]} -eq 0 ]]; then
  ok "All permissions in approved list: ${APPROVED[*]}"
else
  fail "Unapproved permissions: ${UNAPPROVED[*]}"
fi

# ── Check 5: No .env files in zip ──────────────────────────────────────────────
echo ""
echo "Check 5 — No .env files in zip"
if [[ -z "$ZIP_FILE" ]]; then
  fail "Skipped — no zip file found (see Check 3)"
else
  ENV_IN_ZIP=$(unzip -l "$ZIP_FILE" 2>/dev/null | grep -E "\.env" || true)
  if [[ -z "$ENV_IN_ZIP" ]]; then
    ok "No .env files found in zip"
  else
    fail ".env files found in zip:"
    echo "$ENV_IN_ZIP"
  fi
fi

# ── Summary ────────────────────────────────────────────────────────────────────
echo ""
echo "══════════════════════════════════════════════════════"
if [[ "$PASS" == true ]]; then
  echo "All checks passed. Ready for submission."
  echo ""
  exit 0
else
  echo "One or more checks failed. Fix issues before submitting."
  echo ""
  exit 1
fi
