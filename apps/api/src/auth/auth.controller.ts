import { Public, TokenService } from '@nestjs/authentication';
import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiSecurity,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { hours, minutes, SkipThrottle, Throttle } from '@nestjs/throttler';
import {
  loginSchema,
  refreshSchema,
  registerSchema,
  type LoginInput,
  type RefreshInput,
  type RegisterInput,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';

export class TokenResponse {
  @ApiProperty({ description: 'APIに付ける短命のトークン' })
  accessToken!: string;
  @ApiProperty({ description: '1回だけ使える更新用トークン' })
  refreshToken?: string;
  @ApiProperty({ description: 'accessTokenの有効秒数' })
  expiresIn!: number;
}

@Public()
@ApiSecurity({})
@ApiTooManyRequestsResponse({ description: '試行回数の上限を超えた' })
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly tokens: TokenService,
  ) {}

  @Post('register')
  @SkipThrottle({ account: true })
  @Throttle({ default: { limit: 50, ttl: hours(1) } })
  @ApiOperation({ summary: 'メールとパスワードで登録' })
  @ApiCreatedResponse({ type: TokenResponse })
  @ApiConflictResponse({ description: '登録済みのメールアドレス' })
  async register(
    @Body({ schema: registerSchema }) body: RegisterInput,
  ): Promise<TokenResponse> {
    const id = await this.auth.register(body.email, body.password);
    return this.tokens.issue(id, { method: 'password' });
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 100, ttl: minutes(15) } })
  @ApiOperation({ summary: 'メールとパスワードでログイン' })
  @ApiOkResponse({ type: TokenResponse })
  @ApiUnauthorizedResponse({ description: 'メールまたはパスワードが違う' })
  async login(
    @Body({ schema: loginSchema }) body: LoginInput,
  ): Promise<TokenResponse> {
    const id = await this.auth.verify(body.email, body.password);
    return this.tokens.issue(id, { method: 'password' });
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({
    summary: 'トークンの更新',
    description:
      '使用済みのトークンが再び使われると、その端末のログインを失効させる',
  })
  @ApiOkResponse({ type: TokenResponse })
  @ApiUnauthorizedResponse({ description: '無効、期限切れ、または使用済み' })
  refresh(
    @Body({ schema: refreshSchema }) body: RefreshInput,
  ): Promise<TokenResponse> {
    return this.tokens.refresh(body.refreshToken);
  }

  @Post('logout')
  @HttpCode(204)
  @ApiOperation({ summary: 'この端末のログアウト' })
  @ApiNoContentResponse()
  async logout(
    @Body({ schema: refreshSchema }) body: RefreshInput,
  ): Promise<void> {
    await this.tokens.revoke(body.refreshToken);
  }
}
