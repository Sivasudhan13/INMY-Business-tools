import { BUSINESS_CATALOG_55, COLOR_CLASSES } from './businessCatalog55';

const generatedConfigs = {};
for (const b of BUSINESS_CATALOG_55) {
  if (b.key === 'restaurant' || b.key === 'medical') continue;
  const cls = COLOR_CLASSES[b.color] || COLOR_CLASSES.indigo;
  generatedConfigs[b.key] = {
    key: b.key,
    name: b.name,
    portalTitle: `INMY ${b.name}`,
    basePath: `/${b.key}`,
    itemLabel: b.showCustomService ? 'Service / Item' : 'Product',
    catalogLabel: 'Catalog & Categories',
    specialFeature: b.specialFeature,
    activeNav: cls.activeNav,
    primaryBtn: cls.primaryBtn,
    accentText: cls.accentText,
    showBarcode: !!b.showBarcode,
    showMrp: !!b.showMrp,
    showGst: !!b.showGst,
    showWarranty: !!b.showWarranty,
    showSizeColor: !!b.showSizeColor,
    showImeiWarranty: !!b.showImeiWarranty,
    showJewelleryWeight: !!b.showJewelleryWeight,
    showWholesalePrice: !!b.showWholesalePrice,
    showCustomService: !!b.showCustomService,
    showBatchExpiry: !!b.showBatchExpiry,
    defaultUnit: b.defaultUnit || 'pcs',
    units: b.units || ['pcs', 'pack', 'service'],
  };
}

export const STORE_CONFIG = {
  ...generatedConfigs,
  retail: {
    key: 'retail',
    name: 'Retail Shop',
    portalTitle: 'INMY Partner Retail Shop',
    basePath: '/retail',
    itemLabel: 'Product',
    catalogLabel: 'Products & Categories',
    specialFeature: 'Barcode + Stock',
    activeNav: 'bg-indigo-600 text-white shadow-sm',
    primaryBtn: 'bg-indigo-600 hover:bg-indigo-700 text-white',
    accentText: 'text-indigo-600',
    showBarcode: true,
    showMrp: true,
    showGst: true,
    showWarranty: false,
    defaultUnit: 'pcs',
    units: ['pcs', 'pack', 'box', 'kg', 'g', 'L', 'ml'],
  },
  services: {
    key: 'services',
    name: 'Services & Repair',
    portalTitle: 'INMY Partner Services',
    basePath: '/services',
    itemLabel: 'Service / Part',
    catalogLabel: 'Services & Categories',
    specialFeature: 'Custom Service Billing',
    activeNav: 'bg-violet-600 text-white shadow-sm',
    primaryBtn: 'bg-violet-600 hover:bg-violet-700 text-white',
    accentText: 'text-violet-600',
    showBarcode: false,
    showMrp: true,
    showGst: true,
    showWarranty: true,
    showCustomService: true,
    defaultUnit: 'service',
    units: ['service', 'visit', 'hour', 'pcs'],
  },
};
