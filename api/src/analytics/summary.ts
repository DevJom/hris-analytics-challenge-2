import type { Daily } from './query.js';

function groupBy<T, K>(rows: T[], key: (row: T) => K) {
  const groups = new Map<K, T[]>();
  for (const row of rows) {
    const id = key(row);
    const group = groups.get(id);
    if (group) group.push(row);
    else groups.set(id, [row]);
  }
  return groups;
}

interface Member {
  id: number;
  firstName: string;
  lastName: string;
  team: { id: number; name: string; department: { id: number; name: string } };
}

function metrics(rows: Daily[]) {
  const members = new Set(rows.map(row => row.id)).size;
  function total(key: Exclude<keyof Daily, 'day' | 'id'>) {
    return rows.reduce((sum, row) => sum + row[key], 0);
  }
  const workedDays = total('worked');
  const replies = total('replies');
  const idleHours = total('idle') / 3600;
  const activeHours = (total('clock') - total('idle')) / 3600;
  return {
    members, workedDays, messagesSent: total('sent'),
    avgReplySeconds: replies ? total('seconds') / replies : null,
    activeHours, idleHours,
    activeHoursPerWorkedDay: workedDays ? activeHours / workedDays : null,
    restrictedMessages: total('restricted') / members,
    restrictedAppMinutes: total('app') / 60 / members,
  };
}

export function summarize(people: Member[], rows: Daily[], bucket: 'day' | 'month') {
  const byPerson = groupBy(rows, row => row.id);
  function series(days: Daily[]) {
    const groups = groupBy(days, row => row.day.slice(0, bucket === 'day' ? 10 : 7));
    return { summary: metrics(days), trend: Array.from(groups, ([date, group]) => ({ date, ...metrics(group) })) };
  }
  const teams = groupBy(people.filter(p => byPerson.has(p.id)), p => p.team.id);
  return Array.from(teams, ([id, members]) => ({
    id, name: members[0].team.name, department: members[0].team.department,
    ...series(members.flatMap(p => byPerson.get(p.id)!).sort((a,b) => a.day.localeCompare(b.day))),
    people: members.map(p => ({
      id: p.id, name: p.firstName + ' ' + p.lastName, ...series(byPerson.get(p.id)!),
    })),
  }));
}
