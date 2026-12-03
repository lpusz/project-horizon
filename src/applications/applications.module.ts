import { Module } from '@nestjs/common';
import { ApplicationsController } from './applications.controller.js';
import { ApplicationsRepository } from './applications.repository.js';
import { ApplicationsService } from './applications.service.js';
import { HistoryController } from './history/history.controller.js';
import { HistoryRepository } from './history/history.repository.js';
import { HistoryService } from './history/history.service.js';
import { LinksController } from './links/links.controller.js';
import { LinksRepository } from './links/links.repository.js';
import { LinksService } from './links/links.service.js';

@Module({
  controllers: [ApplicationsController, HistoryController, LinksController],
  providers: [
    ApplicationsRepository,
    ApplicationsService,
    HistoryRepository,
    HistoryService,
    LinksRepository,
    LinksService,
  ],
})
export class ApplicationsModule {}
