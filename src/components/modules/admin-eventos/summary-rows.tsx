/** Label and value rows at the top of a confirmation dialog. */
export function SummaryRows({ rows }: { rows: Array<{ label: string; value: string }> }) {
  return (
    <dl className='m-0 grid gap-2 rounded-xl bg-secondary p-3 text-sm'>
      {rows.map(row => (
        <div key={row.label} className='flex items-start justify-between gap-3'>
          <dt>{row.label}</dt>
          <dd className='m-0 text-right font-semibold'>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
