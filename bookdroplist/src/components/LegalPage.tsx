/** A section of the terms or the privacy policy: a heading, paragraphs and, as an array, a bulleted list */
export interface LegalSection {
  h: string
  body: (string | string[])[]
}

export default function LegalPage({ title, updated, sections }: { title: string; updated: string; sections: LegalSection[] }) {
  return (
    <main className="page-main mx-auto max-w-2xl">
      <h1 className="page-title">{title}</h1>
      <p className="page-subtitle">{updated}</p>
      <div className="mt-8 space-y-8">
        {sections.map((s) => (
          <section key={s.h}>
            <h2 className="text-lg font-semibold">{s.h}</h2>
            <div className="mt-2 space-y-3 leading-relaxed text-foreground/90">
              {s.body.map((b, i) =>
                typeof b === 'string' ? (
                  <p key={i}>{b}</p>
                ) : (
                  <ul key={i} className="list-disc space-y-1.5 pl-5">
                    {b.map((li) => (
                      <li key={li}>{li}</li>
                    ))}
                  </ul>
                ),
              )}
            </div>
          </section>
        ))}
      </div>
    </main>
  )
}
