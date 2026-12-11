import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GoogleSheetsSyncCard } from "../components/GoogleSheetsSyncCard";

describe("GoogleSheetsSyncCard", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("diffs sheet vs Accounts and triggers Pull import preview & Push apply", async () => {
    const diffResponse = {
      spreadsheetUrl:
        "https://docs.google.com/spreadsheets/d/1V4u9b6MFIJgVuVAb056jidZLSFMiyhJJj9eDSGud1_I/edit?gid=1136257492#gid=1136257492",
      spreadsheetId: "1V4u9b6MFIJgVuVAb056jidZLSFMiyhJJj9eDSGud1_I",
      gid: "1136257492",
      sheetTitle: "订阅用户",
      authMode: "oauth2",
      writable: true,
      account: "ops@svc.plus",
      diff: {
        totalSheetRows: 14,
        totalSystemRecords: 13,
        inSyncCount: 11,
        pullCandidateCount: 1,
        pushCandidateCount: 1,
        conflictCount: 1,
        unregisteredCount: 0,
        pullCsv: "邮箱,套餐\nmember@example.com,pro",
        rows: [
          {
            email: "member@example.com",
            status: "conflict",
            sheetRowNumber: 12,
            differences: [
              {
                field: "plan",
                label: "套餐",
                sheetValue: "pro",
                systemValue: "plus",
              },
            ],
          },
        ],
      },
    };

    const fetchMock = vi.fn(async (input: RequestInfo, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/connectors") {
        return new Response(
          JSON.stringify({
            "google-drive": {
              status: "connected",
              writable: true,
              account: "ops@svc.plus",
              spreadsheetUrl: diffResponse.spreadsheetUrl,
            },
          }),
          { status: 200 },
        );
      }
      if (url === "/api/connectors/google-drive/sheets/diff") {
        return new Response(JSON.stringify(diffResponse), { status: 200 });
      }
      if (url === "/api/connectors/google-drive/sheets/push") {
        const body = JSON.parse(String(init?.body || "{}"));
        if (body.mode === "preview") {
          return new Response(
            JSON.stringify({
              mode: "preview",
              writable: true,
              sheetTitle: "订阅用户",
              updatedCount: 1,
              appendedCount: 1,
              preservedUnregisteredCount: 0,
              totalOutputRows: 14,
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            mode: "apply",
            sheetTitle: "订阅用户",
            updatedCount: 1,
            appendedCount: 1,
            preservedUnregisteredCount: 0,
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const onImport = vi.fn(async () => ({
      requestId: "req-1",
      previewToken: "tok-1",
      expiresAt: "2030-01-01",
      changes: [],
    }));
    const onShowPreview = vi.fn();

    render(
      <GoogleSheetsSyncCard
        onSubscriptionRecordsImport={onImport}
        onShowImportPreview={onShowPreview}
      />,
    );

    expect(
      await screen.findByText(/Google OAuth2 可读写/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "双向比对" }));
    expect(await screen.findByText("member@example.com")).toBeInTheDocument();
    expect(screen.getByText(/套餐: 表\(pro\) vs 库\(plus\)/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /从表格拉取/ }));
    await waitFor(() =>
      expect(onImport).toHaveBeenCalledWith(
        "邮箱,套餐\nmember@example.com,pro",
        expect.stringContaining("Google Sheets"),
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: /回写到表格/ }));
    expect(await screen.findByText(/回写预览/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "确认写回表格" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/connectors/google-drive/sheets/push",
        expect.objectContaining({
          method: "POST",
          body: expect.stringContaining('"apply"'),
        }),
      ),
    );
    expect(await screen.findByText(/已写回「订阅用户」/)).toBeInTheDocument();
  });

  it("auto-expands inline OAuth2 OIDC setup when Client ID/Secret is missing and saves before authorizing", async () => {
    let savedCredentials = false;
    const popupMock = {
      closed: false,
      document: { title: "", body: { innerHTML: "" } },
      location: { href: "" },
      focus: vi.fn(),
      close: vi.fn(() => {
        popupMock.closed = true;
      }),
    };
    vi.stubGlobal("open", vi.fn(() => popupMock));

    const fetchMock = vi.fn(async (input: RequestInfo, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/connectors") {
        return new Response(
          JSON.stringify({
            "google-drive": {
              status: "available",
              writable: false,
              oauthConfigured: savedCredentials,
              spreadsheetUrl:
                "https://docs.google.com/spreadsheets/d/1V4u9b6MFIJgVuVAb056jidZLSFMiyhJJj9eDSGud1_I/edit?gid=1136257492#gid=1136257492",
            },
          }),
          { status: 200 },
        );
      }
      if (url === "/api/connectors/google-drive/save") {
        const body = JSON.parse(String(init?.body || "{}"));
        expect(body.clientId).toBe("test-client-id.apps.googleusercontent.com");
        expect(body.clientSecret).toBe("GOCSPX-test-secret");
        savedCredentials = true;
        return new Response(
          JSON.stringify({ id: "google-drive", oauthConfigured: true }),
          { status: 200 },
        );
      }
      if (url === "/api/connectors/google-drive/authorize") {
        if (!savedCredentials) {
          return new Response(
            JSON.stringify({
              code: "oauth_client_not_configured",
              redirectUri: "https://console.svc.plus/api/connectors/google-drive/callback",
              message:
                "未检测到 Google OAuth2 Client ID / Secret。请在服务端配置 GOOGLE_CLIENT_ID 与 GOOGLE_CLIENT_SECRET，或展开下方 OAuth2 / OIDC 配置填写后重试。",
            }),
            { status: 400 },
          );
        }
        return new Response(
          JSON.stringify({
            authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth?state=s1",
            mode: "popup",
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<GoogleSheetsSyncCard />);

    fireEvent.click(screen.getByRole("button", { name: "Google OAuth2 授权" }));

    expect(
      await screen.findByText(/Google OAuth2 \/ OIDC 凭据配置/),
    ).toBeInTheDocument();
    expect(
      screen.getByText("https://console.svc.plus/api/connectors/google-drive/callback"),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Google OAuth2 Client ID"), {
      target: { value: "test-client-id.apps.googleusercontent.com" },
    });
    fireEvent.change(screen.getByLabelText("Google OAuth2 Client Secret"), {
      target: { value: "GOCSPX-test-secret" },
    });
    fireEvent.click(screen.getByRole("button", { name: "保存并授权" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/connectors/google-drive/save",
        expect.objectContaining({ method: "POST" }),
      ),
    );
    await waitFor(() =>
      expect(popupMock.location.href).toBe(
        "https://accounts.google.com/o/oauth2/v2/auth?state=s1",
      ),
    );
  });

  it("re-fetches fresh sheet diff on Pull so newly registered users are included", async () => {
    let diffCalls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo) => {
      const url = String(input);
      if (url === "/api/connectors") {
        return new Response(
          JSON.stringify({
            "google-drive": {
              status: "connected",
              writable: true,
              account: "ops@svc.plus",
              spreadsheetUrl:
                "https://docs.google.com/spreadsheets/d/1V4u9b6MFIJgVuVAb056jidZLSFMiyhJJj9eDSGud1_I/edit?gid=1136257492#gid=1136257492",
            },
          }),
          { status: 200 },
        );
      }
      if (url === "/api/connectors/google-drive/sheets/diff") {
        diffCalls += 1;
        return new Response(
          JSON.stringify({
            spreadsheetUrl:
              "https://docs.google.com/spreadsheets/d/1V4u9b6MFIJgVuVAb056jidZLSFMiyhJJj9eDSGud1_I/edit?gid=1136257492#gid=1136257492",
            spreadsheetId: "sheet-1",
            gid: "1136257492",
            sheetTitle: "订阅用户",
            authMode: "oauth2",
            writable: true,
            diff: {
              totalSheetRows: 14,
              totalSystemRecords: 13,
              inSyncCount: 13,
              pullCandidateCount: diffCalls === 1 ? 0 : 1,
              pushCandidateCount: 0,
              conflictCount: 0,
              unregisteredCount: diffCalls === 1 ? 1 : 0,
              pullCsv:
                diffCalls === 1
                  ? "邮箱,套餐"
                  : "邮箱,套餐\nbuoudidi@outlook.com,plus",
              rows: [],
            },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const onImport = vi.fn(async () => ({
      requestId: "req-2",
      previewToken: "tok-2",
      expiresAt: "2030-01-01",
      changes: [
        {
          userId: "u-14",
          planId: "PLUS",
          usedBytesPreserved: 0,
          remainingIncludedQuota: 30 * 1024 ** 3,
          configurationSyncWillPause: false,
        },
      ],
    }));

    render(
      <GoogleSheetsSyncCard
        onSubscriptionRecordsImport={onImport}
        onShowImportPreview={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "双向比对" }));
    await waitFor(() => expect(diffCalls).toBe(1));

    fireEvent.click(screen.getByRole("button", { name: /从表格拉取/ }));
    await waitFor(() => expect(diffCalls).toBe(2));
    await waitFor(() =>
      expect(onImport).toHaveBeenCalledWith(
        "邮箱,套餐\nbuoudidi@outlook.com,plus",
        expect.stringContaining("Google Sheets"),
      ),
    );
  });
});
