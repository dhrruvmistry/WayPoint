export const Ribbon = ({ className = "", ...rest }: React.ComponentProps<"div">) => (
  <div aria-hidden className={`ribbon ${className}`} {...rest}><i /><i /><i /><i /></div>
);

/** The mark: a jet's tail fin, painted in the ribbon's colours. */
export const Mark = ({ className = "h-7" }: { className?: string }) => (
  <svg viewBox="0 0 52 40" className={className} aria-hidden>
    <path d="M0 40V32H22L36 0H52V40Z" fill="var(--ink)" />
    <path d="M36 0H52V10H31.6Z" fill="var(--s1)" />
    <path d="M31.6 10H52V20H27.2Z" fill="var(--s2)" />
    <path d="M27.2 20H52V30H22.9Z" fill="var(--s3)" />
  </svg>
);
