export function PlaceholderPage({ title }) {
  return (
    <section>
      <h1 style={{ fontSize: 'var(--text-xl)', marginBottom: 'var(--sp-3)' }}>
        {title}
      </h1>
      <p style={{ color: 'var(--ink-soft)' }}>
        This page is built in a later task
      </p>
    </section>
  );
}
