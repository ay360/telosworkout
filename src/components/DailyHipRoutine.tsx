import ExerciseGallery from './ExerciseGallery'
import { DAILY_ROUTINE_NAME, createRoutineEntry, getDoneStretches, toggleStretch } from '../dailyRoutine'
import { dailyHipRoutine } from '../workoutData'
import type { ExerciseEntry } from '../types'

export default function DailyHipRoutine({
  day,
  entry,
  daysDoneThisWeek,
  expanded,
  onToggleExpanded,
  onChange,
}: {
  day: string
  entry: ExerciseEntry | undefined
  daysDoneThisWeek: number
  expanded: boolean
  onToggleExpanded: () => void
  onChange: (entry: ExerciseEntry) => void
}) {
  const doneStretches = getDoneStretches(entry)
  const doneCount = dailyHipRoutine.filter((item) => doneStretches.includes(item.name)).length
  const allDone = doneCount === dailyHipRoutine.length
  const toggleLabel = `${expanded ? 'Collapse' : 'Expand'} ${DAILY_ROUTINE_NAME}`

  return (
    <div className="card subtle support-section daily-routine">
      <div className="section-head">
        <div>
          <h3>{DAILY_ROUTINE_NAME}</h3>
          <p className="muted">About 8 minutes, every day, workout or not. Keep it gentle and skip anything that brings on hip pain.</p>
        </div>
        <button type="button" className="icon-toggle" onClick={onToggleExpanded} aria-expanded={expanded} aria-label={toggleLabel} title={toggleLabel}>
          {expanded ? '−' : '+'}
        </button>
      </div>
      <div className="daily-routine-status">
        <span className="muted">{day}: {doneCount}/{dailyHipRoutine.length} done · {daysDoneThisWeek}/7 days this week</span>
        <button
          type="button"
          className={`completion-toggle${allDone ? ' complete' : ''}`}
          aria-pressed={allDone}
          onClick={() => onChange(createRoutineEntry(allDone ? [] : dailyHipRoutine.map((item) => item.name)))}
        >
          {allDone ? '✓ All done' : 'Mark all done'}
        </button>
      </div>
      {expanded && (
        <div className="support-grid">
          {dailyHipRoutine.map((item) => (
            <div key={item.name} className="card subtle routine-card compact-routine-card">
              <ExerciseGallery exerciseName={item.name} compact hideMeta />
              <label className="stretch-check">
                <input
                  type="checkbox"
                  checked={doneStretches.includes(item.name)}
                  onChange={() => onChange(toggleStretch(entry, item.name))}
                />
                <span className="exercise-title">{item.name}</span>
              </label>
              <div className="muted">Sets/Reps: {item.sets} × {item.reps}</div>
              {item.tip && <div className="muted">{item.tip}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
