import type { Plan, Update } from '../types'
import DayCard from './DayCard'

export default function Dashboard({plan, update, busy}: {plan: Plan; update: Update; busy: boolean}) {
  const {topics, today, total_days, feedback} = plan
  const day = plan.plan[today-1]
  const done = topics.filter(t => ['Completed','Mastered'].includes(t.status))
  const first = day?.blocks[0]
  const focus = first && topics[first.id - 1]
  const result = feedback && topics[feedback.id-1]
  const percent = Math.round(done.length * 100 / topics.length)
  const scores = topics.filter(t => t.score !== null)
  const average = scores.length ? Math.round(scores.reduce((sum,t) => sum + t.score!, 0) / scores.length) + '%' : '—'
  return <fieldset disabled={busy} className="space-y-4 min-w-0">
    <div className="glass rounded-2xl p-5">
      <div className="grid grid-cols-3 gap-3 text-slate-400 text-sm">
        {[[day ? 'Day' : 'Ended', Math.min(today,total_days) + ' / ' + total_days], ['Complete',percent + '%'], ['Quiz average',average]].map(([label,value]) =>
          <div key={label}>{label}<div className="text-xl text-white font-semibold">{value}</div></div>)}
      </div>
      <div className="h-2 my-4 bg-slate-700 rounded-full"><div className="bg-teal-400 rounded-full h-full" style={{width: percent+'%'}}/></div>
      <div aria-live="polite" className="break-words">
        {!day ? 'Study period finished. Review your results below.' :
          <><strong className="text-teal-300">{percent === 100 ? 'All topics complete. Optional review' : 'Recommended next'}</strong>
          <p className="mt-1">Spend {first.minutes} minutes on {focus.title}. {{
            Missed: 'Catch up on missed work.', Practice: 'Your latest score is below 60%. Try another quiz after practice.',
            Review: 'Aim for 80% to reach mastery.', New: 'Read your notes, then test your recall.',
            Mastered: 'Keep it fresh with a quick quiz.', Completed: 'Test what you remember.'
          }[focus.status]}</p></>}
      </div>
      <p className="text-xs text-slate-400 mt-3">{plan.minutes} min/day · Updates redistribute the full budget from today onward.</p>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer">Topic results · {done.length} of {topics.length} complete</summary>
        {topics.map(t => <div className="flex justify-between gap-2 items-center py-2" key={t.id}>
          <span className="break-words min-w-0">{t.title} · {t.status} {t.score !== null && t.score+'%'}</span>
          {day && done.includes(t) && <button className="btn" onClick={() => update('reopen',t.id)}>Reopen</button>}
        </div>)}
      </details>
    </div>
    {feedback && result && <div role="status" className="rounded-xl bg-indigo-950 border border-indigo-700 p-5 break-words">
      <strong>{result.title} · {result.score}% · {result.status}</strong>
      {feedback.answers.map((answer,i) => <p key={i} className="text-sm mt-2">
        {feedback.correct[i] ? '✓' : '✗'} {result.quiz[i].question} → {answer}</p>)}
    </div>}
    {day && <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-slate-300">Unfinished work carries forward.</span>
      <button className="btn" onClick={() => {
        if (confirm(today === total_days ? 'End the study period? Results will become read-only.' : 'Close today and reschedule unfinished topics?')) update('advance')
      }}>{today === total_days ? 'Finish plan' : 'End day'}</button>
    </div>}
    {plan.plan.map(d => <DayCard key={d.day+'-'+plan.version} day={d} topics={topics} today={today} update={update}/>)}
  </fieldset>
}
