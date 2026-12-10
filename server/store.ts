import fs from 'node:fs';
import path from 'node:path';
import { createSeedData, type DatabaseSchema } from './seed';

export class DatabaseStore {
  private db: DatabaseSchema;
  private readonly filePath: string;
  private readonly inMemory: boolean;

  constructor(dbPath: string) {
    this.filePath = dbPath;
    this.inMemory = dbPath === ':memory:';
    this.db = this.loadOrSeed();
  }

  private loadOrSeed(): DatabaseSchema {
    if (!this.inMemory && fs.existsSync(this.filePath)) {
      try {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as DatabaseSchema;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.requests)) {
          return parsed;
        }
      } catch {
        // Fall through to reseed if file is corrupted
      }
    }
    const seeded = createSeedData();
    this.save(seeded);
    return seeded;
  }

  get state(): DatabaseSchema {
    return this.db;
  }

  save(next?: DatabaseSchema) {
    if (next) this.db = next;
    if (this.inMemory) return;
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2), 'utf-8');
    fs.renameSync(tmp, this.filePath);
  }

  resetToSeed() {
    this.db = createSeedData();
    this.save();
  }
}
