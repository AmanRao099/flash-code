// Legacy shim. The application has migrated off Prisma + PostgreSQL onto
// the local JSON storage engine in src/lib/storage. This module exists
// only to surface a clear error if any straggling import path still
// reaches for the old client. The Prisma package itself is still installed
// to allow a one-release rollback window.

export const prisma = new Proxy({}, {
  get(_target, prop) {
    throw new Error(
      `Prisma client is retired. Import storage repositories from \`@/lib/storage\` instead. ` +
      `Accessed property: ${String(prop)}`
    );
  },
}) as never;
