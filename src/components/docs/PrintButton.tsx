"use client";

/** Opens the browser's print dialog; "Save as PDF" there gives an A4 PDF. */
export function PrintButton({ title }: { title: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="hidden text-xs text-ink-soft sm:inline">Choose “Save as PDF” in the print window</span>
      <button
        type="button"
        className="btn btn-lime !min-h-11"
        onClick={() => {
          const prev = document.title;
          document.title = title; // becomes the suggested PDF file name
          window.print();
          document.title = prev;
        }}
      >
        Download PDF / Print
      </button>
    </div>
  );
}
