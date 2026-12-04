import { Module } from '@nestjs/common';
import { ApplicationsController } from './applications.controller.js';
import { ApplicationsRepository } from './applications.repository.js';
import { ApplicationsService } from './applications.service.js';
import { ExportController } from './export/export.controller.js';
import { ExportRepository } from './export/export.repository.js';
import { ExportService } from './export/export.service.js';
import { FilesController } from './files/files.controller.js';
import { FilesRepository } from './files/files.repository.js';
import { FilesService } from './files/files.service.js';
import { HistoryController } from './history/history.controller.js';
import { HistoryRepository } from './history/history.repository.js';
import { HistoryService } from './history/history.service.js';
import { LinksController } from './links/links.controller.js';
import { LinksRepository } from './links/links.repository.js';
import { LinksService } from './links/links.service.js';
import { ApplicationsTools } from './mcp/applications.tools.js';
import { FilesTools } from './mcp/files.tools.js';
import { HistoryTools } from './mcp/history.tools.js';
import { LinksTools } from './mcp/links.tools.js';

@Module({
  controllers: [
    ApplicationsController,
    ExportController,
    FilesController,
    HistoryController,
    LinksController,
  ],
  providers: [
    ApplicationsRepository,
    ApplicationsService,
    ExportRepository,
    ExportService,
    HistoryRepository,
    HistoryService,
    LinksRepository,
    LinksService,
    FilesRepository,
    FilesService,
    ApplicationsTools,
    HistoryTools,
    LinksTools,
    FilesTools,
  ],
})
export class ApplicationsModule {}
