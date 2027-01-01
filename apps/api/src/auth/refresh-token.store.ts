import {
  AuthenticationStorage,
  type RefreshTokenRecord,
  type RefreshTokenStore,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { and, eq, inArray, isNull, lte, type SQL } from 'drizzle-orm';
import { Database } from '../database/database.js';
import { refreshTokens } from '../database/schema.js';

// NestJS公式チュートリアル「REST API with JWT authentication」の実装に基づく
@Injectable()
export class PgRefreshTokenStore implements RefreshTokenStore {
  constructor(
    private readonly database: Database,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const [row] = await this.database.db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.id, id));
    if (!row) return undefined;
    const { revoked: _, usedAt, claims, ...token } = row;
    return {
      ...token,
      usedAt: usedAt ?? undefined,
      claims: claims ?? undefined,
    };
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    await this.database.db.insert(refreshTokens).values(record);
    // 期限を過ぎたものを掃除する
    const expired = this.lockedIds(
      lte(refreshTokens.familyExpiresAt, record.createdAt),
    );
    await this.database.db
      .delete(refreshTokens)
      .where(inArray(refreshTokens.id, expired));
  }

  /** 条件付きの1回のUPDATEなので、同時に使われても成功するのは1つだけ。 */
  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    const updated = await this.database.db
      .update(refreshTokens)
      .set({ usedAt: at })
      .where(and(eq(refreshTokens.id, id), isNull(refreshTokens.usedAt)))
      .returning({ id: refreshTokens.id });
    return updated.length === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.revoke(eq(refreshTokens.familyId, familyId));
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const rows = await this.database.db
      .select({ id: refreshTokens.id })
      .from(refreshTokens)
      .where(
        and(
          eq(refreshTokens.familyId, familyId),
          eq(refreshTokens.revoked, true),
        ),
      )
      .limit(1);
    return rows.length > 0;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    await this.revoke(eq(refreshTokens.userId, userId));
  }

  private async revoke(where: SQL): Promise<void> {
    await this.database.db
      .update(refreshTokens)
      .set({ revoked: true })
      .where(inArray(refreshTokens.id, this.lockedIds(where)));
  }

  /** 常にid順でロックし、同時に失効させたときのデッドロックを防ぐ。 */
  private lockedIds(where: SQL) {
    return this.database.db
      .select({ id: refreshTokens.id })
      .from(refreshTokens)
      .where(where)
      .orderBy(refreshTokens.id)
      .for('update');
  }
}
