import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";

// Tells React this is a test environment, so act() flushes effects and updates.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Renders into a fresh jsdom container, inside a router; returns the container and a cleanup. */
export function render(ui: ReactNode): { container: HTMLDivElement; root: Root; rerender: (next: ReactNode) => void; unmount: () => void } {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(<MemoryRouter>{ui}</MemoryRouter>));
  return {
    container,
    root,
    rerender: (next) => act(() => root.render(<MemoryRouter>{next}</MemoryRouter>)),
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

export { act };
