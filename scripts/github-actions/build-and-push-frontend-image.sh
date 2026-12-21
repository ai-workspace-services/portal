#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

require_env() {
  local key="$1"
  local value="${!key-}"
  if [[ -z "${value}" ]]; then
    echo "Missing required environment variable: ${key}" >&2
    exit 1
  fi
}

require_env IMAGE_REF
require_env CANONICAL_DOMAIN

PORTAL_BUILD_PROFILE="${PORTAL_BUILD_PROFILE:-generic}"
case "${PORTAL_BUILD_PROFILE}" in
  generic) dockerfile="${REPO_ROOT}/Dockerfile" ;;
  xconnect) dockerfile="${REPO_ROOT}/Dockerfile.frontend-server" ;;
  *)
    echo "Unsupported PORTAL_BUILD_PROFILE=${PORTAL_BUILD_PROFILE}; use generic or xconnect" >&2
    exit 1
    ;;
esac

sync_website_content() {
  if [[ -z "${WEBSITE_CONTENT_REPOSITORY:-}" ]]; then
    if [[ "${REQUIRE_EXTERNAL_WEBSITE_CONTENT:-false}" == "true" ]]; then
      echo "WEBSITE_CONTENT_REPOSITORY is required for this build" >&2
      exit 1
    fi
    echo "Using website content bundled with the Portal checkout"
    return
  fi

  echo "Synchronizing website content from the Git backend"
  (
    cd "${REPO_ROOT}"
    bash scripts/sync-content.sh pull
  )
}

sync_website_content

BUILD_ARGS_FILE="$(mktemp)"
trap 'rm -f "${BUILD_ARGS_FILE}"' EXIT

"${SCRIPT_DIR}/render-frontend-build-args.sh" --stdout > "${BUILD_ARGS_FILE}"

build_args=()
while IFS= read -r line; do
  if [[ -z "${line}" ]]; then
    continue
  fi
  build_args+=(--build-arg "${line}")
done < "${BUILD_ARGS_FILE}"

tag_args=(--tag "${IMAGE_REF}")
if [[ "${GITHUB_EVENT_NAME:-}" != "pull_request" && "${PUSH_LATEST:-false}" == "true" ]]; then
  require_env IMAGE_LATEST_REF
  tag_args+=(--tag "${IMAGE_LATEST_REF}")
fi

metadata_args=()
if [[ -n "${IMAGE_METADATA_FILE:-}" ]]; then
  metadata_args+=(--metadata-file "${IMAGE_METADATA_FILE}")
fi
# Pull requests validate the same image build locally, without publishing a
# candidate or producing release provenance. Release events keep --push.
output_arg=--push
if [[ "${GITHUB_EVENT_NAME:-}" == "pull_request" ]]; then
  output_arg=--load
fi

docker buildx build \
  --platform "${DOCKER_PLATFORM:-linux/amd64}" \
  --file "${dockerfile}" \
  "${tag_args[@]}" \
  "${build_args[@]}" \
  "${metadata_args[@]}" \
  "${output_arg}" \
  "${REPO_ROOT}"
