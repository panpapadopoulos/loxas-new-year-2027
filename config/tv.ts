/** What the TV can show. Shared by the TV page, the dashboard's buttons and both Workers. */
export const TV_SCENES = [
  ['wishes', 'Wishes'],
  ['appetizers', 'Appetizers'],
  ['entrees', 'Entrées'],
  ['desserts', 'Dessert'],
  ['menu', 'Whole menu'],
] as const;

export type TvScene = (typeof TV_SCENES)[number][0];
export const isTvScene = (value: unknown): value is TvScene => TV_SCENES.some(([id]) => id === value);
