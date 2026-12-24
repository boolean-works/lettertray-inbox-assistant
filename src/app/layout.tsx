import type { Metadata, Viewport } from "next"
import { Figtree, Schibsted_Grotesk, Spline_Sans_Mono } from "next/font/google"
import "./globals.css"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { SITE } from "@/lib/site"

const display = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-display", display: "swap", weight: ["600", "700", "800"] })
const body = Figtree({ subsets: ["latin"], variable: "--font-body", display: "swap", weight: ["400", "500", "600", "700"] })
const mono = Spline_Sans_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap", weight: ["400", "500"] })

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Lettertray: the shared inbox, sorted and answered in minutes", template: "%s · Lettertray" },
  description:
    "Lettertray sorts a property manager's shared inbox: emergencies caught by plain rules before any AI, every email routed with an SLA timer, and reply drafts that cite the agency's own policy for a person to edit and send.",
  openGraph: { type: "website", siteName: "Lettertray", url: SITE, images: [{ url: "/og.png", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image" },
}

export const viewport: Viewport = { themeColor: "#5b3fa0" }

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-AU" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <div className="flex min-h-dvh flex-col">
          <Header />
          <main id="main" className="flex-1">
            {children}
          </main>
          <Footer />
        </div>
      </body>
    </html>
  )
}
