import { useEffect, useState } from 'react'
import { api } from './api'
import Assistant from './components/Assistant'
import { BookOpen, CircleHelp, X, Plus, MessageCircle } from 'lucide-react'
import Dashboard from './components/Dashboard'
import UploadForm from './components/UploadForm'
import type { Plan, Update } from './types'

const storage = 'study-path-key'

export default function App() {
  const [draft,setDraft] = useState('')
  const [help,setHelp] = useState(false)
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
      setDraft('')
      setPlan(undefined)
    })
  }

  const notes = plan ? plan.notes ?? plan.topics.map(t=>t.summary.join('\n')).join('\n') : draft
  return <>
    <header className="top"><div className="wrap row">
      <div className="logo"><span><BookOpen size={23}/></span>Study Path</div>
      <nav>
        <a href="#assistant"><MessageCircle size={17}/>Assistant</a>
        <button onClick={()=>setHelp(true)}><CircleHelp size={17}/>Help</button>
        {plan && <button className="btn" onClick={reset} disabled={busy}><Plus size={16}/>New plan</button>}
      </nav>
    </div></header>
    <main className="wrap">
      <h1>{plan ? 'Your study schedule' : 'Build your study plan'}</h1>
      <p className="intro">{plan ? 'Check your progress and adjust your day as you learn.' : 'Turn your notes into a daily schedule with practice quizzes and revision.'}</p>
      {error && <div role="alert">{error} <button className="underline" onClick={() => location.reload()}>Reload</button></div>}
      <div className="workspace">
        {plan ? <Dashboard plan={plan} update={update} busy={busy}/> :
          <UploadForm loading={busy} notes={draft} edit={setDraft}
            generate={(days_left,hours_per_day)=>run(async()=>{
              const next=await api('generate-plan',undefined,{syllabus_text:draft,days_left,hours_per_day})
              localStorage.setItem(storage,next.key!)
              setPlan(next)
              window.scrollTo(0,0)
            })}/>}
        <Assistant notes={notes} setup={()=>setHelp(true)}/>
      </div>
    </main>
    {help && <dialog ref={el=>{if(el && !el.open)el.showModal()}} onClose={()=>setHelp(false)}>
      <div className="row"><h2>Using Study Path</h2><button aria-label="Close" onClick={()=>setHelp(false)}><X size={20}/></button></div>
      <p>Upload text-based PDFs or Word documents, paste notes, or use a photo for OCR. Check the extracted text before creating your schedule. Editing notes clears the chat.</p>
      <p>Local mode finds passages and extracts key sentences. To enable AI chat, get a <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Gemini API key</a> and add it to <code>backend/.env</code>.</p>
      <pre>GEMINI_API_KEY=your_key_here</pre>
      <p>Restart the backend, reload, then select Use Gemini. Save your draft first. Google applies usage limits and may use free-tier content to improve its services. Avoid sending sensitive notes.</p>
    </dialog>}
  </>
}
