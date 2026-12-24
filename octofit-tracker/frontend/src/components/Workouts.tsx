import { CapabilityCard } from './CapabilityCard.js';

type Workout = { title: string; reason?: string; focus?: string; minutes?: number };
type WorkoutResponse = { suggestions: Workout[] };
const userEmail = 'mona@example.com';

export default function Workouts() {
  return (
    <CapabilityCard<WorkoutResponse>
      title="Workout suggestions"
      description="Recommend workouts from activity patterns."
      endpoint={`/api/workouts/suggestions/${encodeURIComponent(userEmail)}`}
      emptyMessage="No workout suggestions available."
      isEmpty={({ suggestions }) => suggestions.length === 0}
      renderData={({ suggestions }) => (
        <ul className="list-group">
          {suggestions.map((workout) => (
            <li className="list-group-item" key={workout.title}>
              <strong>{workout.title}</strong>
              {workout.focus && <span> — {workout.focus}</span>}
              {workout.minutes !== undefined && <span>, {workout.minutes} minutes</span>}
              {workout.reason && <p className="mb-0">{workout.reason}</p>}
            </li>
          ))}
        </ul>
      )}
    />
  );
}
