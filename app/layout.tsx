import type { Metadata } from "next";
import "./globals.css";
import { CartProvider } from "@/components/cart-provider";
import { Header } from "@/components/header";

export const metadata: Metadata = {
  title: "Maison Atlas — Vêtements essentiels",
  description: "Boutique en ligne de vêtements essentiels : t-shirts, chemises, mailles et sweats.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <CartProvider>
          <Header />
          <main>{children}</main>
          <footer className="mt-20 border-t border-border py-8 text-center text-xs text-muted">
            © {new Date().getFullYear()} Maison Atlas · Livraison partout au Maroc · Paiement à la livraison
          </footer>
        </CartProvider>
      </body>
    </html>
  );
}
