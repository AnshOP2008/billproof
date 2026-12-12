import type { MetadataRoute } from "next";

/** Lets phones install BillProof to the home screen and open it like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BillProof",
    short_name: "BillProof",
    description: "Turn a pile of receipts into a checked expense report.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#1d4ed8",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
