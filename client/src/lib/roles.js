// Per-role experience: navigation order, accent and copy
export const ROLES = {
  ADMIN: { label: 'Administrator', short: 'Admin', color: '#db2777', tagline: 'Full network overview, users and audit.',
    main: ['/', '/batches', '/shipments', '/trace', '/quality', '/defects', '/analytics'] },
  PRODUCTION_MANAGER: { label: 'Production Manager', short: 'Production', color: '#7c3aed', tagline: 'Create batches and get them released for shipping.',
    main: ['/', '/products', '/batches', '/shipments', '/trace'] },
  WAREHOUSE_MANAGER: { label: 'Warehouse Manager', short: 'Warehouse', color: '#2563eb', tagline: 'Receive, store and dispatch stock at your site.',
    main: ['/', '/scan', '/shipments', '/batches', '/trace'] },
  DISTRIBUTOR: { label: 'Distributor', short: 'Distributor', color: '#0891b2', tagline: 'Receive incoming batches and distribute onward.',
    main: ['/', '/scan', '/shipments', '/batches', '/trace'] },
  QUALITY_INSPECTOR: { label: 'Quality Inspector', short: 'Quality', color: '#059669', tagline: 'Inspect batches, manage holds, defects and recalls.',
    main: ['/', '/quality', '/defects', '/batches', '/trace'] },
};

export const PAGES = {
  '/': 'Overview', '/products': 'Products', '/batches': 'Batches', '/shipments': 'Shipments', '/trace': 'Trace',
  '/quality': 'Quality', '/defects': 'Recalls', '/reports': 'Reports', '/analytics': 'Analytics', '/scan': 'Scan', '/locations': 'Locations',
  '/users': 'Users & roles', '/audit': 'Audit logs', '/settings': 'Settings',
};
