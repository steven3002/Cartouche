import { WifiOff } from "lucide-react";
import { useEffect, useState } from "react";

/** Whether the browser says it has a connection, following its online and offline events. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    setOnline(navigator.onLine);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  return online;
}

/** Shown while the browser has no connection; it goes away by itself when the connection returns. */
export function OfflineBanner({ force = false }: { force?: boolean }) {
  const online = useOnline();
  if (online && !force) return null;
  return (
    <div role="status" className="mx-auto w-full max-w-app px-4 pt-3 sm:px-6">
      <div className="flex gap-3 rounded-2xl border border-ink/20 bg-ink px-4 py-3 text-[15px] leading-6 text-white">
        <WifiOff aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-lime" />
        <p>
          <strong className="font-bold">You're offline.</strong> Cartouche can't read the chain or check proofs until you're back online, so anything on
          screen may be out of date. This goes away when the connection returns.
        </p>
      </div>
    </div>
  );
}
