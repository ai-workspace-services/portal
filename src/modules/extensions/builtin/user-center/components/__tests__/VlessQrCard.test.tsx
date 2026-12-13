import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import useSWR from "swr";
import { describe, expect, it, vi } from "vitest";

import VlessQrCard, { type VlessQrCopy } from "../VlessQrCard";

const { toDataURLMock } = vi.hoisted(() => ({
  toDataURLMock: vi.fn(() => Promise.resolve("data:image/png;base64,test")),
}));

vi.mock("next/image", () => ({
  default: () => null,
}));

vi.mock("qrcode", () => ({
  toDataURL: toDataURLMock,
}));

vi.mock("swr", () => ({
  default: vi.fn(() => ({
    data: [
      {
        name: "JP-XHTTP.SVC.PLUS",
        region: "jpn-tky",
        pool_count: 1,
        open_to_users: true,
        address: "jp-xhttp.svc.plus",
        port: 443,
        xhttp_port: 443,
        tcp_port: 1443,
        uri_scheme_xhttp:
          "vless://${UUID}@${DOMAIN}:443?type=xhttp&path=${PATH}#${TAG}",
        uri_scheme_tcp:
          "vless://${UUID}@${DOMAIN}:1443?type=tcp&flow=${FLOW}#${TAG}",
      },
    ],
    error: undefined,
  })),
}));

const copy: VlessQrCopy = {
  label: "VLESS QR",
  description: "Scan to import VLESS config.",
  linkLabel: "VLESS link",
  linkHelper: "Copy link helper",
  copyLink: "Copy link",
  copied: "Copied",
  downloadQr: "Download QR",
  generating: "Generating",
  error: "Failed to generate",
  missingProxyUuid: "Missing proxy UUID",
  qrAlt: "VLESS QR code",
};

describe("VlessQrCard", () => {
  it("keeps the XHTTP connection, copy, and QR download controls available by default", async () => {
    render(
      <VlessQrCard
        accountId="account-a"
        proxyUuid="11111111-1111-4111-8111-111111111111"
        copy={copy}
      />,
    );

    expect(screen.getByText("XHTTP + TLS")).toBeInTheDocument();
    expect(screen.queryByText(/高级选型/)).toBeNull();
    expect(
      screen.queryByRole("button", { name: /tcp/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: copy.copyLink })).toBeEnabled();
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: copy.downloadQr }),
      ).toBeEnabled();
    });
    expect(toDataURLMock).toHaveBeenCalledWith(
      expect.stringContaining("@jp-xhttp.svc.plus"),
      expect.any(Object),
    );
  });

  it("keeps the standard QR on XHTTP port 443 for a TCP-only node descriptor", async () => {
    const swr = vi.mocked(useSWR);
    const defaultSWR = swr.getMockImplementation();
    swr.mockReturnValue({
      data: [
        {
          name: "Custom Tokyo",
          region: "jpn-tky",
          pool_count: 1,
          open_to_users: true,
          transport: "tcp",
          address: "custom-edge.svc.plus",
          server_name: "custom-sni.svc.plus",
          path: "/custom-split",
          port: 1443,
          uri_scheme_xhttp:
            "vless://${UUID}@${DOMAIN}:443?type=xhttp&path=${PATH}&sni=${SNI}&extra_param=kept#${TAG}",
        },
      ],
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    });
    render(
      <VlessQrCard
        accountId="account-a"
        proxyUuid="11111111-1111-4111-8111-111111111111"
        copy={copy}
      />,
    );

    await waitFor(() =>
      expect(toDataURLMock).toHaveBeenLastCalledWith(
        expect.stringContaining(
          "@custom-edge.svc.plus:443?type=xhttp&path=%2Fcustom-split&sni=custom-sni.svc.plus&extra_param=kept",
        ),
        expect.any(Object),
      ),
    );
    swr.mockImplementation(defaultSWR!);
  });

  it.each(["mlkem768x25519", "mlkem768x25519plus"])(
    "starts on standard XHTTP and offers the Accounts URI for %s",
    async (encryption) => {
      const uuid = "11111111-1111-4111-8111-111111111111";
      const jp05 = "jp-xconnect-05.svc.plus";
      const reality = `vless://${uuid}@${jp05}:443?type=tcp&security=reality&sni=www.example.com&pbk=test&flow=xtls-rprx-vision#reality`;
      const encrypted = `vless://${uuid}@${jp05}:443?type=xhttp&security=tls&path=%2Fsplit&encryption=${encryption}.native.0rtt.test&flow=xtls-rprx-vision#encrypted`;
      const node = {
        name: "Tokyo",
        address: jp05,
        region: "jpn-tky",
        pool_count: 1,
        open_to_users: true,
        uri_scheme_xhttp:
          "vless://${UUID}@${DOMAIN}:443?type=xhttp&path=${PATH}",
        connection_profiles: [
          { kind: "raw-reality-vision", uri: reality },
          { kind: "xhttp-encryption-vision", uri: encrypted },
        ],
      };
      const swr = vi.mocked(useSWR);
      swr.mockReturnValue({
        data: [node],
        error: undefined,
        isLoading: false,
        isValidating: false,
        mutate: vi.fn(),
      });
      try {
        const { rerender } = render(
          <VlessQrCard accountId="account-a" proxyUuid={uuid} copy={copy} />,
        );
        await waitFor(() =>
          expect(toDataURLMock).toHaveBeenLastCalledWith(
            expect.stringContaining(`@${jp05}:443?type=xhttp&path=%2Fsplit`),
            expect.any(Object),
          ),
        );
        fireEvent.click(screen.getByText(/高级选型/));
        fireEvent.click(
          screen.getByRole("button", { name: "RAW + REALITY + Vision" }),
        );
        await waitFor(() =>
          expect(toDataURLMock).toHaveBeenLastCalledWith(
            reality,
            expect.any(Object),
          ),
        );
        fireEvent.click(
          screen.getByRole("button", {
            name: "XHTTP + TLS + VLESS Encryption + Vision",
          }),
        );
        await waitFor(() =>
          expect(toDataURLMock).toHaveBeenLastCalledWith(
            encrypted,
            expect.any(Object),
          ),
        );

        const originalState = swr.mock.results.at(-1)?.value;
        swr.mockReturnValue({
          ...originalState,
          data: [{ ...node, connection_profiles: [] }],
        });
        rerender(<VlessQrCard accountId="account-a" proxyUuid={uuid} copy={copy} />);
        await waitFor(() =>
          expect(toDataURLMock).toHaveBeenLastCalledWith(
            expect.stringContaining(`@${jp05}:443?type=xhttp&path=%2Fsplit`),
            expect.any(Object),
          ),
        );
        expect(screen.queryByText(/高级选型/)).toBeNull();

        swr.mockReturnValue(originalState);
        rerender(<VlessQrCard accountId="account-a" proxyUuid={uuid} copy={copy} />);
        fireEvent.click(screen.getByText(/高级选型/));
        expect(screen.getByRole("button", { name: "XHTTP + TLS" })).toHaveAttribute(
          "aria-pressed",
          "true",
        );

        rerender(
          <VlessQrCard
            accountId="account-b"
            proxyUuid="22222222-2222-4222-8222-222222222222"
            copy={copy}
          />,
        );
        expect(screen.queryByText(/高级选型/)).toBeNull();
        await waitFor(() =>
          expect(toDataURLMock).toHaveBeenLastCalledWith(
            expect.stringContaining(
              `vless://22222222-2222-4222-8222-222222222222@${jp05}:443?type=xhttp&path=%2Fsplit`,
            ),
            expect.any(Object),
          ),
        );
      } finally {
        swr.mockReset();
      }
    },
  );
});
