import { CurrentUser } from '@nestjs/authentication';
import { Controller, Get } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { User } from './users.service.js';

export class MeResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;
  @ApiProperty({ format: 'email' })
  email!: string;
  @ApiProperty()
  createdAt!: Date;
}

@Controller('me')
export class MeController {
  @Get()
  @ApiOperation({ summary: 'ログイン中のユーザー' })
  @ApiOkResponse({ type: MeResponse })
  @ApiUnauthorizedResponse({ description: '未ログイン、または期限切れ' })
  me(@CurrentUser() user: User): MeResponse {
    return user;
  }
}
