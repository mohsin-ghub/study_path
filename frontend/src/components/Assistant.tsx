import { useEffect, useRef, useState } from 'react'
import { ArrowUp, MessageCircle, ListFilter, Lightbulb, Trash2, ChevronRight, Settings2 } from 'lucide-react'
import { api } from '../api'
import Books from './Books'

type Turn = {question:string; answer:string; cloud:boolean}
export default function Assistant({notes, setup}: {notes:string;setup:()=>void}) {
  const [available,setAvailable] = useState(false)
  const [cloud,setCloud] = useState(false)
  const [history,setHistory] = useState<Turn[]>([])
  const [draft,setDraft] = useState('')
  const [error,setError] = useState('')
  const [pending,setPending] = useState('')
  const scroll = useRef<HTMLDivElement>(null)
  const revision = useRef(0)
  useEffect(()=>{
    api<{available:boolean}>('assistant').then(r=>setAvailable(r.available)).catch(()=>setAvailable(false))
  },[])
  useEffect(()=>{
    revision.current++
    setHistory([]); setError(''); setPending('')
  },[notes])
  useEffect(()=>{
    if(scroll.current) scroll.current.scrollTop=scroll.current.scrollHeight
  },[history,pending,error])

  async function ask(question:string) {
    if (pending || !question.trim()) return
    if (!notes.trim() && !cloud) { setError('Add notes or try the sample to get started.');return }
    const id = revision.current
    setError(''); setPending(question); setDraft('')
    try {
      const result = await api<{answer:string}>('chat',undefined,{
        notes, question, cloud, history:history.filter(t=>t.cloud===cloud).slice(-4).map(({question,answer})=>({question,answer}))
      })
      if (revision.current===id) setHistory(prev=>[...prev,{question,answer:result.answer,cloud}])
    } catch(e) { if(revision.current===id){ setError((e as Error).message); setDraft(question) } }
    finally { if(revision.current===id) setPending('') }
  }
  return <aside className="paper tutor" id="assistant">
    <div className="row tutor-title">
      <h2><MessageCircle size={21}/>Study assistant</h2>
      {history.length>0 && <button aria-label="Clear chat" disabled={!!pending} onClick={()=>{setHistory([]);setError('')}}><Trash2 size={17}/></button>}
    </div>
    <div ref={scroll} className="thread" aria-live="polite">
      {!history.length && !pending && <div className="welcome">
        <Books/>
        <h3>{cloud ? 'What are you curious about?' : 'Explore your notes'}</h3>
        <p>{cloud ? 'Ask for examples, explanations or a quick revision quiz.' : 'Pull out key ideas or find a passage in your study material.'}</p>
        <button onClick={()=>ask('Summarize my notes in five key points.')}><ListFilter/>Summarize my notes<ChevronRight/></button>
        <button onClick={()=>cloud ? ask('Explain the most important concept in plain language with an example.') : document.getElementById('question')?.focus()}>
          <Lightbulb/>{cloud ? 'Explain a concept' : 'Look up a concept'}<ChevronRight/></button>
      </div>}
      {history.map((t,i)=><div className="turn" key={i}>
        <p>{t.question}</p><small>{t.cloud ? 'Gemini' : 'Local notes'}</small><div>{t.answer}</div>
      </div>)}
      {pending && <div className="turn"><p>{pending}</p>Reading…</div>}
      {error && <p role="alert">{error}</p>}
    </div>
    <div className="composer">
      <button className="link" disabled={!!pending} onClick={()=> available ? setCloud(!cloud) : setup()}>
        <Settings2 size={15}/>{available ? (cloud ? 'Gemini · Switch to local' : 'Local · Use Gemini') : 'Local mode · Set up Gemini'}
      </button>
      {cloud && <small>Sending shares your notes, question and recent Gemini chat with Google.</small>}
      <form onSubmit={e=>{e.preventDefault();ask(draft)}}>
        <input id="question" aria-label="Question" maxLength={1500} placeholder={cloud ? 'Ask a question…' : 'Ask about your notes…'} value={draft} onChange={e=>setDraft(e.target.value)}/>
        <button aria-label="Send question" disabled={!!pending || !draft.trim()}><ArrowUp size={19}/></button>
      </form>
    </div>
  </aside>
}
