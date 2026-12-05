import { Module } from '@nestjs/common';
import { ApplicationsController } from './applications.controller.js';
import { ApplicationsRepository } from './applications.repository.js';
import { ApplicationsService } from './applications.service.js';
import { DigestController } from './digest/digest.controller.js';
import { DigestRepository } from './digest/digest.repository.js';
import { DigestService } from './digest/digest.service.js';
import { ExportController } from './export/export.controller.js';
import { ExportRepository } from './export/export.repository.js';
import { ExportService } from './export/export.service.js';
import { FilesController } from './files/files.controller.js';
import { FilesRepository } from './files/files.repository.js';
import { FilesService } from './files/files.service.js';
import { UserFilesController } from './files/user-files.controller.js';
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
import { StatsController } from './stats/stats.controller.js';
import { StatsRepository } from './stats/stats.repository.js';
import { StatsService } from './stats/stats.service.js';
import { TimelineController } from './timeline/timeline.controller.js';
import { TimelineRepository } from './timeline/timeline.repository.js';
import { TimelineService } from './timeline/timeline.service.js';

@Module({
  controllers: [
    // Registered before ApplicationsController so /applications/digest, /applications/stats,
    // /applications/timeline, and /applications/files match before /applications/:id.
    DigestController,
    StatsController,
    TimelineController,
    UserFilesController,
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
    StatsRepository,
    StatsService,
    TimelineRepository,
    TimelineService,
    DigestRepository,
    DigestService,
    ApplicationsTools,
    HistoryTools,
    LinksTools,
    FilesTools,
  ],
})
export class ApplicationsModule {}
