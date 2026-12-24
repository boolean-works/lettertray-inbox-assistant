import Link from "next/link"

export function Footer() {
  return (
    <footer className="site-footer mt-16">
      <div className="wrap grid gap-2 py-8 text-sm muted">
        <p className="m-0">
          Lettertray is a Boolean Works product · <a href="https://booleanworks.com">booleanworks.com</a>
        </p>
        <p className="m-0">
          Business details shown are sample content. Brushbox Property Management, its staff, tenants, owners and repairers are fictional. The
          policy is sample content, not legal advice. <Link href="/how-it-works#sources">Sources checked 24 Dec 2026</Link>.
        </p>
      </div>
    </footer>
  )
}
