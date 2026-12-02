import type { TemplateInfo } from '../../core/templates/info.ts';

/** Which template the design is built from, what it is, and what it cannot do yet. */
export function TemplateCard({ info }: { info: TemplateInfo }) {
  return (
    <section className="template-card" aria-label="Template">
      <p className="template-label">Template</p>
      <h1>{info.name}</h1>
      <p className="template-summary">{info.summary}</p>
      <details>
        <summary>What it can't do yet</summary>
        <ul>{info.limits.map((l) => <li key={l}>{l}</li>)}</ul>
        <p className="note">It is the only template so far. Other shapes need their own joints and assembly order worked out first.</p>
      </details>
    </section>
  );
}
