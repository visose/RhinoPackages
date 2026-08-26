import type { ReactNode } from "react";

interface IconProps {
  className?: string;
}

interface SvgIconProps extends IconProps {
  children: ReactNode;
}

function SvgIcon({ className, children }: SvgIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function DownloadIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 3v12m0 0 4-4m-4 4-4-4M5 18v2h14v-2"
      />
    </SvgIcon>
  );
}

export function ArrowLeftIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 12H5m0 0 6-6m-6 6 6 6" />
    </SvgIcon>
  );
}

export function ArrowRightIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m0 0-6-6m6 6-6 6" />
    </SvgIcon>
  );
}

export function CalendarIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1Z"
      />
    </SvgIcon>
  );
}

export function UserIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 8 0 0 1 16 0"
      />
    </SvgIcon>
  );
}
