import type { FilterRule } from "../../shared/filters/filters.js";
import type {
  CustomerContact,
  CustomerSocialLink,
} from "../../db/schema/customers.js";

export type { CustomerContact, CustomerSocialLink };

export type CustomerType = "company" | "government" | "individual" | "internal";
export type CustomerStatus = "active" | "inactive";
export type CustomerContractType = "fixed" | "hourly" | "retainer" | "other";

export type CustomerSortBy =
  | "name"
  | "type"
  | "status"
  | "industry"
  | "contractType"
  | "timezone"
  | "createdAt";

export type Customer = {
  id: string;
  organizationId: string;
  name: string;
  type: CustomerType;
  description: string | null;
  status: CustomerStatus;
  industry: string | null;
  contractType: CustomerContractType;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  timezone: string | null;
  website: string | null;
  logoUrl: string | null;
  socialLinks: CustomerSocialLink[];
  contacts: CustomerContact[];
  createdAt: Date;
  updatedAt: Date;
};

export type CreateCustomerInput = Omit<
  Customer,
  "id" | "organizationId" | "createdAt" | "updatedAt"
>;

export type UpdateCustomerInput = Partial<CreateCustomerInput>;

export type ListCustomersQuery = {
  page: number;
  perPage: number;
  filters: FilterRule[];
  sortBy: CustomerSortBy;
  sortOrder: "asc" | "desc";
};

export type PaginatedResult<T> = {
  data: T[];
  pagination: {
    page: number;
    perPage: number;
    total: number;
    totalPages: number;
  };
};
