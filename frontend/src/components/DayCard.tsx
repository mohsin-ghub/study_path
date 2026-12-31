import { useState } from 'react'
import type { Day, Topic, Update } from '../types'
import QuizView from './QuizView'
import SummaryView from './SummaryView'

export default function DayCard({day, topics, today, update}: {
  day: Day; topics: Topic[]; today: number; update: Update
}) {
  const [quiz, setQuiz] = useState<number>()
  const current = day.day === today
  return <details open={current} className="glass rounded-2xl p-5">
    <summary className="cursor-pointer font-semibold">
      Day {day.day} {current && ' · Today'} {day.is_revision && ' · Revision'}
      <span className="float-right text-sm text-slate-400">{day.blocks.length} topics</span>
    </summary>
    {day.blocks.map(b => {
      const t = topics[b.id - 1]
      const done = ['Mastered','Completed'].includes(t.status)
      return <article key={t.id} className="mt-4 pt-4 border-t border-slate-700 break-words">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-semibold">{t.title}</h3>
          <strong className="text-teal-300 whitespace-nowrap">{b.minutes} min</strong>
        </div>
        <p className="text-sm text-brand-300 mt-1">{t.status} {t.score !== null && ' · ' + t.score + '%'} {t.attempts > 0 && ' · Attempts ' + t.attempts}</p>
        {quiz !== t.id && <SummaryView points={t.summary}/>}
        {current && <>
          <div className="flex gap-2 flex-wrap mt-4">
            {!!t.quiz.length && <button className="btn primary" onClick={() => setQuiz(quiz === t.id ? undefined : t.id)}>
              {quiz === t.id ? 'Close quiz' : t.attempts ? 'Retake quiz' : 'Take quiz'}
            </button>}
            <button className="btn" onClick={() => update(done ? 'reopen' : 'complete',t.id)}>{done ? 'Reopen' : 'Mark complete'}</button>
            {!done && t.status !== 'Missed' && <button className="btn" onClick={() => update('miss',t.id)}>Missed</button>}
          </div>
          {quiz === t.id && <QuizView topic={t} update={update}/>}
        </>}
      </article>
    })}
  </details>
}
