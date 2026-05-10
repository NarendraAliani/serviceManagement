# Database (Normalized, Tenant-aware)

Baseline: Postgres + Prisma migrations.

## ERD (Mermaid)

```mermaid
erDiagram
  Tenant ||--o{ TenantMember : has
  User ||--o{ TenantMember : belongs
  Tenant ||--o{ Garage : owns
  Garage ||--o{ Vehicle : services
  Vehicle ||--o{ JobCard : has
  JobCard ||--o{ JobCardLine : includes
  JobCard ||--o{ JobAssignment : assigns
  Tenant ||--o{ Invoice : bills
  Invoice ||--o{ InvoiceLine : includes
  Tenant ||--o{ Part : catalogs
  Part ||--o{ StockMovement : moves
  Tenant ||--o{ AuditLog : records
  Tenant ||--o{ OutboxEvent : emits
  User ||--o{ Session : has
  Session ||--o{ RefreshToken : issues
  Tenant ||--o{ NotificationTemplate : defines
  Tenant ||--o{ NotificationDelivery : sends

  Tenant {
    uuid id PK
    string name
    string slug UK
    datetime createdAt
  }
  User {
    uuid id PK
    string email UK
    string passwordHash
    datetime createdAt
  }
```

## Tenant isolation indexes (examples)

- `(tenantId, id)` on every tenant-owned table
- Unique constraints that include `tenantId` (e.g., part SKU)
