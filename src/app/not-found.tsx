/* eslint-disable @next/next/no-html-link-for-pages -- Clear the destination document's camera policy on navigation. */
export default function NotFound() {
  return <section className="shell workflow-layout" aria-labelledby="not-found-heading">
    <header className="workflow-heading">
      <h1 id="not-found-heading">Page unavailable</h1>
    </header>
    <a className="button button-primary" href="/">Back to ScoutBharat</a>
  </section>;
}
