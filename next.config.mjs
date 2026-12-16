import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Racine du projet explicite (sinon Next peut prendre un package-lock.json d'un dossier parent).
  outputFileTracingRoot: dirname(fileURLToPath(import.meta.url)),
  // Sert les photos produits depuis la même origine : le portant les utilise comme
  // masques CSS (ombres, ombrage), ce qui exige des images same-origin ou CORS.
  async rewrites() {
    return [{ source: "/cdn/:path*", destination: "https://cdn.21st.dev/:path*" }];
  },
};
export default nextConfig;
