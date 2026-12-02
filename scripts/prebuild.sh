#!/usr/bin/env bash
set -euo pipefail

# Prebuild script for console.svc.plus
# This script runs all necessary preparation steps before building the application

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCRIPT_DIR}/.."

echo "======================================"
echo "Starting prebuild process..."
echo "======================================"

# Step 1: Synchronize the Git-backed CMS source. Portal never keeps the
# canonical website copy in its checkout. CI synchronizes before `docker
# build`; local builds pull the default backend when no mirror is present.
if [[ -n "${WEBSITE_CONTENT_REPOSITORY:-}" ]]; then
  echo ""
  echo "[1/4] Synchronizing Git-backed website content..."
  bash scripts/sync-content.sh pull
elif [[ -f "src/content/content-manifest.yaml" ]]; then
  echo ""
  echo "[1/4] Using synchronized Git-backed website content..."
else
  echo ""
  echo "[1/4] Synchronizing default Git-backed website content..."
  bash scripts/sync-content.sh pull
fi

# Step 2: Validate the content contract before generating artifacts.
echo ""
echo "[2/4] Validating website content..."
npx tsx scripts/validate-website-content.ts

# Step 3: Generate the public ebook catalog from its pinned source release.
echo ""
echo "[3/4] Synchronizing the pinned ebook release..."
npx tsx scripts/sync-ebooks.ts

# Step 4: Generate local marketing content artifacts
echo ""
echo "[4/4] Generating marketing content..."
npx tsx scripts/generate-content.ts

echo ""
echo "Generating runtime configuration module..."
node scripts/generate-runtime-config-module.mjs

# Ensure static-dashboard has access to all public assets during static export
if [[ ! -e "static-dashboard/public" && -d "public" ]]; then
  echo ""
  echo "Linking public assets to static-dashboard/public..."
  ln -s ../public static-dashboard/public
fi

# Build contentlayer artifacts used by non-doc pages. Static/Workers builds
# can skip this legacy empty source; the default VPS build keeps it enabled.
if [[ "${SKIP_CONTENTLAYER:-false}" == "true" ]]; then
  echo ""
  echo "Skipping Contentlayer for this optional deployment target."
else
  echo ""
  echo "Building contentlayer..."
  node scripts/build-contentlayer.mjs
fi

echo ""
echo "======================================"
echo "Prebuild complete!"
echo "======================================"
