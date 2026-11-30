import type { Metadata } from "next";
import { Poppins, Roboto } from "next/font/google";
import { Suspense } from "react";
import { MainNav } from "@/components/ui/MainNav";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { BrandMark } from "@/components/ui/BrandMark";
import { BrandButton } from "./_components/BrandButton";
import { SessionTabs } from "./_components/SessionTabs";
import { UserMenu } from "./_components/UserMenu";
import "./globals.css";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-poppins" });
const roboto = Roboto({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-roboto" });

export const metadata: Metadata = {
  title: { default: "Projeto Teste", template: "%s · Projeto Teste" },
  description: "Cadastro de clientes, produtos e usuários",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${poppins.variable} ${roboto.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-white text-gray-600">
        <MainNav
          // Session reads stream in; the rest of the shell stays static.
          brand={
            <Suspense fallback={<BrandMark />}>
              <BrandButton />
            </Suspense>
          }
          account={
            <Suspense fallback={null}>
              <UserMenu />
            </Suspense>
          }
          tabs={
            <Suspense fallback={null}>
              <SessionTabs />
            </Suspense>
          }
        />
        <div className="flex flex-1 flex-col">{children}</div>
        <SiteFooter />
      </body>
    </html>
  );
}
