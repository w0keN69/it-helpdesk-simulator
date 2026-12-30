import { useState } from 'react'
import { exportJson, importJson, resetAll, setSettings, useApp } from '../../state/store'
import { Confirm, PageTitle, Toned } from '../bits'

export function Settings() {
  const { progress: p } = useApp(); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null); const [target, setTarget] = useState(String(p.settings.dailyTarget)); const valid = /^([1-9]|10)$/.test(target.trim())
  const download = () => {
    const url = URL.createObjectURL(new Blob([exportJson()], { type: 'application/json' })); const a = document.createElement('a')
    a.href = url; a.download = `helpdesk-progress-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMsg({ ok: true, text: 'Progress exported. Keep the file somewhere safe.' })
  }
  const upload = async (f: File | undefined) => {
    if (!f) return
    if (f.size > 5_000_000) { setMsg({ ok: false, text: 'This file is too large to be an export from this simulator.' }); return }
    const err = importJson(await f.text()); setMsg(err ? { ok: false, text: err } : { ok: true, text: 'Progress restored.' })
  }
  return (
    <div className="stack">
      <PageTitle>Settings</PageTitle>
      <section className="panel"><h2>Practice</h2>
        <div className="field"><label htmlFor="target">Daily target</label><span className="hint" id="target-hint">Tickets to close each day, from 1 to 10</span>
          <input id="target" inputMode="numeric" value={target} aria-invalid={!valid} aria-describedby={valid ? 'target-hint' : 'target-hint target-error'} onChange={(e) => { setTarget(e.target.value); if (/^([1-9]|10)$/.test(e.target.value.trim())) setSettings({ dailyTarget: Number(e.target.value) }) }} />
          <p className="error" id="target-error" role="status">{!valid && 'Enter a whole number from 1 to 10.'}</p></div>
        <fieldset><legend>Appearance</legend><div className="seg">{([['system', 'Same as device'], ['light', 'Light'], ['dark', 'Dark']] as const).map(([v, l]) => <label key={v}><input type="radio" name="theme" checked={p.settings.theme === v} onChange={() => setSettings({ theme: v })} /><span>{l}</span></label>)}</div></fieldset>
      </section>
      <section className="panel"><h2>Your data</h2>
        <p>Progress is stored in this browser only. Nothing is sent anywhere. Export it before you clear your browser or change device.</p>
        <p className="muted">{p.attempts.length} closed tickets, {p.reviews.length} review answers, {p.shifts.length} shifts</p>
        <div className="row"><button className="btn primary" onClick={download}>Export progress</button><label className="btn file">Restore from a file<input type="file" accept="application/json,.json" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = '' }} /></label></div>
        <p className="muted">Restoring replaces the progress that is on this device.</p>
        <p role="status">{msg && <Toned tone={msg.ok ? 'ok' : 'bad'}>{msg.text}</Toned>}</p>
        <Confirm className="btn danger" label="Reset progress" question="Delete all results, reviews and open tickets on this device? This can't be undone." action="Yes, delete everything" onYes={() => { resetAll(); setMsg({ ok: true, text: 'Progress reset.' }) }} />
      </section>
      <section className="panel"><h2>About</h2><p>Kopjeview Logistics, its people, addresses and systems are invented. Commands and consoles are simulated in your browser and never touch a real computer or account. Product names belong to their owners, who don't sponsor or endorse this project.</p></section>
    </div>
  )
}
