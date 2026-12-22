import { GoalSkeleton } from './goal-breakdown-section';
import styles from './goals.module.css';

export default function GoalsLoading() {
  return <div className={styles.goals}><header className={styles['page-heading']}><div><h1>Goals</h1><p>Monthly targets. A clear view of where you stand.</p></div></header><GoalSkeleton /></div>;
}
