import { canAccessWorkspaceKeys, type PrincipalWorkspace } from '@hijabigift/utils';
import { type Me } from '@/lib/rbac';
import type { IconName } from '@/components/icons';

export type NavItem = {
  href: string;
  label: string;
  icon: IconName;
  perm?: string;
  exact?: boolean;
  section: string;
};

export type WorkspaceId = PrincipalWorkspace;

export type Workspace = {
  id: WorkspaceId;
  href: string;
  label: string;
  eyebrow: string;
  description: string;
  match: string[];
  icon: IconName;
  nav: NavItem[];
};

export const WORKSPACES: Workspace[] = [
  {
    id: 'super-admin',
    href: '/super-admin',
    label: 'Super admin',
    eyebrow: 'Access control',
    description: 'Roles, people, and the permission catalog.',
    match: ['/super-admin'],
    icon: 'permissions',
    nav: [
      { href: '/super-admin', label: 'Overview', icon: 'overview', exact: true, section: 'Access' },
      { href: '/super-admin/roles', label: 'Roles', icon: 'roles', perm: 'rbac.roles.write', section: 'Access' },
      { href: '/super-admin/users', label: 'Users', icon: 'users', perm: 'rbac.users.assign', section: 'Access' },
      { href: '/super-admin/permissions', label: 'Permissions', icon: 'permissions', perm: 'rbac.roles.write', section: 'Access' },
      { href: '/super-admin/audit', label: 'Audit', icon: 'permissions', perm: 'audit.read', section: 'Access' },
      { href: '/super-admin/profile', label: 'Profile', icon: 'profile', section: 'Access' },
      { href: '/super-admin/security', label: 'Security', icon: 'privacy', section: 'Access' },
    ],
  },
  {
    id: 'admin',
    href: '/admin',
    label: 'Admin',
    eyebrow: 'Commerce',
    description: 'Merchandising, customers, supply, and marketing.',
    match: ['/admin'],
    icon: 'building',
    nav: [
      { href: '/admin', label: 'Overview', icon: 'overview', exact: true, perm: 'analytics.read', section: 'Commerce' },
      { href: '/admin/finance', label: 'Finance', icon: 'finance', perm: 'finance.read', section: 'Commerce' },
      { href: '/admin/products', label: 'Products', icon: 'products', perm: 'catalog.read', section: 'Commerce' },
      { href: '/admin/categories', label: 'Categories', icon: 'products', perm: 'catalog.read', section: 'Commerce' },
      { href: '/admin/collections', label: 'Collections', icon: 'products', perm: 'catalog.read', section: 'Commerce' },
      { href: '/admin/size-charts', label: 'Size charts', icon: 'products', perm: 'catalog.read', section: 'Commerce' },
      { href: '/admin/labels', label: 'Labels', icon: 'barcode', perm: 'inventory.read', section: 'Commerce' },
      { href: '/admin/inventory', label: 'Inventory', icon: 'inventory', perm: 'inventory.read', section: 'Commerce' },
      { href: '/admin/movements', label: 'Movements', icon: 'inventory', perm: 'inventory.read', section: 'Commerce' },
      { href: '/admin/stocktake', label: 'Stocktake', icon: 'inventory', perm: 'inventory.adjust', section: 'Commerce' },
      { href: '/admin/orders', label: 'Orders', icon: 'orders', perm: 'orders.read', section: 'Commerce' },
      { href: '/admin/pack', label: 'Pack', icon: 'pack', perm: 'orders.pack', section: 'Commerce' },
      { href: '/admin/customers', label: 'Customers', icon: 'customers', perm: 'customers.read', section: 'Commerce' },
      { href: '/admin/returns', label: 'Returns', icon: 'orders', perm: 'orders.read', section: 'Commerce' },
      { href: '/admin/refunds', label: 'Refunds', icon: 'orders', perm: 'orders.refund', section: 'Commerce' },
      { href: '/admin/reviews', label: 'Reviews', icon: 'products', perm: 'reviews.moderate', section: 'Commerce' },
      { href: '/admin/coupons', label: 'Coupons', icon: 'coupon', perm: 'marketing.write', section: 'Commerce' },
      { href: '/admin/checkout', label: 'Checkout', icon: 'checkout', perm: 'commerce.settings', section: 'Operations' },
      { href: '/admin/pos', label: 'POS', icon: 'pos', perm: 'pos.sale', section: 'Operations' },
      { href: '/admin/locations', label: 'Locations', icon: 'locations', perm: 'locations.read', section: 'Operations' },
      { href: '/admin/audit', label: 'Audit', icon: 'permissions', perm: 'audit.read', section: 'Operations' },
      { href: '/admin/health', label: 'Health', icon: 'overview', perm: 'analytics.read', section: 'Operations' },
      { href: '/admin/profile', label: 'Profile', icon: 'profile', section: 'Operations' },
      { href: '/admin/security', label: 'Security', icon: 'privacy', section: 'Operations' },
      { href: '/admin/suppliers', label: 'Suppliers', icon: 'suppliers', perm: 'procurement.write', section: 'Supply' },
      { href: '/admin/procurement', label: 'Procurement', icon: 'procurement', perm: 'procurement.write', section: 'Supply' },
      { href: '/admin/receive', label: 'Receive', icon: 'pack', perm: 'inventory.adjust', section: 'Supply' },
      { href: '/admin/marketing', label: 'Marketing', icon: 'marketing', perm: 'marketing.write', section: 'Growth' },
      { href: '/admin/whatsapp', label: 'WhatsApp', icon: 'whatsapp', perm: 'whatsapp.broadcast', section: 'Growth' },
    ],
  },
  {
    id: 'staff',
    href: '/staff',
    label: 'Staff',
    eyebrow: 'Shop floor',
    description: 'Till, stock, packing, and locations.',
    match: ['/staff'],
    icon: 'pos',
    nav: [
      { href: '/staff', label: 'Overview', icon: 'overview', exact: true, section: 'Shop floor' },
      { href: '/staff/pos', label: 'POS', icon: 'pos', perm: 'pos.sale', section: 'Shop floor' },
      { href: '/staff/orders', label: 'Orders', icon: 'orders', perm: 'pos.sale', section: 'Shop floor' },
      { href: '/staff/pack', label: 'Pack', icon: 'pack', perm: 'orders.pack', section: 'Shop floor' },
      { href: '/staff/returns', label: 'Returns', icon: 'orders', perm: 'orders.pack', section: 'Shop floor' },
      { href: '/staff/inventory', label: 'Inventory', icon: 'inventory', perm: 'inventory.read', section: 'Shop floor' },
      { href: '/staff/receive', label: 'Receive', icon: 'pack', perm: 'inventory.adjust', section: 'Shop floor' },
      { href: '/staff/movements', label: 'Movements', icon: 'inventory', perm: 'inventory.read', section: 'Shop floor' },
      { href: '/staff/stocktake', label: 'Stocktake', icon: 'inventory', perm: 'inventory.adjust', section: 'Shop floor' },
      { href: '/staff/labels', label: 'Labels', icon: 'barcode', perm: 'inventory.read', section: 'Shop floor' },
      { href: '/staff/locations', label: 'Locations', icon: 'locations', perm: 'locations.read', section: 'Shop floor' },
      { href: '/staff/profile', label: 'Profile', icon: 'profile', section: 'Shop floor' },
      { href: '/staff/security', label: 'Security', icon: 'privacy', section: 'Shop floor' },
    ],
  },
  {
    id: 'customer',
    href: '/user',
    label: 'Account',
    eyebrow: 'Customer',
    description: 'Orders, wishlist, profile, addresses, and privacy.',
    match: ['/user'],
    icon: 'profile',
    nav: [
      { href: '/user', label: 'Overview', icon: 'overview', exact: true, section: 'Account' },
      { href: '/user/orders', label: 'Orders', icon: 'orders', section: 'Account' },
      { href: '/user/wishlist', label: 'Wishlist', icon: 'wishlist', section: 'Account' },
      { href: '/user/profile', label: 'Profile', icon: 'profile', section: 'Account' },
      { href: '/user/addresses', label: 'Addresses', icon: 'locations', section: 'Account' },
      { href: '/user/privacy', label: 'Privacy', icon: 'privacy', section: 'Account' },
    ],
  },
];

export function workspaceById(id: WorkspaceId) {
  return WORKSPACES.find((w) => w.id === id)!;
}

export function workspaceFromPath(pathname: string) {
  return WORKSPACES.find((w) => w.match.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)));
}

export function canAccessWorkspace(me: Me | null | undefined, id: WorkspaceId) {
  if (!me) return false;
  return canAccessWorkspaceKeys(me.permissions, id);
}

export function homeWorkspace(me: Me | null | undefined): WorkspaceId {
  if (canAccessWorkspace(me, 'super-admin')) return 'super-admin';
  if (canAccessWorkspace(me, 'admin')) return 'admin';
  if (canAccessWorkspace(me, 'staff')) return 'staff';
  return 'customer';
}

export function accessibleWorkspaces(me: Me | null | undefined) {
  return WORKSPACES.filter((w) => canAccessWorkspace(me, w.id));
}

export function navActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
