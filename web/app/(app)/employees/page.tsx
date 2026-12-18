import { api } from '@/lib/api';
import { fullName } from '@/lib/format';

interface Employee {
  id: number;
  employeeNo: string;
  firstName: string;
  lastName: string;
  workEmail: string;
  status: string;
  team: { name: string };
  position: { title: string };
}

export default async function EmployeesPage({ searchParams }: { searchParams: Promise<{ search?: string }> }) {
  const { search = '' } = await searchParams;
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  const { data, total } = await api<{ data: Employee[]; total: number }>(`/employees${query}`);

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Employees</h1>
          <p className="text-sm text-slate-600">{total === 1 ? '1 person' : `${total} people`}</p>
        </div>
        <form className="flex gap-2" role="search">
          <input
            name="search"
            defaultValue={search}
            placeholder="Search by name, number or email"
            aria-label="Search employees"
            className="w-72 rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <button type="submit" className="rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800">
            Search
          </button>
        </form>
      </div>

      {data.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">No employees match “{search}”.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-100 text-slate-600">
              <tr>
                <th className="px-4 py-2 font-medium">No.</th>
                <th className="px-4 py-2 font-medium">Name</th>
                <th className="px-4 py-2 font-medium">Team</th>
                <th className="px-4 py-2 font-medium">Position</th>
                <th className="px-4 py-2 font-medium">Email</th>
                <th className="px-4 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((e) => (
                <tr key={e.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2 font-mono text-xs whitespace-nowrap">{e.employeeNo}</td>
                  <td className="px-4 py-2">{fullName(e)}</td>
                  <td className="px-4 py-2">{e.team.name}</td>
                  <td className="px-4 py-2">{e.position.title}</td>
                  <td className="px-4 py-2 text-slate-600">{e.workEmail}</td>
                  <td className="px-4 py-2">
                    <span className={e.status === 'active' ? 'text-teal-700' : 'text-slate-500'}>{e.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
