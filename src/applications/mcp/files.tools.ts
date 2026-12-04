import { CurrentUser } from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { Tool } from '@nestjs/mcp';
import { ApiKeyRoute } from '../../auth/api-key.provider.js';
import type { ApplicationFile } from '../applications.types.js';
import { FilesService, type UploadedFileData } from '../files/files.service.js';
import { uploadPipe } from '../files/upload.config.js';
import { addFileInput, type AddFileInput } from './tools.schemas.js';

@Injectable()
@ApiKeyRoute()
export class FilesTools {
  constructor(private readonly files: FilesService) {}

  @Tool({
    name: 'add_file',
    description:
      'Attach a file (PDF, PNG, JPEG, WEBP, DOCX or ODT, max 10 MB) to an application. The content is checked, not the name or a declared type.',
    inputSchema: addFileInput,
    annotations: { destructiveHint: false },
  })
  async add(
    { applicationId, fileName, contentBase64 }: AddFileInput,
    @CurrentUser('id') userId: string,
  ): Promise<ApplicationFile> {
    const buffer = Buffer.from(contentBase64, 'base64');
    // The same checks as the REST upload (size, then the type from the magic numbers); the
    // pipe replaces the placeholder type below with the detected one.
    const file: UploadedFileData = await uploadPipe.transform({
      originalname: fileName,
      mimetype: 'application/octet-stream',
      size: buffer.length,
      buffer,
    });
    return this.files.upload(userId, applicationId, file);
  }
}
