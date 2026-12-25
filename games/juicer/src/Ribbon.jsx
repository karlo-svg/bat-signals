// One line at the top of a phone. Tapping it goes to the thing; the cross puts it away. The next one, if any, takes its place.
import { notices } from './notices.js';

export default function Ribbon({ s, go, who, show, hide }) {
  const n = hide ? null : notices(s, who)[0], see = () => go('seen', { who, id: n.id });
  return (
    <div className="ribbon" role="status">
      {n ? (
        <div key={n.id} className={n.needs ? 'needs' : ''}>
          <button type="button" onClick={() => { see(); show(n); }}><span>{n.text}</span><b>{n.go}</b></button>
          <button type="button" className="shut" aria-label="Dismiss" onClick={see}><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" /></svg></button>
        </div>
      ) : null}
    </div>
  );
}
