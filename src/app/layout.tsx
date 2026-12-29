import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Motion — City rides, made easy",
  description: "A thoughtfully simple ride-booking demo for riders and drivers.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
