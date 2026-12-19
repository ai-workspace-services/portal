import { expect, test, type Page } from "@playwright/test";

const LOCALES = [
  {
    code: "zh",
    h1: "开放的 AI 工作空间与互联工具",
    download: "下载中心",
    architecture: "开放架构",
  },
  {
    code: "en",
    h1: "Open AI Workspace & Connectivity Tools",
    download: "Download Center",
    architecture: "Open Architecture",
  },
] as const;

const OFFERINGS = ["XWorkmate", "XConnect", "XConnect Zero", "Open Platform"];

const REPOS = [
  "ai-workspace-lab/xworkmate-app",
  "ai-workspace-xstream/xconnect-app",
  "ai-workspace-xstream/xconnect-one",
  "ai-workspace-infra/platform-ops-toolkit",
];

function goalRow(page: Page, name: string) {
  return page
    .locator("button[aria-expanded]")
    .filter({ hasText: name })
    .filter({ hasNotText: name === "XConnect" ? "XConnect Zero" : /^$/ })
    .first();
}

test.describe("Marketing homepage experience", () => {
  for (const locale of LOCALES) {
    test.describe(`${locale.code}`, () => {
      test.beforeEach(async ({ page }) => {
        await page.goto("/");
        await page.getByRole("combobox").selectOption(locale.code);
      });

      test("shows the new hero with company attribution", async ({ page }) => {
        await expect(
          page.getByRole("heading", { level: 1, name: locale.h1 }),
        ).toBeVisible();
        await expect(
          page.getByTestId("hero-company-attribution"),
        ).toContainText("XWork Technologies LLC");
      });

      test("links the top navigation Download Center to /download", async ({
        page,
      }) => {
        await expect(
          page
            .locator("nav")
            .getByRole("link", { name: locale.download })
            .first(),
        ).toHaveAttribute("href", "/download");
      });

      test("switches between the four goal accordion rows", async ({
        page,
      }) => {
        for (const name of OFFERINGS) {
          await expect(goalRow(page, name)).toBeVisible();
        }
        await expect(goalRow(page, "XWorkmate")).toHaveAttribute(
          "aria-expanded",
          "true",
        );

        for (const name of OFFERINGS.slice(1)) {
          await goalRow(page, name).click();
          await expect(goalRow(page, name)).toHaveAttribute(
            "aria-expanded",
            "true",
          );
          for (const other of OFFERINGS.filter((n) => n !== name)) {
            await expect(goalRow(page, other)).toHaveAttribute(
              "aria-expanded",
              "false",
            );
          }
        }
      });

      test("renders the four-hexagon open architecture", async ({ page }) => {
        await expect(page.getByText(locale.architecture).first()).toBeVisible();
        const layers =
          locale.code === "zh"
            ? ["模型层", "智能体层", "工具层", "平台层"]
            : ["Model Layer", "Agent Layer", "Tool Layer", "Platform Layer"];
        for (const layer of layers) {
          await expect(page.getByText(layer).first()).toBeVisible();
        }
      });

      test("links the open-source repositories and product pages", async ({
        page,
      }) => {
        for (const repo of REPOS) {
          await expect(
            page.locator(`a[href*="github.com/${repo}"]`).first(),
          ).toBeAttached();
        }
        for (const slug of [
          "xworkmate",
          "xconnect",
          "xconnect-zero",
          "open-platform",
        ]) {
          await expect(
            page.locator(`a[href="/products/${slug}"]`).first(),
          ).toBeAttached();
        }
      });

      test("never mentions svc.plus on the homepage", async ({ page }) => {
        const text = await page.locator("body").innerText();
        expect(text).not.toMatch(/svc\.plus/i);
        const hrefs = await page
          .locator("a[href]")
          .evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""));
        expect(hrefs.filter((href) => /svc\.plus/i.test(href))).toEqual([]);
      });
    });
  }
});
