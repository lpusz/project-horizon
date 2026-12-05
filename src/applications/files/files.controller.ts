import { CurrentUser } from '@nestjs/authentication';
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import {
  fileQuerySchema,
  type FileQuery,
  idParam,
} from '../applications.schemas.js';
import type { ApplicationFile } from '../applications.types.js';
import {
  contentDisposition,
  type ContentDispositionType,
} from './file-name.js';
import { FilesService, type UploadedFileData } from './files.service.js';
import { MAX_FILE_BYTES, uploadPipe } from './upload.config.js';

// Only verified PDFs and safe raster images may be served inline; Office documents force download.
const INLINE_CONTENT_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

@ApiTags('applications')
@Controller('applications/:applicationId/files')
export class FilesController {
  constructor(private readonly files: FilesService) {}

  // Memory storage on purpose: the type is checked from the file's magic numbers before
  // anything is written to disk. The interceptor's size limit stops the read at 10 MB.
  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_FILE_BYTES, files: 1 },
      defParamCharset: 'utf8',
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  upload(
    @CurrentUser('id') userId: string,
    @Param('applicationId', { schema: idParam }) applicationId: string,
    @UploadedFile(uploadPipe) file: UploadedFileData,
  ): Promise<ApplicationFile> {
    return this.files.upload(userId, applicationId, file);
  }

  @Get(':fileId')
  async download(
    @CurrentUser('id') userId: string,
    @Param('applicationId', { schema: idParam }) applicationId: string,
    @Param('fileId', { schema: idParam }) fileId: string,
    @Query({ schema: fileQuerySchema }) query: FileQuery,
  ): Promise<StreamableFile> {
    const file = await this.files.open(userId, applicationId, fileId);
    const disposition: ContentDispositionType =
      query.disposition === 'inline' &&
      INLINE_CONTENT_TYPES.has(file.contentType)
        ? 'inline'
        : 'attachment';
    return new StreamableFile(file.stream, {
      type: file.contentType,
      disposition: contentDisposition(file.fileName, disposition),
      length: file.sizeBytes,
    });
  }

  @Delete(':fileId')
  @HttpCode(204)
  remove(
    @CurrentUser('id') userId: string,
    @Param('applicationId', { schema: idParam }) applicationId: string,
    @Param('fileId', { schema: idParam }) fileId: string,
  ): Promise<void> {
    return this.files.remove(userId, applicationId, fileId);
  }
}
