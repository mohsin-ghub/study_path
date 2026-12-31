export interface Topic {
  id: number
  title: string
  status: 'New' | 'Practice' | 'Review' | 'Mastered' | 'Missed' | 'Completed'
  score: number | null
  attempts: number
  summary: string[]
  subtopics: string[]
  quiz: { question: string; options: string[] }[]
}
export interface Day {
  day: number
  is_revision: boolean
  blocks: { id: number; minutes: number }[]
}
export interface Plan {
  notes?: string
  key?: string
  started: string
  version: number
  total_days: number
  today: number
  minutes: number
  topics: Topic[]
  plan: Day[]
  feedback?: { id: number; answers: string[]; correct: boolean[] }
}
export type Action = 'quiz' | 'miss' | 'advance' | 'complete' | 'reopen'
export type Update = (action: Action, topic_id?: number, answers?: string[]) => void
