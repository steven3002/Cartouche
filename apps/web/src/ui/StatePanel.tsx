import { CloudOff, Home, RotateCw, TriangleExclamationPoint } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";

import { LookupForm } from "../features/check/LookupForm.js";
import { describeError, UNAVAILABLE_TITLE } from "./loadError.js";
import { LogoMark } from "./Logo.js";
import { Notice } from "./Notice.js";
import { ui } from "./styles.js";

/** A whole-page state: an icon or the empty cartouche, a heading, plain words and the way on. */
export function StatePanel({
  icon,
  title,
  children,
  actions,
  headingLevel = 1,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  actions?: ReactNode;
  headingLevel?: 1 | 2;
}) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <div className="anim-fade">
      <div className="text-ink" aria-hidden="true">
        {icon}
      </div>
      <Heading className={`${headingLevel === 1 ? ui.h1 : "text-[28px] font-bold leading-9 text-ink"} mt-6`}>{title}</Heading>
      <div className="mt-3 space-y-3 text-[17px] leading-7 text-ink/85">{children}</div>
      {actions && <div className="mt-6">{actions}</div>}
    </div>
  );
}

/** Not found: says what was asked for, then offers the lookup field and the home page. */
export function NotFoundPanel({ title, children }: { title: string; children: ReactNode }) {
  const navigate = useNavigate();
  return (
    <StatePanel
      icon={<LogoMark size={64} />}
      title={title}
      actions={
        <>
          <LookupForm onSubmit={(q) => navigate(q ? `/check?q=${encodeURIComponent(q)}` : "/check")} />
          <Link to="/" className={`${ui.quiet} mt-4 min-h-12 px-0 text-[15px]`}>
            <Home aria-hidden="true" className="h-4 w-4" />
            Go to the home page
          </Link>
        </>
      }
    >
      {children}
    </StatePanel>
  );
}

/**
 * The chain did not answer: shown in place of the content (never next to old data), with what
 * still works and a way to try again. It never says "not found" or "not paid".
 */
export function ChainUnavailable({ what, onRetry, compact = false }: { what: string; onRetry?: () => unknown; compact?: boolean }) {
  const [retrying, setRetrying] = useState(false);
  const retry = onRetry
    ? async () => {
        setRetrying(true);
        try {
          await onRetry();
        } finally {
          setRetrying(false);
        }
      }
    : undefined;
  const body = (
    <>
      <p>
        We couldn't reach QoreChain testnet, so we can't show {what} right now. That doesn't mean it's missing: what's on chain is still there, we just can't
        read it at the moment.
      </p>
      <p className="text-[15px] text-muted">
        Still working: the rest of this site, how Cartouche works, and the{" "}
        <Link to="/demo" className={ui.link}>
          look-alike demo
        </Link>
        . Try again in a minute.
      </p>
    </>
  );
  const button = retry && (
    <button type="button" className={ui.primary} disabled={retrying} onClick={() => void retry()}>
      <RotateCw aria-hidden="true" className="h-4 w-4" />
      {retrying ? "Trying again…" : "Try again"}
    </button>
  );
  if (compact)
    return (
      <div role="status" className="my-4 rounded-card border border-line-strong/50 bg-neutral-tint p-5">
        <p className="flex items-center gap-2 text-base font-bold text-ink">
          <CloudOff aria-hidden="true" className="h-5 w-5 text-muted" />
          {UNAVAILABLE_TITLE}
        </p>
        <div className="mt-2 space-y-2 text-[15px] leading-6 text-ink">{body}</div>
        {button && <div className="mt-4">{button}</div>}
      </div>
    );
  return (
    <div role="status">
      <StatePanel icon={<CloudOff className="h-14 w-14 text-muted" strokeWidth={1.75} />} title={UNAVAILABLE_TITLE} actions={button}>
        {body}
      </StatePanel>
    </div>
  );
}

/** The crash page's content: no stack trace or raw text, just the way back. */
export function CrashPanel() {
  return (
    <div role="alert">
      <StatePanel
        icon={<TriangleExclamationPoint className="h-14 w-14 text-warning" strokeWidth={1.75} />}
        title="Something went wrong"
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" className={ui.primary} onClick={() => window.location.reload()}>
              <RotateCw aria-hidden="true" className="h-4 w-4" />
              Reload
            </button>
            <a href="/" className={ui.secondary}>
              <Home aria-hidden="true" className="h-4 w-4" />
              Go to the home page
            </a>
          </div>
        }
      >
        <p>This page hit a problem and stopped. Reloading usually fixes it.</p>
        <p className="text-[15px] text-muted">
          If you were in the middle of a payment or a claim, look it up in the explorer before you try again, so nothing happens twice.
        </p>
      </StatePanel>
    </div>
  );
}

/**
 * A failed read: the testnet-not-answering state when the network failed, otherwise the plain
 * reason in a notice. `compact` fits it inside a card or a ticket instead of a whole page.
 */
export function LoadError({ error, what, onRetry, compact = false }: { error: unknown; what: string; onRetry?: () => unknown; compact?: boolean }) {
  const d = describeError(error);
  if (d.kind === "unavailable") return <ChainUnavailable what={what} onRetry={onRetry} compact={compact} />;
  return <Notice kind="error">{d.text}</Notice>;
}

