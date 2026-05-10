export type Uuid = string;

export type RoleKey =
  | "super_admin"
  | "tenant_admin"
  | "service_manager"
  | "mechanic"
  | "accountant"
  | "customer";

export type TenantContext = {
  tenantId: Uuid;
  actorUserId?: Uuid;
  requestId: string;
};

export * from "./rbac";

