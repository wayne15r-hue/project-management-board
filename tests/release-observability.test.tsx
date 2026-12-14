// @vitest-environment jsdom

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const captured = vi.hoisted(() => ({
  beforeSend: undefined as
    | ((event: { type: "vital"; url: string; route?: string }) =>
        | { type: "vital"; url: string; route?: string }
        | null
        | undefined
        | false)
    | undefined,
}));

vi.mock("@vercel/speed-insights/next", () => ({
  SpeedInsights: (props: { beforeSend?: typeof captured.beforeSend }) => {
    captured.beforeSend = props.beforeSend;
    return null;
  },
}));

import { HeliosSpeedInsights } from "@/components/telemetry/helios-speed-insights";
import { buildRootMetadata } from "@/lib/metadata";

describe("release observability", () => {
  it("uses the configured deployment origin as the metadata base", () => {
    const metadata = buildRootMetadata("https://helios.example/internal/path");

    expect(metadata.metadataBase?.toString()).toBe("https://helios.example/");
    expect(metadata.referrer).toBe("no-referrer");
    expect(metadata.openGraph).toMatchObject({ url: "/" });
  });

  it("only reports the top-level dashboard without query values", () => {
    render(<HeliosSpeedInsights />);

    expect(captured.beforeSend).toBeTypeOf("function");
    expect(
      captured.beforeSend?.({
        type: "vital",
        url: "https://helios.example/dashboard?view=private-value",
        route: "/dashboard",
      }),
    ).toEqual({
      type: "vital",
      url: "/dashboard",
      route: "/dashboard",
    });
  });

  it("drops concrete dynamic, private, and unrecognized routes", () => {
    render(<HeliosSpeedInsights />);

    expect(
      captured.beforeSend?.({
        type: "vital",
        url: "/dashboard/board/private-board-id",
        route: "/dashboard/board/private-board-id",
      }),
    ).toBeNull();
    expect(
      captured.beforeSend?.({
        type: "vital",
        url: "/invite/secret-token?next=/dashboard",
        route: "/invite/secret-token",
      }),
    ).toBeNull();
    expect(
      captured.beforeSend?.({
        type: "vital",
        url: "/dashboard/not-found/private-value",
      }),
    ).toBeNull();
    expect(
      captured.beforeSend?.({
        type: "vital",
        url: "/dashboard/board/private-board-id",
        route: "/dashboard",
      }),
    ).toBeNull();

    for (const route of [
      "/dashboard?private=query-value",
      "/dashboard#private-fragment",
      "/private/../dashboard",
    ]) {
      const input = {
        type: "vital" as const,
        url: "/dashboard",
        route,
      };
      const filtered = captured.beforeSend?.(input);
      const collectorPayload = filtered
        ? { href: filtered.url, route: input.route }
        : null;

      expect(collectorPayload).toBeNull();
    }
  });
});
