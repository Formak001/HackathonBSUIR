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
