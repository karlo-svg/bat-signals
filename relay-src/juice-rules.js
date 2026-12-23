// Entry for the relay's copy of the juice rules. tools/build-rules.mjs bundles this,
// straight from the page's own source, into relay/RulesJuice.gs, so the relay and the
// page can never disagree about what a button does.
export { RULES, act, fresh, stale, unsigned, missingFor, stats, list, SAVED, localDate } from 'JUICER/src/orders.js';
export { MENU, recipe, warning, amount } from 'JUICER/src/house.js';
export { FRUIT, nameOf, buyLink } from 'JUICER/src/fruit.js';
