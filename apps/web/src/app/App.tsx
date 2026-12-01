import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes, useParams } from "react-router-dom";

import { CheckPage } from "../features/check/CheckPage.js";
import { ClaimPage } from "../features/claim/ClaimPage.js";
import { DemoPage } from "../features/demo/DemoPage.js";
import { LandingPage } from "../features/landing/LandingPage.js";
import { CreateRequestPage } from "../features/pay-request/CreateRequestPage.js";
import { PayPage } from "../features/payment/PayPage.js";
import { ProfilePage } from "../features/profile/ProfilePage.js";
import { CrashPanel } from "../ui/StatePanel.js";
import { ui } from "../ui/styles.js";
import { ErrorBoundary } from "./ErrorBoundary.js";
import { Layout } from "./Layout.js";
import { NotFound } from "./NotFound.js";

/**
 * Every page state in one place, for the owner to look at in development only. Vite replaces
 * `import.meta.env.DEV` with false in a production build, so this import and its route are dropped.
 */
const StatesPage = import.meta.env.DEV ? lazy(() => import("../features/dev/StatesPage.js").then((m) => ({ default: m.StatesPage }))) : null;


/** React Router matches a whole path segment only, so `/@alice` arrives here as the segment `@alice`. */
function ProfileRoute() {
  const { profile = "" } = useParams();
  return profile.startsWith("@") && profile.length > 1 ? <ProfilePage handle={profile.slice(1)} /> : <NotFound />;
}

export function App() {
  return (
    <ErrorBoundary
      fallback={
        <main className="mx-auto w-full max-w-app px-4 py-16 sm:px-6">
          <CrashPanel />
        </main>
      }
    >
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<LandingPage />} />
          <Route path="check" element={<CheckPage />} />
          <Route path="claim" element={<ClaimPage />} />
          <Route path="request" element={<CreateRequestPage />} />
          <Route path="pay/:id" element={<PayPage />} />
          <Route path="demo" element={<DemoPage />} />
          {StatesPage && (
            <Route
              path="dev/states"
              element={
                <Suspense fallback={null}>
                  <StatesPage />
                </Suspense>
              }
            />
          )}
          <Route path=":profile" element={<ProfileRoute />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
    </ErrorBoundary>
  );
}
