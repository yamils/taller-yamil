export type Lang = 'es' | 'en' | 'pt' | 'fr' | 'it';
/** a text in every language; Portuguese (Brazil) falls back to Spanish while a text is missing */
export interface LStr { es: string; en: string; pt?: string; fr?: string; it?: string }

export type PartType =
  | 'ball' | 'steelball' | 'balloon' | 'crate' | 'domino'
  | 'plank' | 'wall' | 'seesaw' | 'trampoline' | 'cactus'
  | 'fan' | 'conveyor' | 'magnet' | 'button' | 'lamp'
  | 'basket' | 'spark'
  | 'rope' | 'pulley' | 'scissors' | 'rocket' | 'feather'
  | 'water' | 'gear' | 'motor' | 'barmagnet' | 'flashlight' | 'mirror' | 'solar'
  | 'wheel' | 'belt' | 'cord'
  | 'generator' | 'windmill' | 'switch' | 'battery' | 'cable'
  | 'puppy' | 'bone' | 'hamster' | 'bird'
  // party & garden workshop: sound, water, aim, springs and focused light
  | 'bell' | 'bucket' | 'tap' | 'pipe' | 'plant' | 'cannon' | 'pin' | 'zone' | 'spring' | 'lens'
  // friction, energy and swing: two floors, a curved ramp, a funnel and a pendulum
  | 'ice' | 'mat' | 'halfpipe' | 'funnel' | 'pendulum';

/** the workshop's animal friends (see core/creatures.ts) */
export type Creature = 'puppy' | 'hamster' | 'bird';

/**
 * A part placed on the board. Kept deliberately compact because levels are
 * stored as data and shared as text codes.
 */
export interface Placement {
  t: PartType;
  x: number;
  y: number;
  /** rotation in degrees, clockwise */
  a?: number;
  /** length for resizable parts */
  w?: number;
  /** mirrored horizontally */
  f?: boolean;
  /** device starts switched off (fan, conveyor, magnet) */
  off?: boolean;
  /** fixed by the level designer: player can't move it */
  lock?: boolean;
  /**
   * Links (belt, cord, cable) connect two parts: (x, y) is the first end and (x2, y2) the
   * second one. Each end is resolved to the part under it when the simulation is built.
   */
  x2?: number;
  y2?: number;
  /** a cord may pass over a wheel (pulley) on its way: the point on that wheel */
  px?: number;
  py?: number;
  /**
   * Ball lab (ball, steel ball, balloon): weight and bounciness steps, 0/absent = normal.
   * wt: -1 light, 1 heavy, 2 very heavy · bo: -1 no bounce, 1 bouncier, 2 super bounce.
   * See BALL_LAB in core/catalog.ts.
   */
  wt?: number;
  bo?: number;
}

export type Goal =
  | { type: 'inBasket'; target?: PartType }
  | { type: 'popBalloons' }
  | { type: 'lampOn' }
  | { type: 'dominoes' }
  /** an animal friend is happy: the puppy reached its bone, the hamster runs, the bird perches on a lit lamp */
  | { type: 'happy'; who: Creature }
  /** every bell rang (something hit it hard enough) */
  | { type: 'ringBell' }
  /** every bucket caught enough water */
  | { type: 'fillBucket' }
  /** every plant got enough water to bloom */
  | { type: 'waterPlant' }
  /** every confetti cannon went off */
  | { type: 'fireConfetti' }
  /** an object (of the given type) rests inside a star zone */
  | { type: 'reachZone'; target?: PartType }
  /** every bowling pin is knocked over */
  | { type: 'knockPins' };

export interface Concept {
  title: LStr;
  text: LStr;
  /** a tiny real-world experiment families can try */
  home: LStr;
}

export interface LevelData {
  id: string;
  world: number;
  title: LStr;
  intro: LStr;
  goals: Goal[];
  parts: Placement[];
  inventory: Partial<Record<PartType, number>>;
  hint: LStr;
  concept: Concept;
  /** reference solution: placements added to make the level pass (used by tests) */
  solution?: Placement[];
  /** gravity multiplier (1 = Earth) */
  gravity?: number;
  /** air density multiplier (1 = normal, 0 = vacuum) */
  air?: number;
}

export interface CustomLevel {
  id: string;
  name: string;
  goals: Goal[];
  parts: Placement[];
  inventory: Partial<Record<PartType, number>>;
  gravity?: number;
  air?: number;
  updated: number;
  /** the level as it was when someone won it (see levelSig in src/share.ts): only a level won as it is now can be shared */
  ok?: string;
  /** the parts that won it (the author's solution): it travels in the code, so Chispa's ghost part also helps on other people's levels */
  sol?: Placement[];
}
