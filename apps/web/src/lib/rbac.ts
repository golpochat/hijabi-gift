import { hasKey, principalWorkspace, workspaceHome } from '@hijabigift/utils';

export type Me = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role?: string;
  emailVerified?: boolean;
  marketingOptIn?: boolean;
  whatsappOptIn?: boolean;
  mfaEnabled?: boolean;
  mfaRequired?: boolean;
  mfaLocked?: boolean;
  roles?: { id: string; slug: string; name: string }[];
  permissions?: string[];
  addresses?: {
    id: string;
    label?: string | null;
    line1: string;
    line2?: string | null;
    city: string;
    county?: string | null;
    eircode?: string | null;
    isDefault?: boolean;
  }[];
};

export function hasPerm(me: Me | null | undefined, key: string) {
  return hasKey(me?.permissions, key);
}

export function hasAnyPerm(me: Me | null | undefined, keys: string[]) {
  return keys.some((key) => hasPerm(me, key));
}

export function isCommerceAdmin(me: Me | null | undefined) {
  return principalWorkspace(me?.permissions) === 'admin';
}

export function seesAllStaffSales(me: Me | null | undefined) {
  return hasPerm(me, 'dashboard.admin');
}

/** Map a shop-floor URL to the Admin equivalent. Query strings stay on the request. */
export function adminPathForStaffRoute(pathname: string) {
  if (pathname === '/staff/pos' || pathname.startsWith('/staff/pos/')) {
    return pathname.replace(/^\/staff\/pos/, '/admin/pos');
  }
  if (pathname === '/staff/pack') return '/admin/orders';
  if (pathname.startsWith('/staff/pack/')) return pathname.replace(/^\/staff\/pack/, '/admin/pack');
  if (pathname.startsWith('/staff/inventory')) return '/admin/inventory';
  if (pathname.startsWith('/staff/receive')) return '/admin/receive';
  if (pathname.startsWith('/staff/movements')) return '/admin/movements';
  if (pathname.startsWith('/staff/stocktake')) return '/admin/stocktake';
  if (pathname.startsWith('/staff/labels')) return '/admin/labels';
  if (pathname.startsWith('/staff/locations')) return '/admin/locations';
  if (pathname.startsWith('/staff/orders')) return '/admin/orders';
  if (pathname.startsWith('/staff/profile')) return '/admin/profile';
  if (pathname.startsWith('/staff/security')) return '/admin/security';
  return '/admin';
}

export function roleLabel(me: Me | null | undefined) {
  if (!me) return 'Guest';
  if (principalWorkspace(me.permissions) === 'super-admin') return 'Super admin';
  if (me.roles?.length) return me.roles.map((r) => r.name).join(', ');
  if (me.role === 'ADMIN') return 'Admin';
  if (me.role === 'STAFF') return 'Staff';
  return 'Customer';
}

export function initials(me: Me | null | undefined) {
  const source = me?.name?.trim() || me?.email || '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function homePath(me: Me) {
  return workspaceHome(principalWorkspace(me.permissions));
}

/** Guests and customer accounts may shop. Work consoles may not. */
export function canShop(me: Me | null | undefined) {
  if (!me) return true;
  return principalWorkspace(me.permissions) === 'customer';
}

export function safeNext(next: string | null) {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return null;
  const path = next.split('?')[0];
  if (
    path.startsWith('/super-admin') ||
    path.startsWith('/admin') ||
    path.startsWith('/staff') ||
    path.startsWith('/user') ||
    path.startsWith('/product/') ||
    path === '/checkout' ||
    path === '/cart'
  ) {
    return next;
  }
  return null;
}

export function loginContext(next: string | null) {
  const path = safeNext(next)?.split('?')[0] ?? '';
  if (path.startsWith('/super-admin')) {
    return {
      title: 'Sign in to Super admin',
      copy: 'Use your Hijabi Gift work email and password.',
      allowRegister: false,
    };
  }
  if (path.startsWith('/admin')) {
    return {
      title: 'Sign in to Admin',
      copy: 'Use your Hijabi Gift work email and password.',
      allowRegister: false,
    };
  }
  if (path.startsWith('/staff')) {
    return {
      title: 'Sign in to Staff',
      copy: 'Use your shop-floor email and password to open the till, orders, and inventory.',
      allowRegister: false,
    };
  }
  if (path === '/checkout' || path === '/cart') {
    return {
      title: 'Sign in',
      copy: 'Sign in to use a saved address at checkout. You can still pay as a guest from the cart.',
      allowRegister: true,
    };
  }
  return {
    title: 'Sign in',
    copy: 'Use the email and password for this Hijabi Gift account.',
    allowRegister: true,
  };
}

export function isWorkspacePath(pathname: string) {
  return (
    pathname.startsWith('/super-admin') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/staff') ||
    pathname.startsWith('/user')
  );
}

export function isAuthPath(pathname: string) {
  return pathname === '/account' || pathname === '/auth' || pathname.startsWith('/auth/');
}

export type AuthRoute = '/auth/login' | '/auth/register' | '/auth/forgot' | '/auth/reset' | '/auth/verify';

export function authHref(path: AuthRoute, next?: string | null, extra?: Record<string, string | undefined>) {
  const params = new URLSearchParams();
  const safe = safeNext(next ?? null);
  if (safe) params.set('next', safe);
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      if (value) params.set(key, value);
    }
  }
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}
