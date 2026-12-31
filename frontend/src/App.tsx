import { useEffect, useState } from 'react'
import { api, uploadImage } from './api'
import Dashboard from './components/Dashboard'
import UploadForm from './components/UploadForm'
import type { Plan, Update } from './types'

const storage = 'study-path-key'

export default function App() {
  const [plan, setPlan] = useState<Plan>()
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  async function run(task: () => Promise<void>) {
    setBusy(true)
    setError('')
    try { await task() }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save changes.') }
    finally { setBusy(false) }
  }

  useEffect(() => {
    const key = localStorage.getItem(storage)
    if (!key) { setBusy(false); return }
    let active = true
    api('plan', key).then(p => { if (active) setPlan(p) })
      .catch(e => { if (active) setError(e.message) })
      .finally(() => { if (active) setBusy(false) })
    return () => { active = false }
  }, [])

  const update: Update = (action, topic_id, answers) => run(async () => {
    setPlan(await api('progress', localStorage.getItem(storage)!, {
      action, topic_id, answers, version: plan?.version,
    }))
  })

  function reset() {
    if (confirm('Delete this plan and its progress to start over?')) run(async () => {
      await api('plan', localStorage.getItem(storage)!, undefined, 'DELETE')
      localStorage.removeItem(storage)
      setPlan(undefined)
    })
  }

  return <main className="max-w-3xl mx-auto px-5 py-10">
    <header className="mb-8 flex justify-between items-center">
      <div>
        <p className="text-brand-300 uppercase text-xs font-bold tracking-widest">Study Path</p>
        <h1 className="text-3xl font-bold mt-2">{plan ? 'Your study schedule' : 'Plan your exam prep'}</h1>
        {!plan && <p className="mt-3 text-slate-300">Add your notes. Quiz yourself. Your schedule adapts as you learn.</p>}
      </div>
      {plan && <button className="btn" onClick={reset} disabled={busy}>New plan</button>}
    </header>
    {error && <div role="alert" className="sticky top-2 z-10 bg-red-950 p-4 rounded-xl mb-4">{error} <button className="underline" onClick={() => location.reload()}>Reload</button></div>}
    {plan ? <Dashboard plan={plan} update={update} busy={busy}/> :
      <div className="glass rounded-2xl p-6">
        <UploadForm loading={busy} onImageUpload={uploadImage}
          onGenerate={(syllabus_text, days_left, hours_per_day) => run(async () => {
            const next = await api('generate-plan', undefined, {syllabus_text, days_left, hours_per_day})
            localStorage.setItem(storage, next.key!)
            setPlan(next)
          })}/>
      </div>}
    <footer className="mt-10 text-center text-xs text-slate-400">Saved on your Study Path server · Keep this browser to resume</footer>
  </main>
}
