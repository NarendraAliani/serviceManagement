export {
  permissionKeys,
  rolePermissionMatrix,
  type PermissionKey
} from "@sm/shared/rbac";

import { permissionKeys as keys } from "@sm/shared/rbac";

export const permissions = new Set(keys);
