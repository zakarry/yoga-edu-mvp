interface StaticInfoSection {
  heading: string;
  body: string;
  /** 本文の下に出す外部リンク（お問い合わせ先など）。 */
  link?: { label: string; href: string };
}

interface StaticInfoPageProps {
  eyebrow: string;
  title: string;
  intro: string;
  sections: StaticInfoSection[];
}

export function StaticInfoPage({ eyebrow, title, intro, sections }: StaticInfoPageProps) {
  return (
    <div className="page-shell static-info-page">
      <section className="hero-panel compact-hero static-info-hero">
        <div>
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{intro}</p>
        </div>
      </section>

      <section className="panel static-info-panel">
        <div className="static-info-stack">
          {sections.map((section) => (
            <article key={section.heading} className="static-info-block">
              <h3>{section.heading}</h3>
              <p>{section.body}</p>
              {section.link && (
                <p>
                  <a className="secondary-button" href={section.link.href} target="_blank" rel="noopener noreferrer">
                    {section.link.label}
                  </a>
                </p>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
