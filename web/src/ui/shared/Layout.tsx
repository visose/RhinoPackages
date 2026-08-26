import type { ReactNode } from "react";

type Page = "home" | "stats" | "about";

interface LayoutProps {
  page?: Page;
  children: ReactNode;
}

const links: { page: Page; href: string; label: string }[] = [
  { page: "home", href: "/", label: "Packages" },
  { page: "stats", href: "/stats/", label: "Statistics" },
  { page: "about", href: "/about/", label: "About" },
];

export function Layout({ page, children }: LayoutProps) {
  return (
    <>
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-6 sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <a
            href="/"
            className="inline-flex items-baseline gap-1 text-lg tracking-[0.16em] uppercase"
          >
            <span className="font-bold text-gray-950">Rhino</span>
            <span className="text-gray-500">Packages</span>
          </a>
          <div className="flex flex-wrap items-center justify-between gap-5 sm:justify-end">
            <nav aria-label="Primary">
              <ul className="flex items-center gap-5 text-sm">
                {links.map((link) => (
                  <li key={link.page}>
                    <a
                      href={link.href}
                      aria-current={link.page === page ? "page" : undefined}
                      className="text-gray-600 hover:text-gray-950 aria-[current=page]:font-semibold aria-[current=page]:text-gray-950"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <a href="https://www.buymeacoffee.com/visose" target="_blank" rel="noreferrer">
              <img
                src="/buy-me-a-coffee.png"
                alt="Buy Me a Coffee"
                width="545"
                height="153"
                className="w-28"
              />
            </a>
          </div>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {children}
      </main>
    </>
  );
}
