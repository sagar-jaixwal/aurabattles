import type { MetadataRoute } from "next";

import { appConfig } from "@/config/app";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${appConfig.name} — Live 1v1 Video Battles`,
    short_name: appConfig.name,
    description: appConfig.description,
    start_url: "/",
    display: "standalone",
    background_color: "#f4f6f8",
    theme_color: "#0f766e",
    lang: "en",
    categories: ["entertainment", "games", "social"],
  };
}
