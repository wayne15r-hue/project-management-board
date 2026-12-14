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
    expect(metadata.openGraph).toMatchObject({ url: "/" });
  });

  it("redacts private workspace identifiers and query values before reporting vitals", () => {
    render(<HeliosSpeedInsights />);

    expect(captured.beforeSend).toBeTypeOf("function");
    expect(
      captured.beforeSend?.({
        type: "vital",
        url: "https://helios.example/dashboard/board/private-board-id?card=private-card-id",
        route: "/dashboard/board/[boardId]",
      }),
    ).toEqual({
      type: "vital",
      url: "/dashboard/board/[boardId]",
      route: "/dashboard/board/[boardId]",
    });

    expect(
      captured.beforeSend?.({
        type: "vital",
        url: "/invite/secret-token?next=/dashboard",
      }),
    ).toEqual({ type: "vital", url: "/invite/[token]" });
  });
});
