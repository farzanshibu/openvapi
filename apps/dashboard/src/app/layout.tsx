import type { Metadata } from "next";
import type { ReactNode } from "react";

import "@openvapi/ui/globals.css";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "openvapi",
  description: "Open-source voice-AI platform",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
