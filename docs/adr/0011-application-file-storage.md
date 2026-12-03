# 0011. Application attachments on a storage disk

- Status: accepted
- Date: 2026-12-03

## Context
Applications carry user-uploaded files (CV, screenshots). They must live outside the web root, survive container rebuilds, be served only to their owner, and be removed with the application. The Nest team ships `@nestjs/storage` for this, with local, S3 and in-memory disks.

## Decision
Files are written through the default `StorageDisk` (`LocalDisk` rooted at `UPLOADS_DIR`, a Docker volume). The object key is a random UUID; the user's file name exists only in the database and is sent back as an RFC 5987 `Content-Disposition: attachment`. Uploads are held in memory (10 MB cap) so the type can be checked from the file's magic numbers before anything is written; only PDF, PNG, JPEG, WEBP, DOCX and ODT pass, and the stored content type comes from that allow-list, never from the client. Downloads go through the API after an owner check.

## Consequences
Moving to S3 means swapping the disk in `FileStorageModule`; services do not change. A failed delete after the database row is gone leaves an orphan object, which is logged rather than failing the request. Backups must cover the `uploads` volume together with `pgdata`.
