import { describe, expect, it } from "vitest";
import { permissions, permissionKeys, rolePermissionMatrix } from "./permissions.js";

describe("RBAC permission matrix", () => {
  it("declares a stable set of permission keys", () => {
    expect(permissionKeys.length).toBeGreaterThan(0);
    for (const k of permissionKeys) expect(permissions.has(k)).toBe(true);
  });

  it("is deny-by-default (customers do not get tenant.write)", () => {
    expect(rolePermissionMatrix.customer.includes("tenant.write")).toBe(false);
  });

  it("super_admin has all permissions", () => {
    for (const k of permissionKeys) {
      expect(rolePermissionMatrix.super_admin.includes(k)).toBe(true);
    }
  });
});

