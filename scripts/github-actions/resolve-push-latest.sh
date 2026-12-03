#!/usr/bin/env bash
set -euo pipefail

ref="${REF:?REF is required}"
profile="${PORTAL_BUILD_PROFILE:-generic}"
case "${profile}" in
  generic|xconnect) ;;
  *) echo "Unsupported PORTAL_BUILD_PROFILE=${profile}; use generic or xconnect" >&2; exit 1 ;;
esac

if [[ "${ref}" == "refs/heads/main" && "${FEATURE_SIT:-false}" != true ]]; then
  echo "push_latest=true" >> "${GITHUB_OUTPUT}"
else
  echo "push_latest=false" >> "${GITHUB_OUTPUT}"
fi
