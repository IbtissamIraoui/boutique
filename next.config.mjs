/** @type {import('next').NextConfig} */
const nextConfig = {
  // Sert les photos produits depuis la même origine : le portant les utilise comme
  // masques CSS (ombres, ombrage), ce qui exige des images same-origin ou CORS.
  async rewrites() {
    return [{ source: "/cdn/:path*", destination: "https://cdn.21st.dev/:path*" }];
  },
};
export default nextConfig;
