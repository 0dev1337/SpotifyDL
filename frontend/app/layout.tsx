import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";

// Figtree is a close open-source cousin of Spotify's geometric sans.
const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  title: "SpotifyDL",
  description: "Download Spotify playlists as MP3",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${figtree.variable} h-full antialiased`}>
      <body className="h-full">{children}</body>
    </html>
  );
}
