import type { ReactNode } from 'react';
import { Building2 } from 'lucide-react';
import { goalMetrics, goalStatus, goalValueParts, scheduledAttendance, summarizeGoals, type GoalResult, type GoalTeam } from '@/lib/goals';
import { cn } from '@/lib/utils';
import { GoalProgress } from './goal-breakdown-section';
import styles from './goals.module.css';

function statContext(metric: typeof goalMetrics[number], team: boolean, goal?: GoalResult) {
  if (!goal) return metric.unit;
  if (goalStatus(goal) === 'no_data') return 'No measured value';
  if (metric.code === 'attendance_rate' && goal.attendance?.additionalWorkedDays) {
    const rate = scheduledAttendance(goal.attendance);
    if (rate) return `${rate} scheduled`;
  }
  if (team && metric.perMember) return 'Average per member';
  if (metric.code === 'active_hours' && (goal.missingClockOutCount ?? 0) > 0) return 'Includes estimated hours';
  return metric.higherIsBetter ? 'Higher is better' : 'Lower is better';
}

export function GoalSummarySection({ title, description, initials, identity, goals, team = false, teams, controls, notice, lead }: {
  title: string;
  description: string;
  initials?: string;
  identity: string;
  goals: GoalResult[];
  team?: boolean;
  teams?: GoalTeam[];
  controls: ReactNode;
  notice?: ReactNode;
  lead?: ReactNode;
}) {
  const allGoals = teams ? teams.flatMap(team => team.goals) : goals;
  const counts = summarizeGoals(allGoals);
  return <section className={cn(styles.panel, styles['overview-panel'])} aria-labelledby="goal-summary-heading">
    <div className={styles['overview-identity']}>
      <div className={styles['overview-avatar']} aria-hidden="true">{initials || <Building2 />}</div>
      <strong>{identity}</strong>
      <span>{counts.total ? `${counts.on_track} of ${counts.total} on track` : 'No results available'}</span>
    </div>
    <div className={styles['overview-content']}>
      <div className={styles['overview-head']}><div><h2 id="goal-summary-heading">{title}</h2><p>{description}</p>{lead}</div>{controls}</div>
      {notice ?? <>
      <div className={styles['overview-stats']}>
        {goalMetrics.map(metric => {
          const goal = goals.find(item => item.metric === metric.code);
          const [value, unit] = goal ? goalValueParts(goal) : ['—', ''];
          const measuredTeams = teams?.filter(team => team.goals.some(item => item.metric === metric.code));
          const meetingTeams = measuredTeams?.filter(team => team.goals.some(item => item.metric === metric.code && goalStatus(item) === 'on_track'));
          return <div className={cn(styles['overview-stat'], goal && goalStatus(goal) === 'behind' && styles['stat-behind'])} key={metric.code}>
            <span className={styles['stat-name']}>{goal?.attendance?.additionalWorkedDays ? 'Attendance (all days)' : metric.shortName}</span>
            <strong>{teams ? measuredTeams?.length ? `${meetingTeams?.length} / ${measuredTeams.length}` : '—'
              : <>{value}{unit && <small> {unit}</small>}</>}</strong>
            <span className={styles['stat-context']}>{teams ? 'teams on track' : statContext(metric, team, goal)}</span>
          </div>;
        })}
      </div>
      <GoalProgress goals={allGoals} />
      </>}
    </div>
  </section>;
}
