import React from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ConnectedAccountsCard from "../ConnectedAccountsCard";

const state = vi.hoisted(() => ({
  params: new URLSearchParams(),
  data: undefined as unknown,
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => state.params }));
vi.mock("swr", () => ({ default: () => ({ data: state.data }) }));

describe("ConnectedAccountsCard", () => {
  beforeEach(() => {
    state.params = new URLSearchParams();
    state.data = { identities: [{ provider: "github" }] };
  });

  it("lists linked state and bind URLs per provider", () => {
    render(<ConnectedAccountsCard zh />);
    expect(screen.getByText("关联第三方登录")).toBeInTheDocument();
    expect(screen.getByText("Apple（国际版）")).toBeInTheDocument();
    expect(screen.getByText("已绑定")).toBeInTheDocument();
    expect(screen.getAllByText("绑定")).toHaveLength(2);
    expect(screen.getByLabelText("绑定 Google")).toHaveAttribute(
      "href",
      "/api/auth/oauth/login/google?mode=link&return_to=%2Fpanel",
    );
    expect(screen.getByLabelText("绑定 Apple（国际版）")).toHaveAttribute(
      "href",
      "/api/auth/oauth/login/apple?mode=link&return_to=%2Fpanel",
    );
    expect(screen.queryByLabelText("绑定 GitHub")).toBeNull();
  });

  it("shows link results from the query string", () => {
    state.params = new URLSearchParams(
      "oauth_linked=google&oauth_link_error=identity_already_linked",
    );
    render(<ConnectedAccountsCard zh />);
    expect(screen.getByRole("status")).toHaveTextContent("已成功绑定 Google");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "该第三方账号已绑定到其他账户",
    );
    expect(screen.getAllByText("已绑定")).toHaveLength(2);
  });

  it("renders English labels", () => {
    state.data = undefined;
    render(<ConnectedAccountsCard zh={false} />);
    expect(screen.getByText("Connected Sign-in Accounts")).toBeInTheDocument();
    expect(screen.getByText("Apple (Global)")).toBeInTheDocument();
    expect(screen.getAllByText("Link")).toHaveLength(3);
  });
});
