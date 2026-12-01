import { BrowserRouter, Route, Routes, useNavigate, useParams } from "react-router-dom";

import { CheckPage } from "../features/check/CheckPage.js";
import { ClaimPage } from "../features/claim/ClaimPage.js";
import { DemoPage } from "../features/demo/DemoPage.js";
import { LandingPage } from "../features/landing/LandingPage.js";
import { CreateRequestPage } from "../features/pay-request/CreateRequestPage.js";
import { PayPage } from "../features/payment/PayPage.js";
import { ProfilePage } from "../features/profile/ProfilePage.js";
import { LookupForm } from "../features/check/LookupForm.js";
import { LogoMark } from "../ui/Logo.js";
import { ui } from "../ui/styles.js";
import { Layout } from "./Layout.js";

function NotFound() {
  const navigate = useNavigate();
  return (
    <section className={ui.page} aria-labelledby="notfound-title">
      <LogoMark size={64} className="text-ink" />
      <h1 id="notfound-title" className={`${ui.h1} mt-6`}>
        This page doesn't exist.
      </h1>
      <p className="mt-3 text-[17px] leading-7 text-ink/85">This page does not exist. Profiles look like /@username.</p>
      <div className="mt-6">
        <LookupForm onSubmit={(q) => navigate(q ? `/check?q=${encodeURIComponent(q)}` : "/check")} />
      </div>
    </section>
  );
}

/** React Router matches a whole path segment only, so `/@alice` arrives here as the segment `@alice`. */
function ProfileRoute() {
  const { profile = "" } = useParams();
  return profile.startsWith("@") && profile.length > 1 ? <ProfilePage handle={profile.slice(1)} /> : <NotFound />;
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<LandingPage />} />
          <Route path="check" element={<CheckPage />} />
          <Route path="claim" element={<ClaimPage />} />
          <Route path="request" element={<CreateRequestPage />} />
          <Route path="pay/:id" element={<PayPage />} />
          <Route path="demo" element={<DemoPage />} />
          <Route path=":profile" element={<ProfileRoute />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
