import { MessageCircleQuestion } from 'lucide-react'

export const paperQuestions = [
  'What research question does this paper address?',
  'Summarise the method and sample.',
  'What limitations do the authors report?',
  'What are the main findings?',
]
export const libraryQuestions = [
  'Where do these papers disagree?',
  'Which methods are used across these papers?',
  'What questions are left open?',
  'Draft an outline for a literature review.',
]

export function SuggestedQuestions({
  questions,
  onPick,
}: {
  questions: string[]
  onPick: (q: string) => void
}) {
  return (
    <ul className="grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(14rem,1fr))]">
      {questions.map((q) => (
        <li key={q}>
          <button
            type="button"
            onClick={() => onPick(q)}
            className="flex h-full w-full items-start gap-2.5 rounded-control border border-line bg-surface p-3 text-left text-[0.95rem] hover:border-accent"
          >
            <MessageCircleQuestion size={17} className="mt-0.5 shrink-0 text-accent" aria-hidden />
            {q}
          </button>
        </li>
      ))}
    </ul>
  )
}
