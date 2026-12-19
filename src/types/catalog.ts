export type UserRole = "ADMIN" | "MANAGER" | "VIEWER";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface ProductDTO {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: string;
  stock: number;
  description: string | null;
  tags: string[];
  isActive: boolean;
  updatedAt: string;
  createdAt: string;
}

export interface ImportJobDTO {
  id: string;
  fileName: string;
  totalRows: number;
  successRows: number;
  failedRows: number;
  status: "COMPLETED" | "PARTIAL" | "FAILED";
  uploadedBy: {
    name: string;
    email: string;
    role: UserRole;
  };
  errorsCount?: number;
  createdAt: string;
}

export interface AuditLogDTO {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  details: string;
  user: {
    name: string;
    email: string;
    role: UserRole;
  };
  createdAt: string;
}
