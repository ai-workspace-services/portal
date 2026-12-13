#!/usr/bin/env bash
set -euo pipefail

event_name="${EVENT_NAME:?EVENT_NAME is required}"
input_environment="${INPUT_ENVIRONMENT:-}"
ref_name="${REF_NAME:-}"

# Portal 只构建并推送不可变镜像。SIT/UAT 目标状态由 GitOps PR 更新，
# Flux reconciles HelmRelease，Flagger 分阶段调节 Canary 流量。
#
# deployment_environment 仍然要留: build job 用它设
# NEXT_PUBLIC_RUNTIME_ENVIRONMENT, 那是编译进前端产物的值, 属于构建输入
# 而不是部署输入。
# workflow_dispatch 的显式选择优先于任何 ref 推断。
if [[ "${event_name}" == "workflow_dispatch" && -n "${input_environment:-}" ]]; then
  environment="${input_environment}"
elif [[ "${event_name}" == "pull_request" ]]; then
  environment="sit"
elif [[ "${ref_name}" == "main" ]]; then
  environment="uat"
elif [[ "${ref_name}" == prod-* ]]; then
  environment="prod"
elif [[ "${ref_name}" == sit-* ]]; then
  environment="sit"
elif [[ "${ref_name}" == uat-* || "${ref_name}" == *daily-build-* ]]; then
  environment="uat"
elif [[ "${ref_name}" == release/* || "${REF_TYPE:-}" == "tag" ]]; then
  environment="prod"
else
  # Vault OIDC roles for uat and prod require main or release/* refs.
  # Custom or feature branches must use sit to satisfy Vault claim validation.
  environment="sit"
fi

case "${environment}" in
  sit|uat|prod) ;;
  *)
    echo "Unsupported deployment environment: ${environment}. Use sit, uat, or prod." >&2
    exit 1
    ;;
esac

printf 'deployment_environment=%s\n' "${environment}" >> "${GITHUB_OUTPUT}"
