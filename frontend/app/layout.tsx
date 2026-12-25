import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Krikbuzz Live — Real-Time Cricket Match Centre & AI",
  description:
    "Watch live ball-by-ball cricket updates over WebSockets, make over predictions, chat with fans, and query verified AI match statistics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased min-h-screen bg-navy-950 text-slate-100 flex flex-col">
        <AuthProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <footer className="border-t border-slate-800/70 bg-navy-950 py-6 text-center text-xs text-slate-500">
            Krikbuzz Live — Real-time cricket platform powered by FastAPI,
            PostgreSQL, Redis Pub/Sub, WebSockets &amp; Gemini AI.
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
