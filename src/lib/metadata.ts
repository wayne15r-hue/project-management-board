import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";

const LOCAL_APP_ORIGIN = "http://localhost:3000";

function appOrigin(appUrl = process.env.NEXT_PUBLIC_APP_URL): URL {
  const url = new URL(appUrl || LOCAL_APP_ORIGIN);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("NEXT_PUBLIC_APP_URL must use http or https.");
  }
  return new URL(url.origin);
}

export function buildRootMetadata(appUrl?: string): Metadata {
  return {
    metadataBase: appOrigin(appUrl),
    referrer: "no-referrer",
    title: {
      default: `${BRAND.name} | Projects, people and daily operations`,
      template: `%s | ${BRAND.name}`,
    },
    description: BRAND.description,
    applicationName: BRAND.name,
    openGraph: {
      url: "/",
      title: BRAND.name,
      description: BRAND.description,
      type: "website",
      siteName: BRAND.name,
    },
    twitter: {
      card: "summary_large_image",
      title: BRAND.name,
      description: BRAND.description,
    },
  };
}
