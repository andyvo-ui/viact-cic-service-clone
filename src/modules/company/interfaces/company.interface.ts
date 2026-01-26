export interface ICompany {
  name: string;
  company_code: string; // consider as site_id
  cic_site_id?: number;
  engines?: string[];
  address?: string;
  created_at?: Date;
  updated_at?: Date;
}
