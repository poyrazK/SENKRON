// The engine is plain JavaScript without types. These cover what the pages read; everything else stays open.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Any = any;

export interface Venue { id: string; ad: string; cap: number; open: 0 | 1; fit: Record<string, number>; [k: string]: Any }
export interface Faculty { id: string; ad: string; n: number; depts?: string[]; [k: string]: Any }
/** An event as the organiser describes it, before it has a place and an hour. */
export interface EventWish { cat: string; target: string; dur: number; env: string; promo: string; self?: string; duyuru: string | null; credit?: string | null; [k: string]: Any }
/** One place, day and hour with the turnout the engine expects there. */
export interface Slot { date: string; h: number; v: Venue; c: Any; people: number; demand: number; cap: number; free: number; [k: string]: Any }
export interface Camp { id: string; ad: string; cat: string; target: string; dur: number; promo: string; duyuru: string | null; date: string; h: number; v: string }
export interface Scene { kar?: 1; camp: Camp[] }
/** A titled piece of an answer. null = nothing to say. */
export type Part = { title: string; body: string } | null;
