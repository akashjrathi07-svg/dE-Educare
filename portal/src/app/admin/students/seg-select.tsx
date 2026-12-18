'use client';
import { useRouter } from 'next/navigation';

/** The plan segment dropdown: changing it reloads the list (and the Excel link) for that segment. */
export function SegSelect({ value, options, base }: { value: string; options: [string, string][]; base: string }) {
  const router = useRouter();
  return (
    <select className="input" aria-label="Show students" value={value} style={{ width: 'auto', minWidth: 190 }}
      onChange={e => { const p = new URLSearchParams(base); if (e.target.value) p.set('seg', e.target.value); else p.delete('seg'); router.push('/admin/students?' + p); }}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}
