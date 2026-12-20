'use client';

import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { defaultGoalListFilters, hasGoalListFilters, type GoalListFilters, type GoalListSort, type GoalListStatus } from '@/lib/goals';
import styles from './goals.module.css';

export function GoalListFilterBar({ id, label, value, onChange, controls, members = false }: {
  id: string;
  label: string;
  value: GoalListFilters;
  onChange: (value: GoalListFilters) => void;
  controls: string;
  members?: boolean;
}) {
  return <div className={styles['list-filters']}>
    <div className={styles['list-search']}>
    <label className="sr-only" htmlFor={id}>{label}</label>
    <Search aria-hidden="true" />
    <Input id={id} type="search" placeholder={label} value={value.query} aria-controls={controls}
      onChange={event => onChange({ ...value, query: event.currentTarget.value })} />
    </div>
    <label className={styles['list-filter-field']} htmlFor={`${id}-status`}><span>Status</span>
      <select id={`${id}-status`} value={value.status} aria-controls={controls} onChange={event => onChange({ ...value, status: event.currentTarget.value as GoalListStatus })}>
        <option value="all">All statuses</option><option value="behind">Has behind goals</option><option value="on_track">All goals on track</option><option value="no_data">Has missing data</option>
      </select>
    </label>
    <label className={styles['list-filter-field']} htmlFor={`${id}-sort`}><span>Sort by</span>
      <select id={`${id}-sort`} value={value.sort} aria-controls={controls} onChange={event => onChange({ ...value, sort: event.currentTarget.value as GoalListSort })}>
        <option value="default">{members ? 'Leader first, then A–Z' : 'Default team order'}</option><option value="behind">Most behind goals</option><option value="on_track">Most on-track goals</option><option value="name">Name A–Z</option>
      </select>
    </label>
    <Button id={`${id}-clear`} type="button" variant="outline" className={styles['clear-filters']} disabled={!hasGoalListFilters(value)} onClick={() => { onChange({ ...defaultGoalListFilters }); document.getElementById(id)?.focus(); }}>Clear filters</Button>
  </div>;
}
