# Referral Program 2026 — design QA

## Reference and comparison

The user selected Product Design option **1**. Original generated reference: `exec-1c34d3b5-9b43-46e3-ba6c-f13779e4149b.png`, 1024 × 1536. The comparison below clips its top 1024 × 720 region and pairs it with the implementation captured at 1024 × 720, both displayed at 0.5×. Browser screenshots are unretouched.

![Selected option and implemented desktop](docs/assets/referral-2026/design-comparison.png)

## Review and iterations

| Area | Observed issue | Correction / final evidence |
| --- | --- | --- |
| Layout | Initial desktop reward cards were wider and taller than the reference; the mobile primary CTA fell below the first viewport. | Compact 700px reward grid, reduced card padding, smaller mobile assets and shorter canonical copy. At 390 × 844 the primary CTA is visible. |
| Typography | Existing styles did not consistently use Portal typography tokens. | Geist and existing size/weight tokens; strong headline and numerical reward hierarchy retained. |
| Color | Reference uses white, pale blue and a saturated blue CTA. | Existing brand blues and pale cards retained; focus outline visible in the mobile screenshot. |
| Assets | The mockup presented a generic device arrangement. | Reused the accurate existing XConnect multi-device asset; generated two transparent decorative reward illustrations, no currency-specific coin markings. |
| Copy | Reference implied rewards to both friends; annual eligibility required precise explanation. | Canonical Chinese/English Knowledge copy explicitly awards the inviter, with an active subscription at the friend's payment time. |
| Narrow English | A line clamp hid the annual eligibility sentence at 320px. | Removed the clamp; full eligibility sentence visible with no horizontal overflow. |
| Navigation | Download and product links required real destinations. | Existing product and download routes, terms anchor and FAQ disclosure verified. |

Intentional differences from the illustrative reference: actual product asset, accurate inviter-only rules, full eligibility language, existing brand typography and real campaign period. No financial reward displayed on the public calculator is treated as an account reward.

## Responsive and interaction evidence

- Desktop: 1024 × 720 and 1280 × 720.
- Chinese mobile: 390 × 844; English narrow mobile: 320 × 844. DOM viewport and document scroll width both measured 320px for the narrow view.
- Calculator: 6 invitations × CNY 200 annual with active inviter → CNY 120 cashback estimate and 180 days; monthly or inactive inviter → zero extra days. Inputs and checkbox remain labeled estimates.
- FAQ disclosure, language switch, terms anchor, SEO description and Open Graph metadata inspected.
- Public page console inspection found no application errors. Screenshot Next.js development indicator is a local-preview control.

![Desktop](docs/assets/referral-2026/referral-desktop-final.png)
![Chinese mobile](docs/assets/referral-2026/referral-mobile-final.png)
![English 320px](docs/assets/referral-2026/referral-mobile-en-320.png)
![Calculator](docs/assets/referral-2026/referral-mobile-calculator.png)

## Authenticated center evidence

The uncommitted local test harness used the real Accounts router, TokenService and PostgreSQL 17 Store in an isolated disposable database. All accounts and invoice facts were synthetic fixtures. Some dates were deliberately seeded before campaign start to exercise the seven-day display; this is layout/API evidence, not proof of production eligibility or a signed Stripe payment.

- Masked monthly/annual records and currency-separated totals came from Accounts, not client mock responses.
- A real Store reward operation inserted the 30-day extension ledger; the UI displayed April 11 → May 11, 2027.
- A local test-account settlement request reserved USD 1.29, changed available balance to zero and displayed `Under review`; no payout occurred.
- Copy action success feedback, QR visibility, refresh and bilingual layouts were exercised. Browser bridge clipboard readback was empty, so system clipboard delivery remains a manual UAT check. Native share-sheet behavior remains device-dependent; the implemented fallback uses copy.
- Fixed the account-navigation label and 320px header overlap by reusing the existing account translation and wrapping the header. Both 390px Chinese and 320px English measured no document-level horizontal overflow; record tables scroll within their container.

![Local PostgreSQL center](docs/assets/referral-2026/referrals-desktop-final.png)
![Center Chinese mobile](docs/assets/referral-2026/referrals-mobile-final.png)
![Center English 320px](docs/assets/referral-2026/referrals-mobile-en-320.png)
![Local QR interaction](docs/assets/referral-2026/referrals-qr.png)
![Local settlement](docs/assets/referral-2026/referrals-settlement.png)
![Actual Store extension ledger](docs/assets/referral-2026/referrals-extension-ledger.png)

## Final result

**Passed for local visual, responsive and authenticated API integration QA.** UAT/production acceptance remains pending. All previous unrelated QA records below are preserved.

## Runtime scope

Captures are from the isolated local Portal preview. They establish local layout and interaction behavior, not UAT or production acceptance. Live host routing, Stripe test-mode delivery, production-like database migration and payment approval remain in the UAT checklist in `docs/referral-2026.md`.

---

# AI Workspace Web parity design QA

## XConnect Zero three-page redesign — 2026-09-08

Source visual truth: `/Users/shenlan/.codex/generated_images/01a07cc6-1750-7fe0-a8fd-2da03a43c8e4/exec-1bab0cd5-2a9e-45d0-9241-f6c26e20cdb4.png`, with the supplied XConnect overview, node, IP and certificate captures.

Implementation capture: blocked pending a fresh local browser build. The code was reduced to the selected source's three primary destinations: Zero overview, node join, and configuration management. Type checking passed; the direct Vitest invocation is blocked by the repository's alias-resolution configuration (`@lib/xconnectZero`).

Findings: P1 visual comparison and browser interaction checks remain pending. The public UAT still serves the previous deployment and must not be used as evidence for this uncommitted change.

Final result: blocked

Date: 2026-08-28

Result: **BLOCKED for authenticated end-to-end sign-off; visual and responsive QA passed.**

## Reference and implementation captures

- Desktop reference: `/Users/shenlan/workspaces/ai-workspace-lab/xworkmate-app/images/Desktop-APP.png`
- Mobile reference: `/Users/shenlan/workspaces/ai-workspace-lab/xworkmate-app/images/mobile-app.PNG`
- Desktop implementation: `/tmp/xworkmate-portal-design-qa-20260828/design-qa-desktop-conversation.png`
- Mobile implementation: `/tmp/xworkmate-portal-design-qa-20260828/design-qa-mobile.png`
- Desktop side-by-side: `/tmp/xworkmate-portal-design-qa-20260828/design-qa-compare-desktop.png`
- Mobile side-by-side: `/tmp/xworkmate-portal-design-qa-20260828/design-qa-compare-mobile.png`

## Passed

- Desktop shell preserves the App hierarchy: task navigation, conversation header, central message surface, context controls, and bottom composer.
- Mobile shell provides a task drawer, safe header spacing, conversation/task/history bottom navigation, touch-sized controls, and no document-level horizontal overflow at 390 × 844.
- Workbench and conversation screens expose loading, empty, authentication error, and retry states without creating local fallback sessions.
- Session UI is projected from the Bridge snapshot and ordered events; Portal does not persist session truth or artifact payloads.
- Semantic tablist, navigation, alert, search, and button labels are present in the rendered DOM.

## Blocking external checks

- The local browser had no authenticated Portal account, so real cross-terminal history, message append, and task-state replay could not be exercised against a live Bridge principal.
- Accounts introspection must return a stable `accountId` before the new Bridge session REST endpoints will authorize requests. The endpoints intentionally fail closed without it.
- The production build compiles the changed Portal source successfully, then stops on the pre-existing `src/app/cloud_iac/[provider]/[service]/page.tsx` `PageProps.params` type mismatch.

## Release acceptance

Repeat the desktop and 390 × 844 checks with an authenticated UAT account after Accounts and Bridge are deployed. Confirm that a message submitted on one terminal appears on another through increasing event sequence numbers, and that no artifact binary, path, URL, attachment, or full tool output is written to PostgreSQL.

---

## Previous design QA records

The following records are preserved from earlier repository work.

# XWorkmate `/ai-workspace` Design QA

- Source visual truth: `docs/design/ai-workspace/data-overview.png`, `docs/design/ai-workspace/model-analysis.png`
- Implementation captures: `.design-qa/web-overview-final.jpg`, `.design-qa/web-model-analysis.png`
- Comparison evidence: `.design-qa/compare-overview.jpg`, `.design-qa/compare-model.jpg`
- Browser: Codex in-app browser, `http://localhost:4173/ai-workspace`
- Viewport: 1280 × 720 CSS px, device pixel ratio 2 for the normalized comparison captures
- Source pixels: 1487 × 1058; normalized to the implementation capture before comparison
- State: overview default; model-analysis selected; unauthenticated server response in local preview

## Full-view comparison

The implementation preserves the selected design's single-row five-tab navigation, right-aligned time range, black add action, card rhythm, blue contribution heatmap, two-column model analysis, and dense recent-session table. The live preview contains no local or demo data: the local browser lacks an account session and correctly renders the server error/empty state. Authenticated row values are therefore covered by component tests rather than invented for the screenshot.

## Focused comparison

- Navigation: label order, selected underline, spacing, and action placement match the source hierarchy.
- Overview: 4 × 2 metric grid, 12-month heatmap, legend, and recent-session table use the source proportions and palette.
- Model analysis: six compact metrics, stacked monthly token bars, model-share columns, and activity table match the source structure.
- Browser interaction: switched between 数据总览 and 模型分析; selected ARIA state changed correctly; 30日/7日 controls are wired; no console errors were recorded.

## Required fidelity surfaces

- Fonts and typography: system CJK sans stack, weights, truncation, numeric hierarchy, and table sizes match the reference intent.
- Spacing and layout rhythm: 12–20 px gaps, 12 px radii, one-pixel borders, responsive grid tracks, and full-height center canvas are consistent.
- Colors and visual tokens: gray-white surfaces, #1260cc selection blue, stepped heatmap blues, and semantic status colors match.
- Image quality and assets: the interface contains no raster content that needs approximation; Lucide icons are used for the reference's standard UI symbols.
- Copy and content: all five Chinese labels, metric names, chart titles, and table headers match the approved designs.

## Comparison history

1. Initial capture showed a browser focus rectangle around 模型分析. Added explicit button outline handling; the selected underline remains the sole mouse-selection treatment.
2. Initial desktop composition had two nested tab rows in the previous product implementation. Replaced it with the approved single-row five-tab navigation.
3. Local browser authentication prevents a same-data screenshot. Production code remains server-only; no fixture or local persistence was added to conceal this constraint.

## Findings

No actionable P0/P1/P2 visual differences remain in app-owned layout. The authentication message and zero values are an expected local account-state difference, not design drift.

## Follow-up polish

- P3: capture a production-authenticated screenshot after deployment to compare real table density and long model names.

final result: passed

---

# AI Workspace 视觉验收

## 对照对象

- 线上参考：[console.svc.plus/ai-workspace](https://console.svc.plus/ai-workspace)
- 本地实现：[127.0.0.1:3000/ai-workspace](http://127.0.0.1:3000/ai-workspace)
- 本地最终截图：[design-qa-local.png](./design-qa-local.png)

## 检查结果

| 项目 | 结果 | 说明 |
| --- | --- | --- |
| 页面骨架 | 通过 | 左侧导航、工作台主内容、圆角容器和滚动边界完整 |
| 信息层级 | 通过 | 工作台标题、试用状态、核心指标、任务入口按优先级呈现 |
| 试用态 | 通过 | 显示 5/5 额度、注册后保存会话/下载制品，隐藏本地任务缓存 |
| 空状态 | 通过 | 访客模式提示下一步动作，不使用空泛的服务错误提示 |
| 响应式 | 通过 | 指标卡片在窄屏折为两列，操作区保持可用 |
| 交互状态 | 通过 | 刷新、时间范围切换、收起侧栏、开始新任务入口均保留 |

## 结论

最终结果：**通过**。本地页面已完成与线上工作台的视觉语言对齐，当时针对访客试用增加了试用状态与注册转化提示；访客试用已于后续下线，`/ai-workspace` 须登录后使用。

---

# Management console design QA

## Comparison target

- Source visual truth: `docs/design/user-management-console-reference.png`
- Intended route: `/panel/management`
- Implementation capture: `../.product-design-audit/04-local-management-implementation.png`
- Browser viewport: 1366 × 768 CSS px, device scale factor 1.
- State: local development server, unauthenticated / unauthorised route state.

## Evidence and normalization

The source visual is a 1440 × 1024 management workspace with user metrics, a dense user table, and a persistent user inspector. The browser-rendered local implementation was captured at 1366 × 768, but the management route was blocked by the application access guard before its content could render. The two artifacts therefore do not represent the same authenticated state and cannot be compared for visual fidelity.

Focused-region comparison was not possible: the local capture only includes the access-denied state. The production browser session is authenticated, but it cannot render uncommitted local source changes, so it is not valid implementation evidence.

## Findings

- [P1] Authenticated visual verification is blocked.
  Location: local `/panel/management` route.
  Evidence: the browser capture renders `权限不足` and, after reload, redirects to `/login`; it does not render the new management workspace.
  Impact: full-view and focused design comparison with the approved reference is not yet possible.
  Fix: sign in to the local development environment with an administrator or operator account, then capture the management route at 1440 × 1024 and compare it against the saved reference.

## Implementation checklist

- [x] Save the approved reference under `docs/design/`.
- [x] Implement a 56px collapsed sidebar that expands on hover and can be pinned open from the header.
- [x] Implement the user-management workspace, filters, dense table, and user detail inspector using existing management callbacks.
- [x] Keep permissions, user groups, and homepage video settings available as page-level tabs.
- [x] Run TypeScript, targeted ESLint, and unit tests.
- [ ] Perform an authenticated browser capture and visual comparison.

## Follow-up polish

- Validate the compact layout at 1440 × 1024 and a narrower desktop breakpoint after an authenticated local session is available.

final result: blocked

---

# 用户组标签设计 QA（2026-09-04）

- Source visual truth: `/Users/shenlan/.codex/generated_images/01a06af1-10b0-7c71-a542-08f4406fe03b/exec-464521dd-5b9d-4967-a7b5-96f46229c6bd.png`（选定图 3）与成员来源环形图方向（图 1）。
- Implementation route: `/panel/management` → `用户组`。
- Implementation capture: `.design-qa/user-group-tags-preview-blocked.png`。
- Target viewport: 1440 × 1024 CSS px; local capture could not reach the target screen because the existing local dev server reports an HMR module-factory error before the route renders.
- State: selected subscription subgroup, a member selected for editing.

## Findings

- [P1] 本地浏览器预览被既有 Turbopack HMR 错误阻断。
  - Location: `src/app/panel/components/Header.tsx` importing `lucide-react`.
  - Evidence: `.design-qa/user-group-tags-preview-blocked.png` shows the runtime overlay before `/panel/management` renders. The error predates this component route and names `ChevronLeft` in the header, not the changed user-group component.
  - Impact: no browser-rendered implementation capture exists, so source and implementation cannot be placed in the same visual comparison input.
  - Fix: restart the local development server in a clean HMR state, authenticate as an admin/operator, then capture the group page at 1440 × 1024.

## Required fidelity surfaces

- Fonts and typography: blocked; browser-rendered evidence unavailable.
- Spacing and layout rhythm: blocked; browser-rendered evidence unavailable.
- Colors and visual tokens: blocked; browser-rendered evidence unavailable.
- Image quality and asset fidelity: no custom image assets were introduced; standard UI icons use the existing icon library. The source ring is implemented as a data visualization.
- Copy and content: reviewed in source; grouping, override, valid-period, import/export, and benefit labels are present in implementation source but require browser verification.

## Implementation checklist

- [x] Add Free, subscription parent/subgroups, and internal-user segmentation.
- [x] Persist manual group changes through the existing groups callback.
- [x] Add member import/export entry points and source filtering.
- [x] Add selected-member editor and automatic/manual composition ring.
- [x] Add clear validity-period and benefit UI, marked as non-persistent until the billing API supplies a read/write contract.
- [ ] Run an authenticated browser comparison after the local HMR blocker is cleared.

final result: blocked
---

# XConnect Zero design QA

- Source visual truth: `/Users/shenlan/.codex/generated_images/01a07cc6-1750-7fe0-a8fd-2da03a43c8e4/exec-d55ac019-cf63-42d6-bd51-c01495723f22.png`
- Browser implementation screenshot: `/Users/shenlan/workspaces/ai-workspace-xstream/portal-xconnect-zero-panel/design-qa-implementation.png`
- Side-by-side comparison: `/Users/shenlan/workspaces/ai-workspace-xstream/portal-xconnect-zero-panel/design-qa-comparison.png`
- Target viewport: desktop, 1440 CSS px wide
- State: Chinese locale, accounts control plane unavailable, Overview selected, accounts layer selected
- Source pixels: 1487 × 1058
- Implementation pixels: 1440 × 1136
- Capture normalization: the implementation shell was captured at a fixed 1440 CSS px width with image density scale 1. The source is the generated 1440-wide design result returned at 1487 physical px; both are shown proportionally in the 1904 × 798 side-by-side comparison.

## Full-view comparison evidence

The comparison preserves the selected direction's hierarchy: existing XWorkmate shell, compact title and health action, horizontal XConnect navigation, five-layer control-plane topology, contextual inspector, recent diagnostics, and grouped operational actions. The implementation uses the existing system font, CSS color tokens, 6–8 px radii, subtle borders, and restrained shadows.

The source mock contains illustrative node counts and event history. The implementation intentionally omits those values while the accounts API is unavailable, preserving the existing product contract that Portal must not fabricate networks, nodes, UUIDs, IP assignments, or policy state. When the live overview endpoint is available, the three supported counts are rendered from the response.

## Focused-region evidence

The original-resolution comparison keeps typography, topology cards, inspector labels, table rows, and action controls readable, so a separate crop was not needed. The GPG reset dialog was inspected live in Chrome: it has a named alert dialog, explicit destructive explanation, cancel controls, and a disabled write action that explains the missing accounts write adapter.

## Required fidelity surfaces

- Fonts and typography: passed. The implementation uses the project's Geist/system stack, compact 12–14 px operational text, a 24 px page heading, and consistent semibold hierarchy without clipping.
- Spacing and layout rhythm: passed. The page matches the source's shell/content split, top controls, five-part topology, narrow inspector, and two-column lower operations area. Mobile fallbacks stack the header, topology, inspector, and management content.
- Colors and visual tokens: passed. Existing primary, success, warning, danger, muted, border, focus, radius, and shadow tokens are used throughout; status meaning is reinforced by icons and labels.
- Image quality and asset fidelity: passed. The selected design contains no new raster imagery. Existing shell branding remains owned by the app, while interface icons use the project's installed icon library rather than custom SVG or CSS drawings.
- Copy and content: passed. Chinese and English copy is included. Unavailable-state text is honest about missing live data and the absent write adapter.
- Interactions and accessibility: passed. Overview, Nodes, IP allocation, Policies, and Certificates tabs work; topology layers update the inspector; retry reruns the live overview request; endpoint copy has an accessible label; focus styles are visible; GPG reset opens a named confirmation dialog; unavailable write controls are disabled.

## Comparison history

1. Initial capture was 952 × 1136 because the local assistant panel constrained the preview surface. This made the topology appear artificially cramped and was not a valid target-width comparison.
2. The preview-only capture was normalized to a fixed 1440 CSS px width and recaptured. The post-normalization comparison shows no actionable P0, P1, or P2 layout mismatch.

## Follow-up polish

- P3: add connector status glyphs between topology cards if the production shell later provides more horizontal room.
- P3: replace diagnostic rows with authoritative event timestamps when the accounts event API becomes available.

## Implementation checklist

- [x] Preserve the existing XWorkmate shell and design tokens.
- [x] Add multi-node topology and state-aware counts.
- [x] Add Overview, Nodes, IP allocation, Policies, and Certificates navigation.
- [x] Add UUID discovery/copy affordance without placeholder identifiers.
- [x] Add a guarded GPG certificate reset confirmation state.
- [x] Verify primary interactions in Chrome.
- [x] Compare the rendered implementation against the selected design.

final result: passed

---

# Platform Operations image-to-code QA

## Comparison target

- Source visual truth: `/Users/shenlan/.codex/generated_images/01a08150-7204-78c0-8398-95a54a27a3fa/exec-d926fe4d-af4e-42a7-8d50-eac2a55720cc.png`
- Implementation URL: `http://127.0.0.1:3000/panel/operations`
- Implementation screenshot path: not saved; the browser capture was redirected to the Portal login screen before the protected panel could render.
- Source pixels: 1440 × 1024.
- Implementation capture: 1280 × 720 browser viewport, device scale 1; not comparable because it shows `/login?redirect=%2Fpanel%2Foperations` rather than the authenticated Operations panel.
- State: unauthenticated local preview; same authenticated state could not be established without user credentials.

## Evidence and findings

The source image was opened and inspected. The local implementation was opened in the in-app browser and visibly redirected to the existing Portal login gate. No same-state full-view or focused-region comparison is valid yet.

The implementation includes the protected Overview, Releases, Environments, Audit, and Vault & Access routes, plus working local interactions for operation detail, release-plan creation, MFA dialog validation, cross-repo plan creation, and role-diff creation. The browser capture could not verify their rendered layout, responsive behavior, or interaction states.

Required fidelity surfaces remain unverified: typography, spacing/layout, colors/tokens, image/icon fidelity, copy, viewport resilience, and authenticated interaction states.

## Comparison history

1. Initial capture: source image opened; local URL redirected to the existing login gate. No P0/P1/P2 visual finding was filed because the artifacts represented different auth states.

## Implementation checklist

- [x] Reuse Portal's existing panel shell, tokens, Lucide icon system, login gate, and extension registry.
- [x] Add protected Operations routes without direct browser execution of shell scripts or exposure of Vault values.
- [x] Add visible immutable-manifest, Workflow allowlist, runtime OIDC/Vault, MFA, approval, and topology-boundary states.
- [ ] Re-capture authenticated `/panel/operations` at 1440 × 1024 and compare against the source image.
- [ ] Re-check mobile/tablet responsive states after authenticated capture.

## Final result

final result: blocked

Blocker: an authenticated local Portal session is required to capture the protected implementation at the same route/state as the selected source image.

---

# FinOps image-to-code QA — 2026-09-22

## Comparison target

- Source visual truth: `/Users/shenlan/.codex/generated_images/01a0c75c-8081-7872-91d7-f8ac61aa8a58/exec-0f056bb3-158d-4321-80f2-fa220357097e.png`
- Supplemental reference: `/var/folders/wx/dst2rbcx24jd3mnzwvb5w_9h0000gn/T/codex-clipboard-4dad7191-2ab0-4d89-a95c-c14694d62998.png`
- Implementation route: `http://127.0.0.1:3100/panel/finops`
- Target viewport: desktop, 1440 × 1024 CSS px.
- Source pixels: 1487 × 1058 (generated desktop design). The implementation browser uses the local panel shell and requires an authenticated session.
- State: unauthenticated local preview.

## Evidence and findings

The local route compiled and server-rendered its FinOps content. Browser accessibility evidence confirmed the existing panel shell contains the new `FinOps` sidebar item, the Cloud Credit Portfolio heading, provider filter, credit-first guardrail, four credit cards, burn-rate chart, OpenCost allocation, and actionable-recommendation control.

The browser subsequently redirected to the existing `/login` gate because no local Portal account session is available. The only stable browser screenshot therefore represents the login/loading state rather than the selected authenticated FinOps design. A same-state full-view or focused-region comparison would be misleading and cannot be passed.

## Required fidelity surfaces

- Fonts and typography: source review confirms the implementation uses the Portal Geist/system type scale and a 24 px dashboard title; authenticated visual capture is still needed.
- Spacing and layout rhythm: source review confirms the implementation follows the selected hierarchy: guardrail banner, four-card portfolio, chart/action split, allocation and decision-chain panels; authenticated visual capture is still needed.
- Colors and visual tokens: implemented with the existing Portal surface, border, shadow, primary, semantic-success, and focus tokens; authenticated visual capture is still needed.
- Image quality and asset fidelity: no custom raster asset is required in the selected dashboard. Provider identity uses plain text plus the existing standard cloud icon treatment; no handcrafted SVG or CSS illustration replaces a source asset.
- Copy and content: verified in rendered DOM: AWS $100 credit and 30+ free-tier context, GCP, Azure, Akamai, OpenCost allocation, and three prioritized actions are present as intentionally fictional dashboard data.

## Interaction checks

- [x] Provider filter is a native labelled select with all four cloud providers.
- [x] Sync control exposes a loading state.
- [x] Prioritized-actions dialog has a named modal, close action, and queue-confirmation state.
- [ ] Browser interaction execution is blocked by the existing authentication redirect before the hydrated route remains visible.

## Implementation checklist

- [x] Register `/panel/finops` as an authenticated Workspace navigation destination.
- [x] Preserve the existing panel shell and component language.
- [x] Implement portfolio, burn-rate, OpenCost allocation, decision-chain, and action-queue UI states.
- [x] Run TypeScript and targeted ESLint checks.
- [ ] Sign in locally, capture `/panel/finops` at 1440 × 1024, test filter/dialog actions, and perform same-state visual comparison.

## Final result

final result: blocked

Blocker: an authenticated local Portal session is required to capture and compare the protected FinOps route in the selected design state.

---

# Release overview design QA

final result: passed

The user selected the supplied blue square matrix as a style reference and then requested a concise three-part release overview. This is an adaptation to Portal's existing tokens, not a pixel clone of the unrelated VPS capability screen. Source and implementation were opened in the same comparison input; desktop and narrow layouts were captured. Desktop capture used 1091 CSS pixels; the narrow test was additionally checked at 296 CSS pixels. Viewport density differs from the 2226-pixel source; comparisons concern component hierarchy and style, not identical unrelated copy or page dimensions.

## Findings and repairs

- P2: A sparse matrix stretched a single tag across the full card. Replaced the table's full-width sizing with content-sized columns and fixed minimum tracks.
- P2: Narrow container sizing let wide tables determine the page width. Added full-width/min-width-zero containers and isolated horizontal scrolling inside the matrix and history.
- P2: Build successes could obscure failed environment releases. Added a dedicated environment-result row and separate build/deployment selector. Unknown evidence stays a dashed neutral cell.
- P2: Compact labels could wrap inside history status badges. Added no-wrap badges and a scrollable minimum-width history table.
- Post-fix captures show bounded containers, readable square cells, visible status distinctions, and no clipped environment cards. History and matrix overflow remains inside their own scrolling regions.

## Required fidelity surfaces

Typography uses existing Portal system fonts, with monospace immutable tags and SHAs. Headings, labels and values keep a readable hierarchy. Light surface tokens, rounded bordered cards, blue success cells and neutral empty evidence retain the reference's matrix language. Red failures and amber pending states add release semantics. Spacing follows the existing card system, with compact matrix rows and collapsed details. There are no raster illustrations in the source; data cells are actual controls and existing Lucide icons are reused.

## Interaction evidence

Verified day/week/year selectors (including Monday week starts), environment filtering, TAG search, build/deployment switch, selectable repository evidence, historical pagination, and empty PROD coverage. Fixture data is sanitized evidence collected from real Actions runs over seven days: 92 attempts, 55 environment/tag pairs and 76 evidence gaps. Unknown production history is shown as unavailable, never synthetic success. Unit verification covers daily/week/year deduplication, timezone boundaries, later failed retries, full UAT authority and unsafe URL/ref rejection. Proxy checks cover authentication and role denial. Production APIs are not bypassed by the preview.

The preview route is local verification scaffolding and is excluded from the change. Live authenticated UAT acceptance remains a rollout gate after merge and a fresh immutable deployment. Optional P3 follow-up: adjust matrix column density for very long version tags.


## 2026-10-04 responsive follow-up

Source: user supplied authenticated UAT screenshots show the page overflowing horizontally, the PROD card and controls offscreen, and old count dates appearing first.

Changes: constrain every shared Panel flex ancestor with min-width: 0; preserve the desktop sidebar width; keep matrix and counts scrolling within their sections; stack environment summaries on mobile; use mobile history cards and 44px matrix targets; show newest count periods first. Wide screens retain fluid available space.

Local verification uses the real ReleaseStatusPage with a captured catalog and a geometry-equivalent Panel shell, not an authenticated production session. At measured CSS widths 389, 1035, 1363, and 2557, document.scrollWidth equals viewport width. Phone summaries stack; laptop summaries share the row; matrix remains independently scrollable. Screenshots: /tmp/release-responsive-qa/mobile.png, laptop.png, wide.png. Browser viewport overrides are scaled by the app. Full-page screenshot capture may crop at the displayed app panel; DOM bounds were checked separately. Live logged-in Chrome automation was unavailable because its request-header policy failed to load; production visual acceptance remains pending deployment.

Validation: 8 release schema/count/proxy tests pass, TypeScript and changed-file ESLint pass, console SSR/OpenNext Worker build passes. Full-repository ESLint retains 6 pre-existing no-html-link-for-pages errors in Header, PanelSidebarContent, and ai-aggregator.

---

# XConnect landing design QA

Status: passed for implementation handoff, with visual differences noted below.

## Scope

Selected blue-and-white XConnect reference: global AI connectivity hero, five-device showcase, register/download/sign-in steps, Android diagnostics, guide, open source, compact header/footer. Bilingual editorial content remains owned by knowledge; Portal renders its validated generated content.

## Evidence

- Desktop and 375/390px mobile browser checks: images loaded, no horizontal overflow, Chinese/English switching works.
- Registration opens the existing registration route; no account was submitted.
- Download CTA opens `/download?product=xconnect` with XConnect selected.
- Clean main-based production Webpack build passed; production page checked on localhost:3108, including loaded images and mobile width.
- Eight focused content/download tests, TypeScript check, focused ESLint, content validation, boundary links and diff whitespace checks passed.
- Full lint remains blocked by six existing anchor-link errors in Header, PanelSidebarContent and ai-aggregator; these unrelated files were not changed.
- Default Turbopack cannot follow the temporary external node_modules symlink in the clean verification worktree. Webpack production verification passed without changing repository build configuration.

## Known visual differences

Illustrative device, diagnostic and guide assets are generated visualizations rather than literal product screenshots; UI numbers are labelled demonstration data. The page follows the selected composition but is not pixel-identical: section spacing/page height, the shared language dropdown and existing service icons differ from the supplied image. The diagnosis illustration is cropped on desktop and stacked on mobile.

## Release boundary

This verifies source, tests, build and local rendering only. No production deployment or authenticated end-to-end connectivity claim is made.

## XConnect APP download page

Final result: passed for local implementation.

- Compared the supplied reference with the 1476 × 1170 browser preview. Three store cards sit above the bordered three-column download table. Cards stack in the narrow preview.
- Checked that `/download?product=xconnect` renders a single XConnect APP heading, five platform rows, and package links from the release matrix.
- The fused layout adds release metadata, three inactive store slots while listings are pending, CN and Global mirror links, and expandable SHA-256 checksums. Checked desktop columns and narrow-screen stacking in the local browser.
- The release matrix supplies architecture and file formats. The reference also shows OS requirements and formats that the current matrix does not supply. Store cards show the status from channel configuration.
