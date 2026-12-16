import type { Metadata } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { CartProvider } from "@/components/cart-provider";
import { Header } from "@/components/header";
import { currentUser } from "@/lib/server/auth";

const sans = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-cormorant", display: "swap" });

export const metadata: Metadata = {
  title: "Maison Atlas — Vêtements essentiels",
  description: "Boutique en ligne de vêtements essentiels : t-shirts, chemises, mailles et sweats, avec cabine d'essayage 3D.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="fr" className={`${sans.variable} ${serif.variable}`}>
      <body className="antialiased">
        <CartProvider>
          <Header user={user ? { name: user.name } : null} />
          <main>{children}</main>
          <footer className="mt-24 border-t border-border bg-[#f3efe7]">
            <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 text-sm sm:grid-cols-4">
              <div className="sm:col-span-2">
                <p className="font-serif text-2xl tracking-[0.14em]">MAISON ATLAS</p>
                <p className="mt-3 max-w-xs text-muted">Des essentiels durables, dessinés à Casablanca. Essayez-les en 3D avant de commander.</p>
              </div>
              <div>
                <p className="font-medium">Boutique</p>
                <ul className="mt-3 space-y-2 text-muted">
                  <li><Link href="/catalogue" className="hover:text-foreground">Collection</Link></li>
                  <li><Link href="/essayage" className="hover:text-foreground">Cabine 3D</Link></li>
                  <li><Link href="/panier" className="hover:text-foreground">Panier</Link></li>
                </ul>
              </div>
              <div>
                <p className="font-medium">Service client</p>
                <ul className="mt-3 space-y-2 text-muted">
                  <li><Link href="/compte" className="hover:text-foreground">Mon compte</Link></li>
                  <li>Livraison 48 h au Maroc</li>
                  <li>Paiement à la livraison</li>
                </ul>
              </div>
            </div>
            <p className="border-t border-border py-5 text-center text-xs text-muted">© {new Date().getFullYear()} Maison Atlas</p>
          </footer>
        </CartProvider>
      </body>
    </html>
  );
}
