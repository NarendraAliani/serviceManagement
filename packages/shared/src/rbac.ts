export const permissionKeys = [
  "tenant.read",
  "tenant.write",
  "identity.session.read",
  "identity.session.revoke",
  "notification.read",
  "notification.send"
] as const;

export type PermissionKey = (typeof permissionKeys)[number];

export const rolePermissionMatrix: Record<
  | "super_admin"
  | "tenant_admin"
  | "service_manager"
  | "mechanic"
  | "accountant"
  | "customer",
  PermissionKey[]
> = {
  super_admin: [...permissionKeys],
  tenant_admin: [
    "tenant.read",
    "tenant.write",
    "identity.session.read",
    "identity.session.revoke",
    "notification.read",
    "notification.send"
  ],
  service_manager: ["tenant.read", "notification.read", "notification.send"],
  mechanic: ["tenant.read", "notification.read"],
  accountant: ["tenant.read", "notification.read", "notification.send"],
  customer: ["tenant.read", "notification.read"]
};

