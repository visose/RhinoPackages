import { Icon } from "./Icons";

const links = [
  { href: "/", label: "Packages", icon: "packages" },
  { href: "/stats/", label: "Statistics", icon: "stats" },
  { href: "/about/", label: "About", icon: "info" },
] as const;

export function Header({ current }: { current: string }) {
  return (
    <>
      <a
        className="focus:bg-surface sr-only focus:not-sr-only focus:fixed focus:z-50 focus:p-3"
        href="#main-content"
      >
        Skip to content
      </a>
      <header id="top" className="border-line border-b">
        <div className="wrap grid grid-cols-[1fr_auto] items-center gap-x-2 max-[345px]:w-[calc(100%-1rem)] min-[880px]:h-20 min-[880px]:grid-cols-[auto_1fr_auto] lg:gap-x-7">
          <a
            href="/"
            className="max-[380px]:text-ui flex h-14 w-fit items-center gap-2.5 text-[17px] font-bold tracking-[.13em] whitespace-nowrap uppercase max-[430px]:text-[15px] max-[380px]:gap-1.5 max-[380px]:tracking-[.06em] min-[880px]:h-auto"
          >
            <img
              src="/mark.svg"
              alt=""
              width="36"
              height="31"
              className="w-9 max-[430px]:w-7 max-[380px]:w-6"
            />
            <span>
              Rhino <span className="text-muted font-light">Packages</span>
            </span>
          </a>
          <nav
            aria-label="Primary"
            className="text-ui flex justify-between gap-1 font-medium max-[880px]:order-last max-[880px]:col-span-full min-[880px]:h-full min-[880px]:gap-3 min-[880px]:justify-self-end lg:gap-5"
          >
            {links.map(({ href, label, icon }) => (
              <a
                key={href}
                href={href}
                aria-current={current === href ? "page" : undefined}
                className="text-muted hover:text-ink aria-[current]:text-ink relative flex min-h-11 items-center justify-center gap-1.5 px-1 aria-[current]:font-semibold max-[370px]:gap-1 max-[370px]:text-xs"
              >
                <Icon name={icon} className="max-[370px]:size-3.5" />
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-0.5 justify-self-end sm:gap-1">
            <button
              type="button"
              className="appearance icon-button"
              aria-label="Dark mode"
              aria-pressed="false"
            >
              <Icon name="moon" className="size-5" />
              <Icon name="sun" className="size-5" />
            </button>
            <a
              href="https://github.com/visose/RhinoPackages"
              aria-label="Rhino Packages on GitHub"
              title="GitHub"
              target="_blank"
              rel="noreferrer"
              className="icon-button"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[21px] fill-current">
                <path d="M12 .5C5.6.5.4 5.7.4 12.1c0 5.1 3.3 9.5 7.9 11 .6.1.8-.3.8-.6v-2.2c-3.2.7-3.9-1.4-3.9-1.4-.5-1.4-1.3-1.7-1.3-1.7-1.1-.7.1-.7.1-.7 1.1.1 1.7 1.2 1.7 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.7.4-1.2.7-1.5-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.7.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.1c0 .3.2.7.8.6a11.6 11.6 0 0 0 7.9-11C23.6 5.7 18.4.5 12 .5Z" />
              </svg>
            </a>
            <a
              href="https://buymeacoffee.com/visose"
              data-support
              target="_blank"
              rel="noreferrer"
              className="text-ui inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#ffdd00] px-4 font-medium text-[#1d1d1f] hover:bg-[#f5cf00] max-[480px]:w-10 max-[480px]:px-0 sm:ml-2"
              title="Buy me a coffee"
              aria-label="Support Rhino Packages: Buy me a coffee"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 28"
                className="w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinejoin="round"
              >
                <path fill="white" d="M2.8 9.3 4.6 25q5.4 2 10.8 0l1.8-15.7Z" />
                <path
                  fill="currentColor"
                  stroke="none"
                  d="M5 13q3 1.3 5-.2t5-.5L13.8 23q-3.8 1.5-7.6 0Z"
                />
                <path
                  fill="#ffdd00"
                  d="m2 5.8-1 3q9 2.1 18 0l-1-3-1.8-.3-.5-3.1Q10 .7 4.3 2.4l-.5 3.1Z"
                />
                <path d="M3 5.6q7 1.5 14 0" />
              </svg>
              <span className="max-[560px]:hidden">Buy me a coffee</span>
              <span className="max-[480px]:hidden min-[560px]:hidden">Support</span>
            </a>
          </div>
        </div>
      </header>
    </>
  );
}
