'use client';

/** Opens the browser's print dialog; choose "Save as PDF" to download. */
export function PrintButton({ label = 'Download PDF' }: { label?: string }) {
  return <button type="button" className="btn" onClick={() => window.print()}>{label}</button>;
}
