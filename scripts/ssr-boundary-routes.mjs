/**
 * SSR boundary 路由表的唯一解析入口。
 *
 * 真相来自 GitOps 下发的 EdgeRoutingConfig（本地 fixture:
 * config/cloudflare-boundaries.json）里的 route_suffixes —— 也就是
 * frontend-router 真正用来分发请求的那张表。构建脚本用它决定每个 boundary
 * 打包哪些页面，守卫脚本用它判断跨界链接，客户端用它（构建期注入）决定
 * BoundaryLink 渲染 <Link> 还是 <a>。三处同源，不会漂移。
 */

/**
 * route_suffixes（`/panel*`、`/*`、`/xworkmate`、`/xworkmate/*`、`/_edge/console/*`）
 * → [{ prefix, boundary, exact? }]。
 * `/_edge/*` 是各 boundary 自己的静态资产命名空间，不参与页面归属。
 * 带尾随 `*` 的条目按 startsWith 前缀匹配，不带 `*` 的条目按精确路径匹配
 * （如 `/xworkmate` 只匹配 `/xworkmate`，不吞掉 `/xworkmate-suite`）。
 * 长前缀优先，同等长度时精确匹配优先。
 */
export function buildBoundaryRoutes(boundaryConfigs) {
  const routes = [];
  for (const [id, config] of Object.entries(boundaryConfigs ?? {})) {
    for (const suffix of config?.route_suffixes ?? []) {
      if (typeof suffix !== "string" || suffix.startsWith("/_edge/")) continue;
      const isWildcard = suffix.endsWith("*");
      const prefix = isWildcard ? suffix.slice(0, -1) : suffix;
      if (!prefix.startsWith("/")) continue;
      const route = { prefix: prefix === "" ? "/" : prefix, boundary: id };
      if (!isWildcard) route.exact = true;
      routes.push(route);
    }
  }
  return routes.sort((a, b) => {
    if (b.prefix.length !== a.prefix.length) return b.prefix.length - a.prefix.length;
    return Number(Boolean(b.exact)) - Number(Boolean(a.exact));
  });
}

/** app 目录下的文件路径 → 它对外的 URL 路径（去掉文件名和 (route group)）。 */
export function routeUrlPath(relativePath) {
  const segments = relativePath
    .split("/")
    .slice(0, -1)
    .filter((segment) => !(segment.startsWith("(") && segment.endsWith(")")));
  return `/${segments.join("/")}`;
}

export function resolveBoundaryForPath(pathname, routes) {
  for (const route of routes) {
    if (route.prefix === "/" && !route.exact) continue;
    if (route.exact) {
      if (pathname === route.prefix) return route.boundary;
      continue;
    }
    if (pathname.startsWith(route.prefix)) return route.boundary;
  }
  return routes.find((route) => route.prefix === "/" && !route.exact)?.boundary;
}
