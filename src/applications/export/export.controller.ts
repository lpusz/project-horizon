import { CurrentUser } from '@nestjs/authentication';
import { Controller, Get, Header, StreamableFile } from '@nestjs/common';
import { ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import { contentDisposition } from '../files/file-name.js';
import { ExportService } from './export.service.js';

@ApiTags('export')
@Controller('export')
export class ExportController {
  constructor(private readonly exportService: ExportService) {}

  // Session-only by default: @ApiKeyRoute() is intentionally absent so MCP/API keys cannot export.
  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiProduces('application/zip')
  @ApiOkResponse({
    description:
      'Self-contained ZIP backup of the signed-in user recruitment data and attachments',
    schema: { type: 'string', format: 'binary' },
  })
  async download(@CurrentUser('id') userId: string): Promise<StreamableFile> {
    const backup = await this.exportService.createBackup(userId);
    return new StreamableFile(backup.stream, {
      type: 'application/zip',
      disposition: contentDisposition(backup.fileName),
    });
  }
}
