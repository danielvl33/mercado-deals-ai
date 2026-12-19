import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Mercado Deals AI", description: "Central inteligente de ofertas e afiliados do Mercado Livre" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}