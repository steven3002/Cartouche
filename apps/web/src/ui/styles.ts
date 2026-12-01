/** Shared class lists, so every page's controls look and behave alike (48px tall, 16px text). */
const base =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold transition-[background-color,transform] duration-150 ease-out active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-100";

export const ui = {
  /** The page's one main action: olive ink, white words. Disabled keeps 4.5:1 text on a grey fill. */
  primary: `${base} bg-ink text-white hover:bg-ink-2 disabled:bg-neutral-tint disabled:text-muted`,
  /** A secondary action: outlined in ink. */
  secondary: `${base} border border-ink bg-transparent text-ink hover:bg-ink/5 disabled:border-line-strong disabled:text-muted`,
  /** A quiet action on a light surface. */
  quiet: "inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink underline-offset-4 hover:bg-ink/5 hover:underline disabled:text-muted",
  /** For “Don't pay” and other refusals of a risky step. */
  danger: `${base} bg-danger text-white hover:brightness-95`,
  input:
    "block min-h-12 w-full rounded-2xl border border-line-strong bg-card px-4 text-base text-ink placeholder:text-muted focus-visible:border-ink",
  label: "mb-1.5 block text-sm font-semibold text-ink",
  hint: "mt-1.5 text-sm text-muted",
  card: "rounded-card border border-line bg-card shadow-soft",
  /** A link inside running text. */
  link: "font-semibold text-ink underline decoration-1 underline-offset-4 hover:decoration-2",
  eyebrow: "text-xs font-bold uppercase tracking-[0.14em] text-muted",
  h1: "font-display text-[40px] leading-[1.05] tracking-[-0.01em] text-ink sm:text-[52px]",
  h2: "font-display text-[32px] leading-[1.1] text-ink sm:text-[40px]",
  page: "mx-auto w-full max-w-app px-4 pb-16 pt-8 sm:px-6",
} as const;
