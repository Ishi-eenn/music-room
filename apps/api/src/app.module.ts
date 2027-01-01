import { AuthenticationModule } from '@nestjs/authentication';
import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module.js';
import { throttlers } from './auth/throttling.js';
import { loadConfig } from './config.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthController } from './health/health.controller.js';
import { UsersModule } from './users/users.module.js';

// AuthenticationModuleにより、@Public()のない全ルートでログインが必須になる
@Module({
  imports: [
    DatabaseModule,
    ThrottlerModule.forRoot(throttlers),
    AuthenticationModule.forRootAsync({
      useFactory: () => ({
        accessToken: {
          key: loadConfig().JWT_SECRET,
          issuer: 'music-room',
          audience: 'music-room',
          ttl: '15m',
        },
        refreshToken: { ttl: '30d', absoluteTtl: '90d' },
      }),
    }),
    UsersModule,
    AuthModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
