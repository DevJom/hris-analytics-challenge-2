'use client';

import { useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { defaultGoalListFilters, filterGoalMembers, summarizeGoals, type GoalMember } from '@/lib/goals';
import { cn } from '@/lib/utils';
import { GoalBreakdownSection, GoalProgress } from './goal-breakdown-section';
import { GoalListFilterBar } from './goal-list-filters';
import styles from './goals.module.css';

function GoalMemberRow({ member, index }: { member: GoalMember; index: number }) {
  const detail = useRef<HTMLDetailsElement>(null);
  const running = useRef<{ animation: Animation; fade: Animation; opening: boolean } | null>(null);
  const counts = summarizeGoals(member.goals);
  const initials = member.name.split(' ').filter(Boolean).map(part => part[0]).filter(Boolean);

  function toggle(event: MouseEvent<HTMLElement>) {
    event.preventDefault();
    const node = detail.current;
    if (!node) return;
    const content = node.querySelector<HTMLElement>('[data-goal-member-content]')!;
    const previous = running.current;
    const opening = previous ? !previous.opening : !node.open;
    const height = node.getBoundingClientRect().height;
    const opacity = Number(getComputedStyle(content).opacity);
    previous?.animation.cancel();
    previous?.fade.cancel();
    const clean = () => { node.style.removeProperty('height'); delete node.dataset.memberState; running.current = null; };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { node.open = opening; clean(); return; }
    node.style.removeProperty('height');
    node.open = false;
    const closed = node.getBoundingClientRect().height;
    node.open = true;
    const expanded = node.getBoundingClientRect().height;
    node.style.height = `${height}px`;
    node.dataset.memberState = opening ? 'opening' : 'closing';
    const timing = { duration: 520, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' as FillMode };
    const fade = content.animate([{ opacity: previous ? opacity : opening ? 0 : 1 }, { opacity: opening ? 1 : 0 }], timing);
    const animation = node.animate([{ height: `${height}px` }, { height: `${opening ? expanded : closed}px` }], timing);
    running.current = { animation, fade, opening };
    animation.finished.then(() => { node.open = opening; clean(); animation.cancel(); fade.cancel(); }).catch(() => {});
  }

  return <details ref={detail} className={styles['member-item']}>
    <summary onClick={toggle}>
      <span className={cn(styles.avatar, styles[`tone-${index % 4}`])} aria-hidden="true">{initials[0]}{initials.length > 1 ? initials[initials.length - 1] : ''}</span>
      <span className={styles['member-identity']}><strong>{member.name}{member.isTeamLead && <span className={styles['leader-label']}>Team lead</span>}</strong><span>{member.position || member.employeeNo}</span></span>
      <span className={styles['member-score']}>{counts.total ? <><strong>{counts.on_track} of {counts.total}</strong> on track</> : 'No goals'}</span>
      <span className={styles['member-progress']}><GoalProgress goals={member.goals} compact /></span>
      <ChevronDown aria-hidden="true" className={styles['member-chevron']} />
    </summary>
    <div data-goal-member-content><GoalBreakdownSection goals={member.goals} title={`${member.name} — personal goals`} compact /></div>
  </details>;
}

export function GoalMemberList({ members, teamName }: { members: GoalMember[]; teamName: string }) {
  const [filters, setFilters] = useState(defaultGoalListFilters);
  const visibleMembers = filterGoalMembers(members, filters.query, filters.status, filters.sort);
  return <section className={cn(styles.panel, styles['members-panel'])} aria-labelledby="goal-members-heading">
    <div className={styles['section-heading']}><div><h2 id="goal-members-heading">Member performance</h2><p>Individual results within {teamName}. Expand a member to see their goals.</p></div><span className={styles['section-count']} role="status">{filters.query.trim() || filters.status !== 'all' ? `${visibleMembers.length} of ${members.length}` : members.length} members</span></div>
    {members.length > 0 && <div className={styles['member-search']}><GoalListFilterBar id="goal-member-search" label="Search members by name" value={filters} onChange={setFilters} controls="goal-member-results" members /></div>}
    <div id="goal-member-results" className={styles['member-list']}>{visibleMembers.length ? visibleMembers.map((member, index) => <GoalMemberRow member={member} index={index} key={member.employeeNo} />) : <p className={styles['members-empty']}>{members.length ? 'No members match your filters.' : 'No member goals for this month.'}</p>}</div>
  </section>;
}
