// The ribbon at the top of each phone: the one thing in the juice workflow that person should know right now, and where it leads.
// Read straight from what is going on, so it can't go out of date: when the order moves on, the ribbon changes or goes by itself.
// `needs` means it is waiting on them. `at` is the part of the page to bring into view.
import { canPlay, list, stale, unsigned } from './orders.js';
import { DRINKER, MAKER } from './people.js';

export function notices(s, who) {
  const o = s.order, all = [], today = (type) => s.mail[who].find((m) => m.type === type && m.day === s.day && !m.read);
  const step = o && `order-${o.no}-${o.status}`, add = (id, text, go, tab, more) => all.push({ id, text, go, tab, ...more });
  if (who === 'drinker') {
    const here = unsigned(s), last = here.at(-1), veto = today('vetoed'), fresh = s.wishes.filter((w) => w.state === 'in' && s.fridge.includes(w.id)).map((w) => w.id);
    if (last && !o) add(`here-${last.no}`, here.length > 1 ? `${here.length} juices are here` : `Your ${last.name} is here`, 'Sign for it', 'juice', { at: '.slip' });
    if (o && stale(s)) add(`old-${o.no}`, `Did you get your ${o.name}?`, 'Answer', 'juice', { needs: true });
    else if (o?.status === 'missing') add(step, `Out of ${list(o.missing)}. You’re shopping`, 'Shop', 'juice', { needs: true, at: '.shop' });
    else if (o?.status === 'making') add(step, `${MAKER} is making your ${o.name}`, 'Track it', 'juice');
    if (veto && !o) add(`mail-${veto.id}`, `${MAKER} vetoed your ${veto.order.name}`, 'Order again', 'juice', { needs: true, at: '.start' });
    if (fresh.length && !o) add(`in-${fresh.join()}`, `In the fridge now: ${list(fresh)}`, canPlay(s) ? 'Play' : 'See', 'juice', { at: '.start' });
  } else {
    const signed = today('signed'), empty = today('empty'), closed = today('closed'), wants = s.wishes.filter((w) => w.state === 'wished').map((w) => w.id);
    if (o?.status === 'waiting') add(step, `${DRINKER} wants juice: ${o.name}`, 'Answer', 'desk', { needs: true, at: '.now' });
    if (o?.status === 'bought') add(step, `${DRINKER} bought ${list(o.missing)}`, 'Restock', 'desk', { needs: true, at: '.now' });
    if (closed && !s.ledger.some((e) => e.no === closed.order.no)) add(`mail-${closed.id}`, `Did you make the ${closed.order.name}?`, 'Answer', 'mail', { needs: true, mail: closed.id });
    if (empty) add(`mail-${empty.id}`, `${DRINKER} says the fridge is empty`, 'Check it', 'desk', { needs: true, at: '.fridge' });
    if (wants.length) add(`wish-${wants.join()}`, `${DRINKER} wants ${list(wants)}`, 'See', 'desk', { needs: true, at: '.fridge' });
    if (signed) add(`mail-${signed.id}`, `${DRINKER} signed for ${signed.order.name}`, 'See it', 'desk', { at: '.ledger .rows' });
  }
  return all.filter((n) => !s.seen?.[who]?.includes(n.id));
}
