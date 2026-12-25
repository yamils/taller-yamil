import type { LStr } from '../core/types';

/**
 * "Inventos de la comunidad": short chapters (6 to 8 levels) made of levels that families sent by
 * code (the level editor's 📋 code, CHISPA1:…). Yamil chooses which ones go in; they ship with the
 * next update, so there is no server and nothing travels from the game.
 *
 * How to add a level (see docs/COMUNIDAD.md):
 *   1. Paste the code the family sent. It must be a code made after winning the level (newer codes
 *      carry the author's solution): tests/community.test.ts checks that the level can be won with it,
 *      and that it forgives small placement errors, like the game's own levels.
 *   2. `from` says where it came from with no names of children or families: at most
 *      "una familia de Rosario" or "una escuela de Córdoba", in the five languages.
 *
 * With no chapters, the card doesn't show anywhere.
 */
export interface CommunityLevel {
  /** the level's code, exactly as the family sent it */
  code: string;
  /** where it came from, without names (optional) */
  from?: LStr;
}

export interface CommunityChapter {
  /** short and stable (it keeps who finished what): lowercase letters, digits and dashes */
  id: string;
  icon: string;
  title: LStr;
  /** when it was added (YYYY-MM-DD) */
  added: string;
  levels: CommunityLevel[];
}

export const COMMUNITY: CommunityChapter[] = [];

/** the id a community level plays under (its "done" mark is kept with it) */
export const communityLevelId = (ch: Pick<CommunityChapter, 'id'>, i: number) => `com-${ch.id}-${i + 1}`;
/** the mark in the save (store().seen) of a community level that was won */
export const communityDoneKey = (id: string) => `com:${id}`;
