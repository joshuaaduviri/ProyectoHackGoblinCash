import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Goblin Cash",
    short_name: "Goblin Cash",
    description: "Separa tu ahorro en el mismo momento en que llega tu ingreso, con Solana Devnet.",
    lang: "es",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fafafa",
    theme_color: "#7c3aed",
    categories: ["finance", "games"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Depositar ingreso", short_name: "Depositar", url: "/depositar", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
