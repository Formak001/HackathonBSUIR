export interface Change {
  section: string;
  oldText: string;
  newText: string;
  riskLevel: 'safe' | 'warning' | 'danger';
  description: string;
  legalReference?: {
    law: string;
    article: string;
    link: string;
  };
  recommendation: string;
}

export interface ComparisonData {
  oldDocument: {
    name: string;
    date: string;
  };
  newDocument: {
    name: string;
    date: string;
  };
  changes: Change[];
}

export interface RepositoryDocument {
  id: string;
  name: string;
  uploadedAt: string;
  sizeKb: number;
  mimeType?: string;
}

export interface Repository {
  id: string;
  name: string;
  summary: string;
  createdAt: string;
  updatedAt: string;
  documents: RepositoryDocument[];
  changes: Change[];
}
