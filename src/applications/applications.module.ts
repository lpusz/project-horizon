import { Module } from '@nestjs/common';
import { ApplicationsController } from './applications.controller.js';
import { ApplicationsRepository } from './applications.repository.js';
import { ApplicationsService } from './applications.service.js';
import { HistoryController } from './history/history.controller.js';
import { HistoryRepository } from './history/history.repository.js';
import { HistoryService } from './history/history.service.js';

@Module({
  controllers: [ApplicationsController, HistoryController],
  providers: [
    ApplicationsRepository,
    ApplicationsService,
    HistoryRepository,
    HistoryService,
  ],
})
export class ApplicationsModule {}
