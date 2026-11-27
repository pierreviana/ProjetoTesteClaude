import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { MainNav } from "@/components/ui/MainNav";
import { UserMenu } from "./_components/UserMenu";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Projeto Teste", template: "%s · Projeto Teste" },
  description: "Cadastro de clientes, produtos e usuários",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-zinc-50 text-zinc-900">
        <MainNav>
          {/* Session read streams in; the rest of the shell stays static. */}
          <Suspense fallback={null}>
            <UserMenu />
          </Suspense>
        </MainNav>
        {children}
      </body>
    </html>
  );
}
