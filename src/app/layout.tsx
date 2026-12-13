import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import AuthSessionProvider from "@/components/providers/auth-session-provider";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "KINZO",
  description: "KINZO - Your Online Shopping Destination",
  icons: {
    icon: "/images/kinzo-icon.png",
    apple: "/images/kinzo-apple.png",
  },
};

export default function RootLayout({
  children,
}: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${poppins.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AuthSessionProvider />
        {children}
      </body>
    </html>
  );
}


