"use client";

/** Lets staff adjust this copy of a document before printing. Nothing is saved. */
export function Editable({ children, className = "", label }: { children: React.ReactNode; className?: string; label: string }) {
  return (
    <div
      contentEditable
      suppressContentEditableWarning
      spellCheck
      aria-label={label}
      className={`rounded-[4px] outline-none transition-shadow hover:shadow-[0_0_0_1px_var(--color-line)] focus:shadow-[0_0_0_2px_var(--color-lime)] print:shadow-none ${className}`}
    >
      {children}
    </div>
  );
}
