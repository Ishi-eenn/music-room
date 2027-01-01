import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { Database } from '../database/database.js';
import { users } from '../database/schema.js';

export interface User {
  id: string;
  email: string;
  createdAt: Date;
}

const columns = {
  id: users.id,
  email: users.email,
  createdAt: users.createdAt,
};

export const normalizeEmail = (email: string) =>
  email.trim().normalize('NFC').toLowerCase();

/** パスワードのハッシュは、findCredentials以外では外に出さない。 */
@Injectable()
export class UsersService {
  constructor(private readonly database: Database) {}

  /** 登録済みのメールならnull。同時登録は一意制約で防ぐ。 */
  async create(email: string, passwordHash: string): Promise<User | null> {
    const [user] = await this.database.db
      .insert(users)
      .values({ email: normalizeEmail(email), passwordHash })
      .onConflictDoNothing({ target: users.email })
      .returning(columns);
    return user ?? null;
  }

  async findById(id: string): Promise<User | null> {
    const [user] = await this.database.db
      .select(columns)
      .from(users)
      .where(eq(users.id, id));
    return user ?? null;
  }

  async findCredentials(
    email: string,
  ): Promise<{ id: string; passwordHash: string } | null> {
    const [row] = await this.database.db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.email, normalizeEmail(email)));
    return row ?? null;
  }
}
