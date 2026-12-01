import { Search } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { ui } from "../../ui/styles.js";

/** One forgiving field for an address, a handle, a domain or a profile link. */
export function LookupForm({ initial = "", onSubmit, size = "md" }: { initial?: string; onSubmit: (query: string) => void; size?: "md" | "lg" }) {
  const [value, setValue] = useState(initial);
  const id = useId();
  useEffect(() => setValue(initial), [initial]);
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(value.trim());
      }}
    >
      <label htmlFor={id} className="sr-only">
        Address, GitHub username, domain or profile link
      </label>
      <div className={`flex flex-col gap-2 sm:flex-row sm:items-center sm:rounded-full sm:border sm:border-line-strong sm:bg-card sm:p-1.5 sm:shadow-soft`}>
        <div className="relative flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
          <input
            id={id}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="0x…, qor1…, @handle or domain…"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            className={`${ui.input} rounded-full pl-12 sm:border-0 sm:shadow-none ${size === "lg" ? "sm:min-h-14 sm:text-[17px]" : ""}`}
          />
        </div>
        <button type="submit" className={`${ui.primary} w-full sm:w-auto ${size === "lg" ? "sm:min-h-14 sm:px-8" : ""}`}>
          Check
        </button>
      </div>
      <p className={ui.hint}>Paste an address, a GitHub username, a domain or a profile link.</p>
    </form>
  );
}
