import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";

import "maplibre-gl/dist/maplibre-gl.css";
import "@/styles/globals.css";
import Motion from "@/components/Motion";
import { connection } from "next/server";
export const metadata = {
  title: "REVOLTA",
  description: "Find industrial surplus, compare pickup locations and contact companies to put materials back into use.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body
        id="top"
        className="min-h-screen flex flex-col bg-surface text-on-surface font-body antialiased"
      >
        {children}
        <Motion />
      </body>
    </html>
  );
}
