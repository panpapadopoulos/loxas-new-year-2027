export const readTv = (db: D1Database) =>
  db.prepare('SELECT scene, updated_at AS updatedAt FROM tv_screen WHERE id = 1').first<{ scene: string; updatedAt: string }>();
