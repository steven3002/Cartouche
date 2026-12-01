import "@rainbow-me/rainbowkit/styles.css";
import "./ui/tokens.css";

import { lightTheme, RainbowKitProvider } from "@rainbow-me/rainbowkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { createRoot } from "react-dom/client";
import { WagmiProvider } from "wagmi";

import { App } from "./app/App.js";
import { Refusal } from "./ui/refusals.js";
import { config } from "./wagmi.js";

// A refusal is final (for example an unknown request); only network failures are retried.
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: (count, error) => !(error instanceof Refusal) && count < 2 } },
});

// The wallet modal follows the page: olive ink actions, large radii, the same type.
const walletTheme = (() => {
  const theme = lightTheme({ accentColor: "#12160F", accentColorForeground: "#FFFFFF", borderRadius: "large", fontStack: "system" });
  return { ...theme, fonts: { body: "\"Plus Jakarta Sans\", system-ui, sans-serif" } };
})();

const container = document.getElementById("root");
if (!container) {
  throw new Error("Root element #root not found");
}

createRoot(container).render(
  <React.StrictMode>
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider theme={walletTheme}>
          <App />
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  </React.StrictMode>,
);
