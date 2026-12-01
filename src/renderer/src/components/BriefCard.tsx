import type { ResearchBriefResult } from '../../../shared/ipc'

const CONFIDENCE = {
  low: 'bg-muted',
  medium: 'bg-muted',
  high: 'bg-success text-primary-foreground'
}

export function BriefCard({ brief }: { brief: ResearchBriefResult }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-semibold">{brief.topic}</h3>
        <span className={`rounded-full px-3 py-1 text-xs ${CONFIDENCE[brief.confidence]}`}>
          {brief.confidence} confidence
        </span>
      </div>
      <p className="leading-relaxed">{brief.summary}</p>
      <div>
        <p className="mb-2 text-sm font-medium text-muted-foreground">Key points</p>
        <ul className="list-disc space-y-1 pl-5">
          {brief.keyPoints.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </div>
      <div>
        <p className="mb-2 text-sm font-medium text-muted-foreground">Open questions</p>
        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
          {brief.openQuestions.map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}
