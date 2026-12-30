import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/spline-sans-mono/latin-500.css";
import "maplibre-gl/dist/maplibre-gl.css";
import "@/styles/globals.css";
import { connection } from "next/server";
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-surface text-on-surface font-body antialiased">
        {children}
      </body>
    </html>
  );
}
