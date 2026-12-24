import type { ImgHTMLAttributes } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { PanelSidebarContent } from "./PanelSidebarContent";

const state = vi.hoisted(() => ({
  language: "zh",
  pathname: "/panel/operations/releases",
  host: "console.svc.plus",
  user: null as null | {
    role: string;
    groups: string[];
    permissions: string[];
  },
}));
vi.mock("next/navigation", () => ({ usePathname: () => state.pathname }));
vi.mock("next/image", () => ({
  default: ({
    priority: _priority,
    ...props
  }: ImgHTMLAttributes<HTMLImageElement> & { priority?: boolean }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img {...props} alt={props.alt ?? ""} />
  ),
}));
vi.mock("@i18n/LanguageProvider", () => ({
  useLanguage: () => ({ language: state.language }),
}));
vi.mock("@/lib/use-public-navigation", () => ({
  usePublicNavigation: () => ({
    host: state.host,
    consoleOrigin: undefined,
    home: "/",
  }),
}));
vi.mock("@lib/userStore", () => ({
  useUserStore: (selector: (value: unknown) => unknown) =>
    selector({ user: state.user }),
}));

afterEach(() => {
  cleanup();
  state.user = null;
  state.language = "zh";
  state.pathname = "/panel/operations/releases";
  state.host = "console.svc.plus";
});

describe("Operations sidebar", () => {
  it.each(["admin", "operator"])(
    "shows an explicit Operations group to %s",
    (role) => {
      state.user = { role, groups: [], permissions: [] };
      render(<PanelSidebarContent />);
      expect(screen.getByText("平台运维")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "操作中心" })).toHaveAttribute(
        "href",
        "/panel/operations",
      );
      expect(screen.getByRole("link", { name: "发布记录" })).toHaveAttribute(
        "href",
        "/panel/operations/releases",
      );
      expect(screen.getByRole("link", { name: "操作中心" })).not.toHaveClass(
        "xds-is-active",
      );
      expect(screen.getByRole("link", { name: "发布记录" })).toHaveClass(
        "xds-is-active",
      );
    },
  );
  it("keeps Operations hidden from ordinary accounts and guests", () => {
    state.user = { role: "user", groups: [], permissions: [] };
    const view = render(<PanelSidebarContent />);
    expect(screen.queryByText("平台运维")).not.toBeInTheDocument();
    state.user = null;
    view.rerender(<PanelSidebarContent />);
    expect(
      screen.queryByRole("link", { name: "操作中心" }),
    ).not.toBeInTheDocument();
  });
  it("uses canonical English navigation copy", () => {
    state.user = { role: "operator", groups: [], permissions: [] };
    state.language = "en";
    render(<PanelSidebarContent />);
    expect(screen.getByText("Platform Operations")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Operations" })).toHaveAttribute(
      "href",
      "/panel/operations",
    );
  });
  it.each(["Admin", "administrator", "root"])(
    "recognizes administrator group %s even with user base role",
    (group) => {
      state.user = { role: "user", groups: [group], permissions: [] };
      render(<PanelSidebarContent />);
      expect(
        screen.getByRole("link", { name: "操作中心" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "发布记录" }),
      ).toBeInTheDocument();
    },
  );
  it.each(["admin", "operator"])(
    "shows /panel/gateway under admin section to %s and highlights active route",
    (role) => {
      state.user = { role, groups: [], permissions: [] };
      state.pathname = "/panel/gateway";
      render(<PanelSidebarContent />);
      const adminGroup = screen.getByText("运营与管理").parentElement!;
      const gatewayLink = within(adminGroup).getByRole("link", {
        name: "Gateway 分组",
      });
      expect(gatewayLink).toHaveAttribute("href", "/panel/gateway");
      expect(gatewayLink).toHaveClass("xds-is-active");
      if (role === "admin") {
        const agentLink = within(adminGroup).getByRole("link", {
          name: "Agent 分组",
        });
        expect(agentLink).toHaveAttribute("href", "/panel/agent");
        expect(agentLink).not.toHaveClass("xds-is-active");
      }
    },
  );
  it("shows Gateway Groups in English under Admin & Operations and hides it from user/guest", () => {
    state.user = { role: "operator", groups: [], permissions: [] };
    state.language = "en";
    const view = render(<PanelSidebarContent />);
    const adminGroup = screen.getByText("Admin & Operations").parentElement!;
    expect(
      within(adminGroup).getByRole("link", { name: "Gateway Groups" }),
    ).toHaveAttribute("href", "/panel/gateway");

    state.user = { role: "user", groups: [], permissions: [] };
    view.rerender(<PanelSidebarContent />);
    expect(
      screen.queryByRole("link", { name: "Gateway Groups" }),
    ).not.toBeInTheDocument();

    state.user = null;
    view.rerender(<PanelSidebarContent />);
    expect(
      screen.queryByRole("link", { name: "Gateway Groups" }),
    ).not.toBeInTheDocument();
  });
});

describe("Host-aware sidebar branding and filtering", () => {
  it("shows XConnect brand and only XConnect-essential items on xconnect.svc.plus", () => {
    state.host = "xconnect.svc.plus";
    state.pathname = "/panel";
    state.user = { role: "user", groups: [], permissions: [] };

    render(<PanelSidebarContent />);

    expect(screen.getByText("XConnect")).toBeInTheDocument();
    expect(screen.queryByText("XWorkmate")).not.toBeInTheDocument();
    expect(screen.getByText("用户中心")).toBeInTheDocument();
    expect(document.querySelector("img")).toHaveAttribute(
      "src",
      "/marketing/xconnect/brand-mark.png",
    );

    const nav = screen.getByRole("navigation");
    expect(within(nav).getByRole("link", { name: "总览" })).toHaveAttribute(
      "href",
      "/panel",
    );
    expect(
      within(nav).getByRole("link", { name: "订阅计划" }),
    ).toHaveAttribute("href", "/panel/subscription");
    expect(within(nav).getByText("身份平面")).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "个性化" })).toHaveAttribute(
      "href",
      "/panel/appearance",
    );

    for (const hiddenLabel of [
      "FinOps",
      "Cloud hub 拓扑",
      "Cloud hub 产品页",
      "接口集成",
      "AI Aggregator",
      "Team management",
      "XConnect Zero",
      "用户高级配置选型",
    ]) {
      expect(within(nav).queryByText(hiddenLabel)).not.toBeInTheDocument();
    }
  });

  it("hides admin, gateway, and platform-operations items on xconnect.svc.plus even for admins", () => {
    state.host = "XCONNECT.SVC.PLUS:443";
    state.pathname = "/panel";
    state.user = { role: "admin", groups: [], permissions: ["*"] };

    render(<PanelSidebarContent />);

    const nav = screen.getByRole("navigation");
    expect(screen.getByText("XConnect")).toBeInTheDocument();
    expect(within(nav).queryByText("Agent 分组")).not.toBeInTheDocument();
    expect(within(nav).queryByText("Gateway 分组")).not.toBeInTheDocument();
    expect(within(nav).queryByText("平台运维")).not.toBeInTheDocument();
    expect(within(nav).queryByText("用户高级配置选型")).not.toBeInTheDocument();
  });

  it("uses English labels on xconnect.svc.plus without unrelated items", () => {
    state.host = "xconnect.svc.plus";
    state.language = "en";
    state.pathname = "/panel";
    state.user = { role: "user", groups: [], permissions: [] };

    render(<PanelSidebarContent />);

    expect(screen.getByText("XConnect")).toBeInTheDocument();
    expect(screen.queryByText("XWorkmate")).not.toBeInTheDocument();

    const nav = screen.getByRole("navigation");
    expect(within(nav).getByRole("link", { name: "Overview" })).toBeInTheDocument();
    expect(
      within(nav).getByRole("link", { name: "Subscription" }),
    ).toBeInTheDocument();
    expect(within(nav).getByText("LDP")).toBeInTheDocument();
    expect(
      within(nav).getByRole("link", { name: "Appearance" }),
    ).toBeInTheDocument();
    expect(within(nav).queryByText("XConnect Zero")).not.toBeInTheDocument();
    expect(
      within(nav).queryByText("Advanced configuration"),
    ).not.toBeInTheDocument();
    expect(within(nav).queryByText("FinOps")).not.toBeInTheDocument();
    expect(within(nav).queryByText("Team management")).not.toBeInTheDocument();
  });

  it.each(["console.svc.plus", "xworkmate.svc.plus"])(
    "preserves XWorkmate branding and full sidebar items on %s",
    (host) => {
      state.host = host;
      state.pathname = "/panel";
      state.user = { role: "user", groups: [], permissions: [] };

      render(<PanelSidebarContent />);

      expect(screen.getByText("XWorkmate")).toBeInTheDocument();
      expect(screen.queryByText("XConnect")).not.toBeInTheDocument();

      const nav = screen.getByRole("navigation");
      expect(within(nav).getByText("FinOps")).toBeInTheDocument();
      expect(within(nav).getByText("Cloud hub 拓扑")).toBeInTheDocument();
      expect(within(nav).getByText("Cloud hub 产品页")).toBeInTheDocument();
      expect(within(nav).getByText("接口集成")).toBeInTheDocument();
      expect(within(nav).getByText("Team management")).toBeInTheDocument();
      expect(within(nav).getByText("XConnect Zero")).toBeInTheDocument();
      expect(within(nav).getByText("用户高级配置选型")).toBeInTheDocument();
    },
  );
});
