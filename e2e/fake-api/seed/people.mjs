// The accounts of the fake API: one per back-office role (two Content Managers), plus the accounts the back office
// must refuse.
// Default permissions per role as the API seeds them (AI-_Cinema_BE DEFAULT_ROLE_PERMISSIONS).
const PERMISSIONS = {
  CONTENT_MANAGER: ['project:create', 'project:manage', 'script:write', 'script:approve', 'content:review', 'media:ingest', 'contract:manage', 'contract:document.read', 'finance:project.read', 'cost:adjust', 'episode:price', 'episode:publish'],
  STAFF: ['member:ops.read', 'access.episode.read', 'wallet.read', 'coin.wallet.read', 'coin.transaction.read', 'billing.subscription.read', 'support:case.read', 'support:case.manage'],
  ADMIN: ['project:read.all', 'project:oversee', 'studio:manage', 'contract:document.read', 'user:read', 'user:manage', 'role:manage', 'platform:settings.manage', 'genre:manage', 'access.episode.read', 'wallet.read', 'billing.plan.manage', 'billing.price.manage', 'billing.subscription.read', 'billing.subscription.cancel', 'coin.wallet.read', 'coin.refund', 'coin.transaction.read', 'reward.rule.manage', 'analytics.revenue.read', 'finance:report.read', 'finance:settlement.manage', 'finance:project.read', 'support:case.read', 'support:knowledge.manage'],
  MEMBER: ['access.episode.read', 'wallet.read', 'wallet.topup', 'reward.checkin', 'subscription.self.manage', 'support:chat', 'watch-party:use'],
  STUDIO: ['studio:portal'],
};
export const DEFAULT_PERMISSIONS = PERMISSIONS;

export const PASSWORD = 'Aicinema@123';
const AT = '2026-10-01T03:00:00.000Z';

function account(n, role, email, fullName, fields = {}) {
  const uid = `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  return { id: uid, email, fullName, role, password: PASSWORD, isActive: true, permissions: [...PERMISSIONS[role]], createdAt: AT, phone: null, lastLoginAt: null, ...fields };
}

export const U = {
  admin: account(1, 'ADMIN', 'admin@aicinema.vn', 'Quản trị Một'),
  manager: account(2, 'CONTENT_MANAGER', 'manager@aicinema.vn', 'Manager Một'),
  manager2: account(3, 'CONTENT_MANAGER', 'manager2@aicinema.vn', 'Manager Hai'),
  staff: account(6, 'STAFF', 'staff@aicinema.vn', 'Nhân viên hỗ trợ Một'),
  member: account(7, 'MEMBER', 'member@aicinema.vn', 'Thành viên Một'),
  studio: account(8, 'STUDIO', 'studio@aicinema.vn', 'Lumen Studio'),
  locked: account(9, 'CONTENT_MANAGER', 'locked@aicinema.vn', 'Manager Bị Khoá', { isActive: false }),
};

export const people = () => Object.values(U).map((u) => ({ ...u, permissions: [...u.permissions] }));
