import "./globals.css";
import { AuthProvider } from "@/lib/auth-client";

export const metadata = {
  title: "Lazybut WhatsApp",
  description: "Lazybut WhatsApp order confirmation inbox",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
