import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Uber — Request a ride",
  description: "Request a ride, hop in, and go.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
