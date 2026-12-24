import type { Metadata } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { CartProvider } from "@/components/cart-provider";
import { Header } from "@/components/header";
import { ArcheDefs } from "@/components/ui/niche";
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
        <ArcheDefs />
        <CartProvider>
          <Header user={user ? { name: user.name } : null} />
          <main>{children}</main>
          <footer className="bg-nuit text-chaux">
            <div aria-hidden className="zellige h-[26px]" />
            <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <p className="font-serif text-3xl tracking-[0.12em]">MAISON ATLAS</p>
                <p className="mt-4 max-w-xs leading-relaxed text-chaux/75">Des essentiels durables, dessinés à Casablanca. Essayez-les en 3D avant de commander.</p>
              </div>
              <div>
                <p className="font-serif text-xl">Boutique</p>
                <ul className="mt-4 space-y-3 text-[15px] text-chaux/75">
                  <li><Link href="/catalogue" className="hover:text-laiton">Collection</Link></li>
                  <li><Link href="/essayage" className="hover:text-laiton">Cabine 3D</Link></li>
                  <li><Link href="/panier" className="hover:text-laiton">Panier</Link></li>
                </ul>
              </div>
              <div>
                <p className="font-serif text-xl">Service client</p>
                <ul className="mt-4 space-y-3 text-[15px] text-chaux/75">
                  <li><Link href="/compte" className="hover:text-laiton">Mon compte</Link></li>
                  <li>Livraison 48 h au Maroc</li>
                  <li>Paiement à la livraison</li>
                </ul>
              </div>
            </div>
            <p className="border-t border-chaux/15 py-5 text-center text-sm text-chaux/60">© {new Date().getFullYear()} Maison Atlas</p>
          </footer>
        </CartProvider>
      </body>
    </html>
  );
}
