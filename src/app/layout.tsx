import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import ThemeProvider from "@/components/providers/theme-provider";
import AuthSessionProvider from "@/components/providers/auth-session-provider";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "KINZO",
  description: "KINZO - Your Online Shopping Destination",
  icons: {
    icon: "/images/kinzo-logo.png",
    apple: "/images/kinzo-logo.png",
  },
};

export default function RootLayout({
  children,
}: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${poppins.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          <AuthSessionProvider />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}


