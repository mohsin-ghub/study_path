import { useRef, useState } from 'react'
import { ArrowRight, CalendarDays, Clock3, CloudUpload, FileText, Minus, Plus, X } from 'lucide-react'
import { uploadNotes } from '../api'

const sample = `Unit 1: Photosynthesis
- Chlorophyll captures light energy inside chloroplasts.
- Plants convert carbon dioxide and water into glucose and oxygen.
- Light reactions produce ATP and NADPH.

Unit 2: Cellular respiration
- Glycolysis breaks glucose into two molecules of pyruvate.
- Mitochondria produce ATP using oxygen.
- Fermentation releases energy without oxygen.`

function Stepper({days, value, change}: {days?: boolean; value: number; change: (n:number)=>void}) {
  const min = days ? 1 : 0.5, max = days ? 365 : 24
  const label = days ? 'Days to exam' : 'Hours per day'
  const Icon = days ? CalendarDays : Clock3
  return <div className="step">
    <label><Icon size={17}/>{label}</label>
    <div>
      <button type="button" aria-label={'Decrease '+label} disabled={value<=min} onClick={()=>change(value-min)}><Minus size={16}/></button>
      <input type="number" aria-label={label} required min={min} max={max} step={min}
        value={value || ''} onChange={e=>change(Number(e.target.value))}/>
      <button type="button" aria-label={'Increase '+label} disabled={value>=max} onClick={()=>change(value+min)}><Plus size={16}/></button>
    </div>
  </div>
}

export default function UploadForm({notes, edit, loading, generate}: {
  notes:string; edit:(text:string)=>void; loading:boolean; generate:(days:number,hours:number)=>void
}) {
  const [days, setDays] = useState(7)
  const [hours, setHours] = useState(2)
  const [drag, setDrag] = useState(false)
  const [reading, setReading] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  async function read(file?: File) {
    setDrag(false)
    if (!file || reading || loading) return
    setError('')
    setReading(true)
    try {
      if (file.size > (file.type.startsWith('image/') ? 5 : 25)*1024**2) throw Error('Choose a smaller file. Documents can be up to 25 MB and images up to 5 MB.')
      const text = await uploadNotes(file)
      const combined = [notes.trim(),text].filter(Boolean).join('\n\n')
      if (combined.length > 1_000_000) throw Error('Combined notes exceed 1,000,000 characters. Remove an earlier upload or use a smaller document.')
      edit(combined)
      setName(file.name)
    } catch (e) { setError((e as Error).message) }
    finally { setReading(false) }
  }
  return <form className="paper editor" onSubmit={e=>{
    e.preventDefault()
    if (notes.trim().length < 3) {setError('Upload a file or enter at least three characters.');return}
    generate(days,hours)
  }}>
    <fieldset disabled={loading || reading}>
      <div className="row">
        <h2>Study material</h2>
        {!notes ? <button type="button" className="link" onClick={()=>{edit(sample);setError('')}}><FileText size={15}/>Try sample notes</button>
          : <button type="button" className="link" onClick={()=>{edit('');setName('');setError('')}}><X size={14}/>Clear notes</button>}
      </div>
      <input ref={input} hidden type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
        onChange={e=>{read(e.target.files?.[0]); e.target.value=''}}/>
      <button type="button" className={'drop '+(drag?'over':'')} onClick={()=>input.current?.click()}
        onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)}
        onDrop={e=>{e.preventDefault();read(e.dataTransfer.files[0])}}>
        <span className="upload-icon"><CloudUpload size={26} strokeWidth={1.7}/></span>
        <span>{reading ? 'Reading your file…' : <><b>Choose a file</b> or drag it here</>}</span>
        <small>PDF, DOC, DOCX up to 25 MB · Images up to 5 MB</small>
      </button>
      {name && <p className="filename">Imported {name}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="row note-label"><label htmlFor="syllabus-text">{notes ? 'Your notes' : 'Or paste your notes'}</label><small>{notes.length.toLocaleString()} / 1,000,000</small></div>
      <textarea id="syllabus-text" maxLength={1_000_000} placeholder="Paste your syllabus, lecture notes or chapter outline here…" value={notes}
        onChange={e=>{edit(e.target.value);setError('')}}/>
      <div className="steps"><Stepper days value={days} change={setDays}/><Stepper value={hours} change={setHours}/></div>
      <button id="generate-btn" className="primary btn">{loading ? 'Preparing…' : 'Create study plan'}<ArrowRight size={18}/></button>
    </fieldset>
  </form>
}
