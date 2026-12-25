# =======================================================
# all-in-one: static-dashboard + frontend-server standalone
# Global ARGs — 必须在所有 FROM 之前声明
# =======================================================
ARG NODE_BUILDER_IMAGE=node:24-bookworm
ARG NODE_RUNTIME_IMAGE=node:24-slim
ARG PORTAL_BUILD_PROFILE=generic
ARG CONTENTLAYER_BUILD=true
ARG NEXT_PUBLIC_APP_BASE_URL=
ARG NEXT_PUBLIC_SITE_URL=
ARG NEXT_PUBLIC_LOGIN_URL=
ARG NEXT_PUBLIC_DOCS_BASE_URL=
ARG NEXT_PUBLIC_RUNTIME_ENVIRONMENT=
ARG NEXT_PUBLIC_RUNTIME_REGION=
ARG NEXT_PUBLIC_GISCUS_REPO=
ARG NEXT_PUBLIC_GISCUS_REPO_ID=
ARG NEXT_PUBLIC_GISCUS_CATEGORY=
ARG NEXT_PUBLIC_GISCUS_CATEGORY_ID=
ARG NEXT_PUBLIC_PAYPAL_CLIENT_ID=
ARG NEXT_PUBLIC_ANALYTICS_DISABLED=
ARG NEXT_PUBLIC_ANALYTICS_GOOGLE_ID=
ARG NEXT_PUBLIC_ANALYTICS_GTM_ID=
ARG NEXT_PUBLIC_ANALYTICS_BRAND_GOOGLE_ID=
ARG NEXT_PUBLIC_ANALYTICS_BRAND_GTM_ID=
ARG NEXT_PUBLIC_ANALYTICS_CLOUDFLARE_TOKEN=
ARG NEXT_PUBLIC_RELEASE_IMAGE=
ARG NEXT_PUBLIC_RELEASE_TAG=
ARG NEXT_PUBLIC_RELEASE_COMMIT=
ARG NEXT_PUBLIC_RELEASE_VERSION=

# -------------------------------------------------------
# Stage 1 — Builder (Turbopack + standalone)
# -------------------------------------------------------
FROM ${NODE_BUILDER_IMAGE} AS builder

WORKDIR /app/dashboard

ARG NEXT_PUBLIC_APP_BASE_URL
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_LOGIN_URL
ARG NEXT_PUBLIC_DOCS_BASE_URL
ARG NEXT_PUBLIC_RUNTIME_ENVIRONMENT
ARG NEXT_PUBLIC_RUNTIME_REGION
ARG NEXT_PUBLIC_GISCUS_REPO
ARG NEXT_PUBLIC_GISCUS_REPO_ID
ARG NEXT_PUBLIC_GISCUS_CATEGORY
ARG NEXT_PUBLIC_GISCUS_CATEGORY_ID
ARG NEXT_PUBLIC_PAYPAL_CLIENT_ID
ARG NEXT_PUBLIC_ANALYTICS_DISABLED
ARG NEXT_PUBLIC_ANALYTICS_GOOGLE_ID
ARG NEXT_PUBLIC_ANALYTICS_GTM_ID
ARG NEXT_PUBLIC_ANALYTICS_BRAND_GOOGLE_ID
ARG NEXT_PUBLIC_ANALYTICS_BRAND_GTM_ID
ARG NEXT_PUBLIC_ANALYTICS_CLOUDFLARE_TOKEN
ARG NEXT_PUBLIC_RELEASE_IMAGE
ARG NEXT_PUBLIC_RELEASE_TAG
ARG NEXT_PUBLIC_RELEASE_COMMIT
ARG NEXT_PUBLIC_RELEASE_VERSION
ARG PORTAL_BUILD_PROFILE

ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PRIVATE_TURBOPACK=1 \
    NEXT_PUBLIC_APP_BASE_URL=${NEXT_PUBLIC_APP_BASE_URL} \
    NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL} \
    NEXT_PUBLIC_LOGIN_URL=${NEXT_PUBLIC_LOGIN_URL} \
    NEXT_PUBLIC_DOCS_BASE_URL=${NEXT_PUBLIC_DOCS_BASE_URL} \
    NEXT_PUBLIC_RUNTIME_ENVIRONMENT=${NEXT_PUBLIC_RUNTIME_ENVIRONMENT} \
    NEXT_PUBLIC_RUNTIME_REGION=${NEXT_PUBLIC_RUNTIME_REGION} \
    NEXT_PUBLIC_GISCUS_REPO=${NEXT_PUBLIC_GISCUS_REPO} \
    NEXT_PUBLIC_GISCUS_REPO_ID=${NEXT_PUBLIC_GISCUS_REPO_ID} \
    NEXT_PUBLIC_GISCUS_CATEGORY=${NEXT_PUBLIC_GISCUS_CATEGORY} \
    NEXT_PUBLIC_GISCUS_CATEGORY_ID=${NEXT_PUBLIC_GISCUS_CATEGORY_ID} \
    NEXT_PUBLIC_PAYPAL_CLIENT_ID=${NEXT_PUBLIC_PAYPAL_CLIENT_ID} \
    NEXT_PUBLIC_ANALYTICS_DISABLED=${NEXT_PUBLIC_ANALYTICS_DISABLED} \
    NEXT_PUBLIC_ANALYTICS_GOOGLE_ID=${NEXT_PUBLIC_ANALYTICS_GOOGLE_ID} \
    NEXT_PUBLIC_ANALYTICS_GTM_ID=${NEXT_PUBLIC_ANALYTICS_GTM_ID} \
    NEXT_PUBLIC_ANALYTICS_BRAND_GOOGLE_ID=${NEXT_PUBLIC_ANALYTICS_BRAND_GOOGLE_ID} \
    NEXT_PUBLIC_ANALYTICS_BRAND_GTM_ID=${NEXT_PUBLIC_ANALYTICS_BRAND_GTM_ID} \
    NEXT_PUBLIC_ANALYTICS_CLOUDFLARE_TOKEN=${NEXT_PUBLIC_ANALYTICS_CLOUDFLARE_TOKEN} \
    NEXT_PUBLIC_RELEASE_IMAGE=${NEXT_PUBLIC_RELEASE_IMAGE} \
    NEXT_PUBLIC_RELEASE_TAG=${NEXT_PUBLIC_RELEASE_TAG} \
    NEXT_PUBLIC_RELEASE_COMMIT=${NEXT_PUBLIC_RELEASE_COMMIT} \
    NEXT_PUBLIC_RELEASE_VERSION=${NEXT_PUBLIC_RELEASE_VERSION}

# ---------------------------
# 基础镜像升级到最新
# ---------------------------
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl git rsync \
    && apt-get upgrade -y \
    && rm -rf /var/lib/apt/lists/* \
    && corepack enable \
    && corepack prepare yarn@4.12.0 --activate

COPY . .
RUN find . -name "package-lock.json" -delete
RUN if [ "$PORTAL_BUILD_PROFILE" != "generic" ]; then echo "Dockerfile builds only the generic Portal image" >&2; exit 2; fi && \
    yarn install --immutable && \
    yarn build:static-dashboard && \
    yarn build:frontend-server:node

# -------------------------------------------------------
# Stage 2 — Runtime (极致瘦身)
# -------------------------------------------------------
FROM ${NODE_RUNTIME_IMAGE} AS runner

WORKDIR /app/dashboard/

# RUNTIME_ENV / REGION 刻意不在这里赋值 —— 由运行时(compose 的
# environment: 或 docker run -e)注入。
#
# 这里原本写着 RUNTIME_ENV=prod。runtime-loader 解析环境的第一级就是
# process.env.RUNTIME_ENV, 所以每一个镜像不论构建来源, 启动即以生产身份
# 运行、连生产认证服务 —— SIT / UAT / 本地全都如此, 且不报任何错。
#
# 镜像不应该知道自己会被部署到哪里: 同一个 digest 要能部署到任意环境, 环境
# 是部署时的事实, 不是构建时的属性。不赋值时 loader 会落到它自己的默认值
# (dev), 那是安全的方向 —— 猜错成 dev 只是连不上, 猜错成 prod 会把测试流量
# 打进生产。
ENV NODE_ENV=production \
    PORT=3000 \
    NEXT_TELEMETRY_DISABLED=1 \
    DD_TRACE_ENABLED=false \
    OTEL_SDK_DISABLED=true \
    TRACING_PROVIDER=none

# ---------------------------
# 安装 tini（修复子进程 + 更快退出）
# 基础镜像升级到最新
# ---------------------------
RUN apt-get update \
    && apt-get install -y --no-install-recommends tini ca-certificates nginx \
    && apt-get dist-upgrade -y \
    && apt-get install -y --no-install-recommends --only-upgrade libpam-modules libpam-modules-bin libpam-runtime libpam0g zlib1g \
    && rm -rf /var/lib/apt/lists/*

# ---------------------------
# 导入 standalone 的运行产物
# ---------------------------
COPY --from=builder /app/dashboard/.next/standalone ./
COPY --from=builder /app/dashboard/.next/static ./static
COPY --from=builder /app/dashboard/public ./public
# Turbopack's compiled instrumentation entrypoint loads server chunks that are
# not included by the standalone file trace. Keep the matching chunk set with
# it or the runtime fails before serving any request.
COPY --from=builder /app/dashboard/.next/server/chunks ./.next/server/chunks
# Turbopack externalizes Node-only OpenTelemetry hooks behind hashed aliases
# under .next/node_modules. Preserve those aliases and their small dependency
# closure; the standalone file trace does not include instrumentation.ts.
COPY --from=builder /app/dashboard/.next/node_modules ./.next/node_modules
COPY --from=builder /app/dashboard/node_modules/require-in-the-middle ./node_modules/require-in-the-middle
COPY --from=builder /app/dashboard/node_modules/import-in-the-middle ./node_modules/import-in-the-middle
COPY --from=builder /app/dashboard/node_modules/debug ./node_modules/debug
COPY --from=builder /app/dashboard/node_modules/module-details-from-path ./node_modules/module-details-from-path
COPY --from=builder /app/dashboard/node_modules/cjs-module-lexer ./node_modules/cjs-module-lexer
COPY --from=builder /app/dashboard/node_modules/es-module-lexer ./node_modules/es-module-lexer
COPY --from=builder /app/dashboard/node_modules/ms ./node_modules/ms
COPY --from=builder /app/dashboard/node_modules/supports-color ./node_modules/supports-color
COPY --from=builder /app/dashboard/node_modules/has-flag ./node_modules/has-flag
ARG ENABLE_APM=true
ENV APM_COMPILED=${ENABLE_APM}
COPY --from=builder /app/dashboard/node_modules/dd-trace ./node_modules/dd-trace
COPY --from=builder /app/dashboard/node_modules/dc-polyfill ./node_modules/dc-polyfill
COPY --from=builder /app/dashboard/node_modules/opentracing ./node_modules/opentracing
# Next's standalone trace excludes the compiled instrumentation entrypoint.
# Copy it explicitly so the runtime server executes instrumentation.ts before
# accepting requests when APM/OTel is explicitly enabled.
COPY --from=builder /app/dashboard/.next/server/instrumentation.js ./.next/server/instrumentation.js

# ---------------------------
# static-dashboard + unified ingress
# ---------------------------
COPY --from=builder /app/dashboard/static-dashboard/out /usr/share/nginx/html
COPY --from=builder /app/dashboard/.next/static /usr/share/nginx/html/_next/static
COPY deploy/nginx/all-in-one.conf /etc/nginx/conf.d/default.conf
COPY scripts/ddtrace-preload.cjs ./scripts/ddtrace-preload.cjs
RUN if [ "$ENABLE_APM" != "true" ]; then \
      rm -rf ./node_modules/dd-trace ./node_modules/@datadog ./node_modules/dc-polyfill ./node_modules/opentracing \
             ./node_modules/@opentelemetry/sdk-node ./node_modules/@opentelemetry/sdk-trace-base ./node_modules/@opentelemetry/sdk-trace-node \
             ./node_modules/@opentelemetry/exporter-trace-otlp-grpc ./node_modules/@opentelemetry/exporter-trace-otlp-proto \
             ./node_modules/@opentelemetry/otlp-exporter-base ./node_modules/@opentelemetry/otlp-transformer \
             ./node_modules/@opentelemetry/instrumentation-http ./node_modules/@opentelemetry/instrumentation-undici \
             ./node_modules/require-in-the-middle ./node_modules/import-in-the-middle \
             ./scripts/ddtrace-preload.cjs; \
    fi && \
    rm -rf ./node_modules/next/dist/compiled/@vercel/og && \
    find ./node_modules -type f \( -name "*.map" -o -name "*.md" -o -name "*.ts" ! -name "*.d.ts" \) -delete 2>/dev/null || true
COPY scripts/start-all-in-one.sh /usr/local/bin/start-all-in-one
RUN chmod +x /usr/local/bin/start-all-in-one

# ---------------------------
# 额外瘦身（可减少 15–40 MB）
# ---------------------------
#RUN rm -rf node_modules/next/dist/compiled/@vercel/og/* \
#    && rm -rf node_modules/sharp/vendor/* \
#    && find node_modules -name "*.md" -delete \
#    && find node_modules -name "*.map" -delete

# （如果 Edge Runtime 里用不到 font/SWC 也可移除，比现在更狠）

EXPOSE 8080

ENTRYPOINT ["/usr/bin/tini", "--"]

CMD ["/usr/local/bin/start-all-in-one"]
