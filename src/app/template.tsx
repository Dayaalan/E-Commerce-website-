/** Light page-enter transition (CSS only, no JavaScript). Reduced motion turns it off in globals.css. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-[page-in_240ms_var(--ease-out)_both]">{children}</div>;
}
