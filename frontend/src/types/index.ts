export interface CategoryRef {
  _id: string;
  name: string;
  slug: string;
}

export interface Category extends CategoryRef {
  description: string | null;
  companyCount: number;
  isSystem: boolean;
}

export interface Company {
  _id: string;
  name: string;
  slug: string;
  aliases: string[];
  logo: string | null;
  website: string | null;
  careersUrl: string | null;
  description: string | null;
  about: string | null;
  rawSector: string | null;
  categories: CategoryRef[];
  industry: string | null;
  city: string | null;
  cities: string[];
  country: string;
  address: string | null;
  emails: string[];
  phones: string[];
  socialLinks: {
    linkedin: string | null;
    facebook: string | null;
    instagram: string | null;
    x: string | null;
    other: string[];
  };
  employeeCount: number | null;
  companySize: string | null;
  foundedYear: number | null;
  rating: number | null;
  reviewCount: number | null;
  metrics: {
    views: number;
    favorites: number;
    applications: number;
    jobsCount: number;
    popularity: number;
  };
  visibility: 'public' | 'hidden';
  status: 'active' | 'candidate' | 'archived';
  verified: boolean;
  source: string;
  sourceRefs: Array<{ source: string; url: string | null; note: string | null }>;
  externalIds: { datasetRow: number | null; staffAm: string | null };
  createdAt: string;
  updatedAt: string;
}

export interface AuthUser {
  id: string;
  name: string;
  surname: string | null;
  email: string;
  role: { id: string; name: string };
  permissions: string[];
  status: string;
  profileImage: string | null;
  profession: string | null;
  profileCompleted: boolean;
  mustChangePassword: boolean;
}

export interface Role {
  _id: string;
  name: string;
  description: string | null;
  permissions: string[];
  effectivePermissions: string[];
  userCount: number;
  isSystem: boolean;
  createdAt: string;
}

export interface FilterOptions {
  cities: string[];
  categories: Array<{ _id: string; name: string; slug: string; companyCount: number }>;
}
