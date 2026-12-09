/** Player profiles and progress, stored locally (localStorage; a Tauri build can swap this for a file). */
export interface Player {
  id: string;
  animal: AnimalId;
  created: number;
  /** badges pasted in the album: "<activity>:<level>" (main games only) */
  badges: string[];
  /** activity id -> times played to the end */
  done: Record<string, number>;
}

export const ANIMALS = ['zorro', 'oso', 'gato', 'rana', 'pinguino', 'tortuga'] as const;
export type AnimalId = (typeof ANIMALS)[number];
export const ANIMAL_LABEL: Record<AnimalId, string> = {
  zorro: 'Zorro',
  oso: 'Oso',
  gato: 'Gato',
  rana: 'Rana',
  pinguino: 'Pingüino',
  tortuga: 'Tortuga',
};

const KEY = 'bosque-lector.players.v1';
const MAX = 6;

class Store {
  players: Player[] = [];
  current: Player | null = null;

  load(): void {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Partial<Player>[];
      // migrate profiles from the first prototype (picnic items -> no badges)
      this.players = raw.map((p) => ({
        id: p.id ?? String(Date.now()),
        animal: (p.animal ?? 'zorro') as AnimalId,
        created: p.created ?? Date.now(),
        badges: Array.isArray(p.badges) ? p.badges : [],
        done: p.done ?? {},
      }));
    } catch {
      this.players = [];
    }
  }

  save(): void {
    localStorage.setItem(KEY, JSON.stringify(this.players));
  }

  get full(): boolean {
    return this.players.length >= MAX;
  }

  create(animal: AnimalId): Player {
    const p: Player = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, animal, created: Date.now(), badges: [], done: {} };
    this.players.push(p);
    this.save();
    return p;
  }

  select(p: Player): void {
    this.current = p;
  }

  hasBadge(badge: string, p: Player | null = this.current): boolean {
    return !!p?.badges.includes(badge);
  }

  awardBadge(badge: string): void {
    if (!this.current) return;
    if (!this.current.badges.includes(badge)) this.current.badges.push(badge);
    this.save();
  }

  complete(activity: string): void {
    if (!this.current) return;
    this.current.done[activity] = (this.current.done[activity] ?? 0) + 1;
    this.save();
  }
}

export const store = new Store();
