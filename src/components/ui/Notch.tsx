/**
 * Cuts a rounded square "notch" out of the bottom-right corner of its
 * (position: relative) parent, in the page colour. Children render inside
 * the notch — typically a round button or a lime dot.
 */
export function Notch({
  size = 112,
  radius = 28,
  bg = "var(--page)",
  children,
  className = "",
}: {
  size?: number;
  radius?: number;
  bg?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const vars = { "--r": `${radius}px`, "--notch-bg": bg } as React.CSSProperties;
  return (
    <>
      <span aria-hidden className="notch-corner" style={{ ...vars, right: size, bottom: 0 }} />
      <span aria-hidden className="notch-corner" style={{ ...vars, right: 0, bottom: size }} />
      <div
        className={`absolute right-0 bottom-0 grid place-items-center ${className}`}
        style={{ width: size, height: size, background: bg, borderTopLeftRadius: radius }}
      >
        {children}
      </div>
    </>
  );
}
