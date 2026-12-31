import { useEffect, useRef, useState } from 'react'
import { ArrowUp, MessageCircle, ListFilter, Lightbulb, Trash2, ChevronRight, Settings2 } from 'lucide-react'
import { api } from '../api'
import Books from './Books'

type Turn = {question:string; answer:string}
export default function Assistant({notes, setup}: {notes:string;setup:()=>void}) {
  const [connection,setConnection] = useState<'checking'|'offline'|'ready'|'missing'>('checking')
  const [history,setHistory] = useState<Turn[]>([])
  const [draft,setDraft] = useState('')
  const [error,setError] = useState('')
  const [pending,setPending] = useState('')
  const scroll = useRef<HTMLDivElement>(null)
  const revision = useRef(0)
  useEffect(()=>{
    let active = true
    let checking = false
    async function refresh() {
      if (checking) return
      checking = true
      try {
        const {available} = await api<{available:boolean}>('assistant')
        if (!active) return
        setConnection(available ? 'ready' : 'missing')
      } catch {
        if (active) setConnection('offline')
      } finally { checking = false }
    }
    refresh()
    window.addEventListener('focus',refresh)
    const timer = window.setInterval(()=>{ if (!document.hidden) refresh() },15000)
    return ()=>{active=false;window.clearInterval(timer);window.removeEventListener('focus',refresh)}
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
    if(connection==='missing') {setup();return}
    if(connection!=='ready') {setError('Waiting for the backend. Please try again.');return}
    const id = revision.current
    setError(''); setPending(question); setDraft('')
    try {
      const result = await api<{answer:string}>('chat',undefined,{
        notes, question, history:history.slice(-4)
      })
      if (revision.current===id) setHistory(prev=>[...prev,{question,answer:result.answer}])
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
        <h3>What are you curious about?</h3>
        <p>Ask a question or add notes for a summary and examples.</p>
        <button disabled={!notes.trim()} onClick={()=>ask('Summarize my notes in five key points.')}><ListFilter/>Summarize my notes<ChevronRight/></button>
        <button onClick={()=>notes.trim() ? ask('Explain the most important concept in plain language with an example.') : document.getElementById('question')?.focus()}>
          <Lightbulb/>Explain a concept<ChevronRight/></button>
      </div>}
      {history.map((t,i)=><div className="turn" key={i}>
        <p>{t.question}</p><small>Gemini</small><div>{t.answer}</div>
      </div>)}
      {pending && <div className="turn"><p>{pending}</p>{notes.length > 200000 ? 'Reading and combining sections…' : 'Thinking…'}</div>}
      {error && <p role="alert">{error}</p>}
    </div>
    <div className="composer">
      {connection === 'offline' ? <small role="alert">Backend offline. Start the FastAPI server on port 8000 to reconnect.</small>
        : connection === 'checking' ? <small>Checking connection…</small>
        : connection === 'missing' ? <button className="link" onClick={setup}><Settings2 size={15}/>Set up API key</button>
        : <small>Gemini receives your question, notes and recent chat.</small>}
      <form onSubmit={e=>{e.preventDefault();ask(draft)}}>
        <input id="question" aria-label="Question" maxLength={1500} placeholder="Ask a question…" value={draft} onChange={e=>setDraft(e.target.value)}/>
        <button aria-label="Send question" disabled={!!pending || !draft.trim()}><ArrowUp size={19}/></button>
      </form>
    </div>
  </aside>
}
