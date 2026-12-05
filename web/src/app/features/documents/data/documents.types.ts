import { ApplicationStatus, SortOrder } from '../../applications/data/applications.types';

export type DocumentTypeFilter = 'pdf' | 'image' | 'document';
export type DocumentSortField = 'uploadedAt' | 'appliedOn';

export type UserDocument = {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
  applicationId: string;
  company: string;
  position: string;
  appliedOn: string;
  applicationStatus: ApplicationStatus;
};

export type DocumentsQuery = {
  q?: string;
  types: readonly DocumentTypeFilter[];
  sort: DocumentSortField;
  order: SortOrder;
};

export type DocumentsResponse = {
  items: UserDocument[];
  totalCount: number;
};

export type DocumentKind = 'pdf' | 'image' | 'docx' | 'odt' | 'other';

export type DocumentPresentation = {
  kind: DocumentKind;
  badge: string;
  badgeTone: string;
  inlinePreview: boolean;
};

const MIME_PRESENTATION: Record<string, DocumentPresentation> = {
  'application/pdf': {
    kind: 'pdf',
    badge: 'PDF',
    badgeTone: 'badge-error',
    inlinePreview: true,
  },
  'image/png': {
    kind: 'image',
    badge: 'PNG',
    badgeTone: 'badge-info',
    inlinePreview: true,
  },
  'image/jpeg': {
    kind: 'image',
    badge: 'JPG',
    badgeTone: 'badge-info',
    inlinePreview: true,
  },
  'image/webp': {
    kind: 'image',
    badge: 'WEBP',
    badgeTone: 'badge-info',
    inlinePreview: true,
  },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
    kind: 'docx',
    badge: 'DOCX',
    badgeTone: 'badge-primary',
    inlinePreview: false,
  },
  'application/vnd.oasis.opendocument.text': {
    kind: 'odt',
    badge: 'ODT',
    badgeTone: 'badge-secondary',
    inlinePreview: false,
  },
};

const FALLBACK_PRESENTATION: DocumentPresentation = {
  kind: 'other',
  badge: 'FILE',
  badgeTone: 'badge-neutral',
  inlinePreview: false,
};

export function classifyDocument(contentType: string): DocumentPresentation {
  return MIME_PRESENTATION[contentType] ?? FALLBACK_PRESENTATION;
}
