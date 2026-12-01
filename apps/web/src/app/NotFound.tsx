import { NotFoundPanel } from "../ui/StatePanel.js";
import { ui } from "../ui/styles.js";

/** An unknown route: the heading says it, the text only adds the help. */
export function NotFound() {
  return (
    <section className={ui.page}>
      <NotFoundPanel title="This page doesn't exist.">
        <p>Profiles look like /@username and pay links like /pay/12. To look someone up, paste their address, GitHub username or domain.</p>
      </NotFoundPanel>
    </section>
  );
}
