import catalog from "@/data/ebooks.json";

export function EbookCatalog({ isChinese = true }: { isChinese?: boolean }) {
  return (
    <section aria-labelledby="ebooks-title" className="space-y-5">
      <header className="space-y-2">
        <h1
          id="ebooks-title"
          className="text-3xl font-semibold tracking-tight text-slate-950"
        >
          {isChinese ? "电子书" : "E-books"}
        </h1>
        <p className="text-sm text-text-subtle">
          {isChinese ? "可下载版本" : "Available release downloads"} ·{" "}
          {catalog.release.version}
        </p>
      </header>

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {catalog.books.map((book) => (
          <li key={book.slug}>
            <article className="flex h-full flex-col rounded-[1rem] border border-slate-900/8 bg-white p-5 shadow-[var(--shadow-soft)]">
              <h2 className="text-base font-semibold leading-6 text-slate-950">
                {book.title}
              </h2>
              <p className="mt-2 text-sm text-text-subtle">
                {isChinese ? "版本" : "Version"} {book.version} · ZIP
              </p>
              <div className="mt-auto flex flex-wrap gap-x-4 gap-y-2 pt-5 text-sm">
                <a
                  className="font-medium text-primary hover:underline"
                  href={book.download}
                >
                  {isChinese ? "下载源码包" : "Download source package"}
                </a>
                <a
                  className="text-text-muted hover:text-primary"
                  href={book.readme}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {isChinese ? "阅读介绍" : "Read about this book"}
                </a>
              </div>
              <p className="mt-3 break-all text-xs text-text-subtle">
                SHA-256: {book.sha256}
              </p>
            </article>
          </li>
        ))}
      </ul>
      <p className="text-xs text-text-subtle">
        {isChinese ? "来源版本" : "Source revision"}: {catalog.source.commit} ·{" "}
        {catalog.source.repository}
      </p>
    </section>
  );
}
