// The two names, filled in at the start: by the mockup in main.jsx, by the relay's private settings in the finished gift.
// Nothing may read them before then, so never copy them into a constant outside a function.
export let DRINKER = 'The drinker';
export let MAKER = 'The juicer';
export function setPeople({ drinker, maker }) { DRINKER = drinker || DRINKER; MAKER = maker || MAKER; }
