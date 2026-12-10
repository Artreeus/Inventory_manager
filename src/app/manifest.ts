import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ICT Asset & Service Management",
    short_name: "ICT-AMS",
    description: "Enterprise ICT asset inventory and service desk for the seven-wing organisation.",
    start_url: "/",
    display: "standalone",
    background_color: "#0c1220",
    theme_color: "#0c1220",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
