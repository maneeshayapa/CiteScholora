import { ArrowLeft, Library, Quote, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Logo } from '../components/brand/Logo'
import { Button } from '../components/ui/Button'
import { Input, Select } from '../components/ui/Field'
import { usePreferences } from '../hooks/usePreferences'
import { navigate } from '../hooks/useRouter'
import { citationStyles } from '../services/citationFormatter'
import type { CitationStyle } from '../types/domain'

const points = [
  {
    icon: Library,
    title: 'Keep every paper in one library',
    text: 'File PDFs into collections and pick up where you stopped reading.',
  },
  {
    icon: Sparkles,
    title: 'Question what you read',
    text: 'An assistant workspace that ties answers back to the page they came from.',
  },
  {
    icon: Quote,
    title: 'Cite without retyping',
    text: 'Format references in APA, MLA, Chicago, IEEE or BibTeX.',
  },
]

function Specimen() {
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-md">
      <div className="rounded-md bg-[#fff] p-7 text-[#1f2233] shadow-2xl">
        <p className="font-serif text-lg leading-snug font-semibold">Reading is where research begins</p>
        <p className="mt-4 font-serif text-[0.82rem] leading-7">
          A good question rarely arrives whole. It gathers in the margins,{' '}
          <span className="bg-[#f4d35e] box-decoration-clone px-0.5">
            beside a sentence you could not quite accept
          </span>
          , and sharpens when a second paper answers it differently.
          <sup className="ml-0.5 font-sans font-bold">1</sup>
        </p>
        <div className="mt-4 space-y-2.5">
          {[100, 94, 97, 62].map((w) => (
            <span key={w} className="block h-1.5 rounded bg-[#e4e6ef]" style={{ width: `${w}%` }} />
          ))}
        </div>
      </div>
      <div className="relative -mt-4 ml-auto w-4/5 rounded-md border-l-4 border-[#f4d35e] bg-[#2b3169] p-4 text-sm text-[#eef0ff] shadow-xl">
        <span className="font-bold">1.</span> Margin note: compare with the second study before citing.
      </div>
    </div>
  )
}

export function OnboardingPage() {
  const { preferences, update } = usePreferences()
  const [step, setStep] = useState<0 | 1>(0)
  const finish = () => {
    update({ onboarded: true })
    navigate('dashboard')
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="flex flex-col gap-10 bg-rail px-6 pt-[calc(2rem+env(safe-area-inset-top))] pb-8 text-rail-ink lg:px-14 lg:py-12">
        <Logo />
        <div className="my-auto hidden lg:block">
          <Specimen />
        </div>
        <p className="font-serif text-3xl leading-tight font-semibold lg:text-[2.75rem]">
          Think. Research. <span className="whitespace-nowrap">Discover.</span>
        </p>
      </section>

      <main className="flex items-center px-6 py-10 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          {step === 0 ? (
            <>
              <h1 className="text-3xl font-semibold">Welcome to CiteScholora</h1>
              <p className="mt-3 text-ink-soft">
                An AI-powered academic research companion for students and researchers.
              </p>
              <ul className="mt-8 space-y-5">
                {points.map(({ icon: Icon, title, text }) => (
                  <li key={title} className="flex gap-4">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
                      <Icon size={19} aria-hidden />
                    </span>
                    <span>
                      <span className="block font-semibold">{title}</span>
                      <span className="text-ink-soft">{text}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <Button variant="primary" className="mt-9 w-full" onClick={() => setStep(1)}>
                Set up my workspace
              </Button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                finish()
              }}
            >
              <Button
                variant="ghost"
                size="sm"
                icon={ArrowLeft}
                className="-ml-3 mb-3"
                onClick={() => setStep(0)}
              >
                Back
              </Button>
              <h1 className="text-3xl font-semibold">Make it yours</h1>
              <p className="mt-3 text-ink-soft">Both can be changed later in Settings.</p>
              <label className="mt-7 block font-semibold" htmlFor="name">
                Your name <span className="font-normal text-ink-faint">(optional)</span>
              </label>
              <Input
                id="name"
                className="mt-2"
                autoComplete="given-name"
                value={preferences.displayName}
                onChange={(e) => update({ displayName: e.target.value })}
              />
              <p className="mt-5 mb-2 font-semibold">Citation style</p>
              <Select
                label="Citation style"
                value={preferences.citationStyle}
                onChange={(e) => update({ citationStyle: e.target.value as CitationStyle })}
              >
                {citationStyles.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
              <Button type="submit" variant="primary" className="mt-9 w-full">
                {preferences.onboarded ? 'Return to my library' : 'Open my workspace'}
              </Button>
            </form>
          )}
        </div>
      </main>
    </div>
  )
}
