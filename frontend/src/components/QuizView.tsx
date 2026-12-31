import { useState } from 'react'
import type { Topic, Update } from '../types'

export default function QuizView({topic, update}: {topic: Topic; update: Update}) {
  const [answers, setAnswers] = useState<string[]>(() => topic.quiz.map(() => ''))
  if (!topic.quiz.length) return <p>Add descriptive notes to generate quiz questions.</p>
  function choose(index: number, value: string) {
    setAnswers(previous => previous.map((v,i) => index === i ? value : v))
  }
  return <form className="mt-4 space-y-4" onSubmit={e => {
    e.preventDefault()
    update('quiz', topic.id, answers)
  }}>
    <p className="text-sm text-brand-300">Complete each line from your notes.</p>
    {topic.quiz.map((q,i) => <fieldset key={i}>
      <legend className="mb-2">{i+1}. {q.question}</legend>
      {q.options.length ? <div className="flex flex-wrap gap-2">
        {q.options.map(option => <button type="button" key={option} aria-pressed={answers[i] === option}
          className="btn" onClick={() => choose(i,option)}>{option}</button>)}
      </div> : <input aria-label="Missing word" className="glass p-2 rounded-lg" required autoComplete="off"
        value={answers[i]} onChange={e => choose(i,e.target.value)}/>}
    </fieldset>)}
    <button className="btn primary" disabled={answers.some(a => !a.trim())}>Grade &amp; adjust schedule</button>
  </form>
}
