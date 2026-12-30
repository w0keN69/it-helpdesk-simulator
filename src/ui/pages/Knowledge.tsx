import { useState } from 'react'
import { articleById, ARTICLES, searchArticles, TOPICS, type Article } from '../../content/knowledge'
import { SCENARIOS } from '../../scenarios'
import { PageTitle, Resources, useFocusOn } from '../bits'

export function ArticleBody({ a, level = 2 }: { a: Article; level?: 2 | 4 }) {
  const H = level === 2 ? 'h2' : 'h4'
  return <div className="article"><p className="lead">{a.summary}</p>
    {a.sections.map((s) => <section key={s.h}><H>{s.h}</H>{s.list && <ul>{s.list.map((x) => <li key={x}>{x}</li>)}</ul>}{s.steps && <ol>{s.steps.map((x) => <li key={x}>{x}</li>)}</ol>}{s.cmds && <dl className="cmds">{s.cmds.map((c) => <div key={c.c}><dt><code>{c.c}</code></dt><dd>{c.d}</dd></div>)}</dl>}{s.p && <p>{s.p}</p>}</section>)}
    {a.resources.length > 0 && <section><H>Official sources</H><Resources ids={a.resources} /></section>}</div>
}

/** Search used both on its own page and inside a ticket, where articles open in place. */
export function ArticleSearch({ inline = false }: { inline?: boolean }) {
  const [q, setQ] = useState(''); const [open, setOpen] = useState<Article | null>(null); const hits = searchArticles(q); const top = useFocusOn<HTMLHeadingElement>(open)
  if (inline && open) return <><button className="btn small" onClick={() => setOpen(null)}>Back to search</button><h3 ref={top} tabIndex={-1}>{open.title}</h3><ArticleBody a={open} level={4} /></>
  const row = (a: Article) => <li key={a.id}>{inline ? <button className="linkish" onClick={() => setOpen(a)}>{a.title}</button> : <a href={`#/kb/${a.id}`}>{a.title}</a>}<span className="muted">{a.summary}</span></li>
  const H = inline ? 'h4' : 'h2'
  return <>
    {inline && <h3 ref={top} tabIndex={-1}>Knowledge base</h3>}
    <form role="search" className="filters" onSubmit={(e) => e.preventDefault()}><label>Search the knowledge base<input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="169.254, spooler, quarantine" /></label></form>
    {q.trim().length > 1 ? <><p role="status" className="muted">{hits.length} {hits.length === 1 ? 'article' : 'articles'}</p>{hits.length ? <ul className="rows">{hits.map(row)}</ul> : <p>No article matches. Try the error code, or one word from the symptom.</p>}</>
      : TOPICS.map((t) => <section key={t.id}><H>{t.label}</H><ul className="rows">{ARTICLES.filter((a) => a.topic === t.id).map(row)}</ul></section>)}
  </>
}

export function Knowledge({ id }: { id?: string }) {
  const a = id ? articleById(id) : undefined
  if (id && !a) return <div className="stack"><PageTitle lead="It may have been renamed.">Article not found</PageTitle><p><a href="#/kb">Go to the knowledge base</a></p></div>
  if (!a) return <div className="stack"><PageTitle lead="Short articles on how things work, how they fail and what to check.">Knowledge base</PageTitle><ArticleSearch /></div>
  const practise = SCENARIOS.filter((s) => s.skills.some((k) => a.skills.includes(k))).sort((x, y) => x.difficulty - y.difficulty).slice(0, 4)
  return <div className="stack"><PageTitle>{a.title}</PageTitle><ArticleBody a={a} />
    {practise.length > 0 && <section><h2>Practise this</h2><ul className="rows">{practise.map((s) => <li key={s.id}><a href={`#/ticket/${s.id}`}>{s.subject}</a><span className="muted">{s.id}, level {s.difficulty} of 5</span></li>)}</ul></section>}
    <p><a href="#/kb">All articles</a></p></div>
}
