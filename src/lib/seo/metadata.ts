import type { Metadata } from "next";

import { appConfig } from "@/config/app";

const siteUrl = appConfig.siteUrl;

export const siteMetadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${appConfig.name} — Live 1v1 Video Battles`,
    template: `%s · ${appConfig.name}`,
  },
  description: appConfig.description,
  applicationName: appConfig.name,
  keywords: [
    "AuraBattles",
    "Aura Battles",
    "aura battles",
    "aura battle",
    "live video battle",
    "1v1 live match",
    "watch and vote",
    "live voting battle",
    "online aura battles",
  ],
  authors: [{ name: appConfig.name }],
  creator: appConfig.name,
  publisher: appConfig.name,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: appConfig.name,
    title: `${appConfig.name} — Live 1v1 Video Battles`,
    description: appConfig.description,
  },
  twitter: {
    card: "summary_large_image",
    title: `${appConfig.name} — Live 1v1 Video Battles`,
    description: appConfig.description,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: "bJYxhTMAgAtJty7_8skm4J_NlSIJVcAp91rxqt61OJg",
  },
  category: "entertainment",
};
