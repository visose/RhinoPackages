import { browseLinks, pluginDevelopmentUrl } from "../links";
import { Icon } from "./Icons";

const links = [...browseLinks, { href: "/privacy/", label: "Privacy", icon: "lock" }] as const;

export function Footer({ sidebar = false }: { sidebar?: boolean }) {
  const navigation = (
    <nav
      aria-label="Directory links"
      className={
        sidebar
          ? "footer-links mb-3"
          : "footer-links max-sm:col-span-2 max-sm:row-start-1 sm:gap-x-5"
      }
    >
      {links.map(({ href, label, icon }) => (
        <a key={href} href={href}>
          <Icon name={icon} className="text-muted size-3.5" /> {label}
        </a>
      ))}
    </nav>
  );
  const credit = (
    <p>
      Website built by{" "}
      <a
        href="https://visose.com/"
        className="icon-link min-h-6"
        data-visose={sidebar ? "sidebar_credit" : "footer"}
      >
        visose <Icon name="external" className="size-3" />
      </a>
    </p>
  );

  if (sidebar)
    return (
      <div className="text-muted border-line mt-4 border-t px-2.5 pt-2 pb-1 text-xs">
        {navigation}
        {credit}
        <a
          className="hover:text-ink inline-flex min-h-7 items-center gap-1 hover:underline"
          href={pluginDevelopmentUrl}
          data-visose="sidebar"
        >
          Custom plugin development <Icon name="right" className="size-3.5" />
        </a>
      </div>
    );

  return (
    <footer className="wrap text-muted border-line mt-10 grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 border-t py-5 text-xs sm:mt-14 sm:grid-cols-[1fr_auto_auto]">
      {credit}
      {navigation}
      <a
        className="hover:text-ink inline-flex min-h-9 items-center gap-1 hover:underline"
        href="#top"
      >
        Back to top <Icon name="up" className="size-3.5" />
      </a>
    </footer>
  );
}
