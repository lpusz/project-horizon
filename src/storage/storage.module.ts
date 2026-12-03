import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LocalDisk, StorageModule } from '@nestjs/storage';
import type { Env } from '../config/env.config.js';

// Global: features inject the default disk as `StorageDisk` and never see which driver backs it.
@Module({
  imports: [
    StorageModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        default: 'default',
        disks: {
          default: new LocalDisk({
            root: config.get('UPLOADS_DIR', { infer: true }),
          }),
        },
      }),
    }),
  ],
})
export class FileStorageModule {}
