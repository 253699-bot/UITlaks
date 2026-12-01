import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

const base = (props: IconProps) => ({
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  ...props,
});

export const IconChart = (props: IconProps) => (
  <svg {...base(props)}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>
);
export const IconFile = (props: IconProps) => (
  <svg {...base(props)}><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></svg>
);
export const IconHome = (props: IconProps) => (
  <svg {...base(props)}><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /></svg>
);
export const IconTheme = (props: IconProps) => (
  <svg {...base(props)}><circle cx="12" cy="12" r="9" /><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor" /></svg>
);
export const IconLogout = (props: IconProps) => (
  <svg {...base(props)}><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" /></svg>
);
export const IconExternal = (props: IconProps) => (
  <svg {...base(props)}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>
);
export const IconRefresh = (props: IconProps) => (
  <svg {...base(props)}><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" /></svg>
);
