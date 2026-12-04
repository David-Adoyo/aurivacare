import type { Block } from "@/content/guides";
import { T } from "@/components/ui/T";
import type { TokenKey } from "@/config/business";

/** Renders text with {{TOKEN}} placeholders resolved through <T/>. */
function Text({ s }: { s: string }) {
  const parts = s.split(/(\{\{[A-Z_]+\}\})/g);
  return <>{parts.map((p, i) => { const m = p.match(/^\{\{([A-Z_]+)\}\}$/); return m ? <T key={i} k={m[1] as TokenKey} fallback="[to be confirmed]" /> : p; })}</>;
}

export function Blocks({ body }: { body: Block[] }) {
  return (
    <>
      {body.map((b, i) => (
        <div key={i}>
          {b.h && <h2>{b.h}</h2>}
          {b.p?.map((p, j) => <p key={j}><Text s={p} /></p>)}
          {b.list && <ul>{b.list.map((l) => <li key={l}><Text s={l} /></li>)}</ul>}
        </div>
      ))}
    </>
  );
}
