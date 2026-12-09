import { store } from '../engine/Storage';
import { ALL_BADGES, FINALE_DONE } from '../data/activities';

/** All 12 badges are in the current player's album. */
export const albumComplete = (): boolean => !!store.current && ALL_BADGES.every((b) => store.hasBadge(b));

/** The album is full and the big celebration has not been shown to this player yet. */
export const finaleDue = (): boolean => albumComplete() && !(store.current?.done[FINALE_DONE] ?? 0);
