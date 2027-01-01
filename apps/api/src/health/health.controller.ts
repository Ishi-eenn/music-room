import { Public } from '@nestjs/authentication';
import {
  Controller,
  Get,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiSecurity,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';
import { Database } from '../database/database.js';

export class HealthResponse {
  @ApiProperty({ example: 'ok' })
  status!: string;
}

@Public()
@ApiSecurity({})
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly database: Database) {}

  @Get()
  @ApiOperation({ summary: 'APIとDBの稼働確認' })
  @ApiOkResponse({ type: HealthResponse })
  @ApiServiceUnavailableResponse({ description: 'DBに接続できない' })
  async check(): Promise<HealthResponse> {
    try {
      await this.database.ping();
    } catch (e) {
      // 詳細はログだけに残し、利用者には返さない
      this.logger.error(e);
      throw new ServiceUnavailableException('database unavailable');
    }
    return { status: 'ok' };
  }
}
