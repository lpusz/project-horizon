export type ApplicationStatus =
  'no_response' | 'in_progress' | 'offer' | 'rejected' | 'closed';
export type Engagement = 'low' | 'medium' | 'high';
export type PositionCategory = 'employee' | 'manager';
export type EmploymentType = 'uop' | 'b2b';
export type WorkMode = 'onsite' | 'hybrid' | 'remote';

export type ApplicationSummary = {
  id: string;
  company: string;
  position: string;
  appliedOn: string;
  status: ApplicationStatus;
  engagement: Engagement;
  updatedAt: string;
};

export type ApplicationFields = {
  company: string;
  position: string;
  appliedOn: string;
  status: ApplicationStatus;
  engagement: Engagement;
  positionCategory: PositionCategory | null;
  salary: number | null;
  employmentTypes: EmploymentType[];
  workModes: WorkMode[];
  jobUrl: string | null;
  jobDescription: string;
  notes: string;
};

export type ApplicationRecord = ApplicationFields & {
  id: string;
  createdAt: string;
  updatedAt: string;
};

export type SortField =
  'appliedOn' | 'company' | 'position' | 'status' | 'engagement' | 'updatedAt';
export type SortOrder = 'asc' | 'desc';

export type ListQuery = { q?: string; sort: SortField; order: SortOrder };
