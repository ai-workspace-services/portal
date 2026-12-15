import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import UserManagementWorkspace from "../components/UserManagementWorkspace";

vi.mock("../components/SubscriptionDetails", () => ({
  AccountSubscriptionDetails: () => null,
}));

const remaining = ["Beta", "segment:whitelist:free", "User"];
const review = {
  id: "review-id",
  email: "review@svc.plus",
  username: "Review",
  role: "user",
  active: true,
  groups: remaining,
};
const group = "Review";

beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function () {
    this.open = false;
  };
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("limits both controls to admins inspecting the review account", () => {
  const { rerender } = render(
    <UserManagementWorkspace users={[review]} canEditRoles={false} />,
  );
  expect(screen.queryByText("生成随机密码")).toBeNull();
  expect(screen.queryByRole("switch")).toBeNull();
  rerender(
    <UserManagementWorkspace
      users={[{ ...review, email: "other@svc.plus" }]}
      canEditRoles
    />,
  );
  expect(screen.queryByText("生成随机密码")).toBeNull();
  expect(screen.queryByRole("switch")).toBeNull();
});

it("toggles only the exact Review group through group management", () => {
  const change = vi.fn();
  const { rerender } = render(
    <UserManagementWorkspace
      users={[review]}
      canEditRoles
      onGroupsChange={change}
    />,
  );
  fireEvent.click(screen.getByRole("switch", { checked: false }));
  expect(change).toHaveBeenCalledWith(review.id, [...remaining, group]);
  rerender(
    <UserManagementWorkspace
      users={[
        {
          ...review,
          groups: ["Beta", "Review", "segment:whitelist:free", "User"],
        },
      ]}
      canEditRoles
      onGroupsChange={change}
    />,
  );
  fireEvent.click(screen.getByRole("switch", { checked: true }));
  expect(change).toHaveBeenLastCalledWith(review.id, remaining);
});

it.each([200, 403])(
  "confirms rotation and never redisplays a secret (%i)",
  async (status) => {
    const request = vi
      .fn()
      .mockResolvedValue(
        Response.json({ password: "test-secret" }, { status }),
      );
    vi.stubGlobal("fetch", request);
    render(<UserManagementWorkspace users={[review]} canEditRoles />);
    fireEvent.click(screen.getByText("生成随机密码"));
    expect(request).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/操作原因/), {
      target: { value: "review" },
    });
    fireEvent.click(screen.getByText("确认提交"));
    await screen.findByText(status === 200 ? "test-secret" : /未获取到新密码/);
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(
      "/api/auth/admin/users/review-id/rotate-review-password",
      expect.objectContaining({
        method: "POST",
        cache: "no-store",
        credentials: "include",
        redirect: "error",
      }),
    );
    if (status !== 200) expect(screen.queryByText("test-secret")).toBeNull();
    fireEvent.click(screen.getByText("关闭"));
    fireEvent.click(screen.getByText("生成随机密码"));
    expect(screen.queryByText("test-secret")).toBeNull();
  },
);
