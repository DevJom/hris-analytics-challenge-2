import { PageTitle } from '../page-title';
import { GoalSkeleton } from './goal-breakdown-section';
import styles from './goals.module.css';

export default function GoalsLoading() {
  return (
    <div className={styles.goals}>
      <header className={styles['page-heading']}>
        <div>
          <PageTitle>Goals</PageTitle>
          <p>Monthly targets. A clear view of where you stand.</p>
        </div>
      </header>
      <GoalSkeleton />
    </div>
  );
}
