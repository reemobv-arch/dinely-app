import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppAuthProvider } from "@/lib/appauth";
import { LangProvider } from "@/lib/i18n";
import RefCapture from "./RefCapture";
import SplashGate from "./SplashGate";
import RegisterSW from "./RegisterSW";
import DeviceFrame from "./DeviceFrame";
import InstallPrompt from "./InstallPrompt";
import NotificationPrompt from "./NotificationPrompt";
import Heartbeat from "./Heartbeat";

export const metadata: Metadata = {
  metadataBase: new URL("https://app.dinely.nl"),
  title: "Dinely",
  description: "Zie de vibe voordat je aankomt. Ontdek restaurants en deals.",
  manifest: "/manifest.webmanifest",
  applicationName: "Dinely",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Dinely" },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#1A1D21",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="nl">
      <body>
        <AppAuthProvider>
          <LangProvider>
            <RefCapture />
            <DeviceFrame>{children}</DeviceFrame>
            <NotificationPrompt />
            <Heartbeat />
            <SplashGate />
          </LangProvider>
        </AppAuthProvider>
        <InstallPrompt />
        <RegisterSW />
      </body>
    </html>
  );
}
