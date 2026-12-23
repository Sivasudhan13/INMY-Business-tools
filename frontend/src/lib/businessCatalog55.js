export const BUSINESS_GROUPS = [
  { key: 'all', label: 'All Portals (55)' },
  { key: 'retail_shopping', label: 'Retail & Shopping (15)' },
  { key: 'food_restaurant', label: 'Food & Restaurant (10)' },
  { key: 'medical_healthcare', label: 'Medical & Healthcare (8)' },
  { key: 'repair_maintenance', label: 'Repair & Maintenance (7)' },
  { key: 'personal_services', label: 'Personal Services (8)' },
  { key: 'education_booking', label: 'Education & Booking (7)' },
];

export const BUSINESS_CATALOG_55 = [
  // 1. Retail & Shopping Businesses (1-15)
  { key: 'grocery', name: 'Grocery / Kirana Store', group: 'retail_shopping', specialFeature: 'Barcode + Stock', color: 'emerald', units: ['kg', '500g', '250g', 'L', 'pcs', 'pack'], defaultUnit: 'kg', showBarcode: true, showMrp: true },
  { key: 'supermarket', name: 'Supermarket / Hypermarket', group: 'retail_shopping', specialFeature: 'POS + Multi-counter', color: 'emerald', units: ['pcs', 'pack', 'kg', 'L', 'box'], defaultUnit: 'pcs', showBarcode: true, showMrp: true, showGst: true },
  { key: 'textile', name: 'Textile / Garments Shop', group: 'retail_shopping', specialFeature: 'Size + Color', color: 'rose', units: ['pcs', 'set', 'meter', 'pair'], defaultUnit: 'pcs', showBarcode: true, showMrp: true, showGst: true, showSizeColor: true },
  { key: 'boutique', name: 'Boutique / Fashion Store', group: 'retail_shopping', specialFeature: 'Custom Orders', color: 'pink', units: ['pcs', 'set', 'order'], defaultUnit: 'pcs', showSizeColor: true, showCustomService: true },
  { key: 'electronics', name: 'Mobile & Electronics Shop', group: 'retail_shopping', specialFeature: 'IMEI + Warranty', color: 'sky', units: ['pcs', 'box', 'set'], defaultUnit: 'pcs', showBarcode: true, showMrp: true, showGst: true, showWarranty: true, showImeiWarranty: true },
  { key: 'computer_shop', name: 'Computer & Laptop Shop', group: 'retail_shopping', specialFeature: 'Serial Number', color: 'blue', units: ['pcs', 'set', 'box'], defaultUnit: 'pcs', showBarcode: true, showGst: true, showWarranty: true, showImeiWarranty: true },
  { key: 'jewellery', name: 'Jewellery / Gold Shop', group: 'retail_shopping', specialFeature: 'Weight + Purity', color: 'amber', units: ['g', 'mg', 'pcs', 'pair'], defaultUnit: 'g', showBarcode: true, showGst: true, showJewelleryWeight: true },
  { key: 'footwear', name: 'Footwear / Shoe Shop', group: 'retail_shopping', specialFeature: 'Size Variants', color: 'indigo', units: ['pair', 'box', 'pcs'], defaultUnit: 'pair', showBarcode: true, showMrp: true, showSizeColor: true },
  { key: 'cosmetics', name: 'Cosmetics & Beauty Products', group: 'retail_shopping', specialFeature: 'Batch + Expiry', color: 'pink', units: ['pcs', 'pack', 'ml', 'g'], defaultUnit: 'pcs', showBarcode: true, showMrp: true, showBatchExpiry: true },
  { key: 'hardware', name: 'Hardware & Electrical Shop', group: 'retail_shopping', specialFeature: 'Unit Conversion', color: 'slate', units: ['pcs', 'box', 'kg', 'meter', 'bundle'], defaultUnit: 'pcs', showBarcode: true, showGst: true, showWholesalePrice: true },
  { key: 'building_materials', name: 'Building Materials Shop', group: 'retail_shopping', specialFeature: 'Bulk + Delivery', color: 'slate', units: ['bag', 'ton', 'sqft', 'cft', 'pcs'], defaultUnit: 'bag', showGst: true, showWholesalePrice: true },
  { key: 'spare_parts', name: 'Automobile Spare Parts', group: 'retail_shopping', specialFeature: 'Vehicle Compatibility', color: 'blue', units: ['pcs', 'set', 'L', 'box'], defaultUnit: 'pcs', showBarcode: true, showGst: true, showVehicleJobCard: true },
  { key: 'stationery', name: 'Stationery & Book Shop', group: 'retail_shopping', specialFeature: 'SKU + Barcode', color: 'indigo', units: ['pcs', 'pack', 'dozen', 'box'], defaultUnit: 'pcs', showBarcode: true, showMrp: true },
  { key: 'furniture', name: 'Furniture Shop', group: 'retail_shopping', specialFeature: 'Delivery + Assembly', color: 'amber', units: ['pcs', 'set', 'pair'], defaultUnit: 'pcs', showGst: true, showCustomService: true },
  { key: 'sports_shop', name: 'Sports & Fitness Equipment', group: 'retail_shopping', specialFeature: 'Variants + Inventory', color: 'emerald', units: ['pcs', 'pair', 'set', 'kg'], defaultUnit: 'pcs', showBarcode: true, showSizeColor: true },

  // 2. Food & Restaurant Businesses (16-25)
  { key: 'restaurant', name: 'Restaurant / Hotel', group: 'food_restaurant', specialFeature: 'KOT + Table', color: 'orange', loginPath: '/partner/restaurant/login' },
  { key: 'fast_food', name: 'Fast Food / Food Stall', group: 'food_restaurant', specialFeature: 'Quick POS', color: 'orange', units: ['plate', 'pcs', 'pack', 'combo'], defaultUnit: 'plate' },
  { key: 'bakery', name: 'Bakery & Sweets Shop', group: 'food_restaurant', specialFeature: 'Production + Wastage', color: 'amber', units: ['pcs', 'kg', '500g', 'box', 'pack'], defaultUnit: 'pcs', showBarcode: true },
  { key: 'cafe', name: 'Cafe / Coffee Shop', group: 'food_restaurant', specialFeature: 'Table + Menu', color: 'amber', units: ['cup', 'glass', 'plate', 'pcs'], defaultUnit: 'cup' },
  { key: 'juice_icecream', name: 'Juice & Ice Cream Shop', group: 'food_restaurant', specialFeature: 'Recipe + Ingredients', color: 'pink', units: ['glass', 'cup', 'scoop', 'pcs'], defaultUnit: 'glass' },
  { key: 'catering', name: 'Catering Services', group: 'food_restaurant', specialFeature: 'Event Orders', color: 'orange', units: ['plate', 'event', 'kg', 'order'], defaultUnit: 'plate', showCustomService: true },
  { key: 'meat_shop', name: 'Meat & Chicken Shop', group: 'food_restaurant', specialFeature: 'Weight Billing', color: 'rose', units: ['kg', '500g', '250g', 'pcs'], defaultUnit: 'kg' },
  { key: 'fish_shop', name: 'Fish & Seafood Shop', group: 'food_restaurant', specialFeature: 'Fresh Stock', color: 'sky', units: ['kg', '500g', '250g', 'pcs'], defaultUnit: 'kg' },
  { key: 'fruits_veg', name: 'Fruits & Vegetables Shop', group: 'food_restaurant', specialFeature: 'Weight + Wastage', color: 'emerald', units: ['kg', '500g', '250g', 'dozen', 'pcs'], defaultUnit: 'kg' },
  { key: 'milk_dairy', name: 'Milk & Dairy Shop', group: 'food_restaurant', specialFeature: 'Daily Delivery', color: 'sky', units: ['L', '500ml', 'kg', 'pack', 'pcs'], defaultUnit: 'L', showBatchExpiry: true },

  // 3. Medical & Healthcare Businesses (26-33)
  { key: 'medical', name: 'Medical Store / Pharmacy', group: 'medical_healthcare', specialFeature: 'Batch + Expiry', color: 'teal', loginPath: '/partner/pharmacy/login' },
  { key: 'medical_wholesale', name: 'Medical Wholesale / Distributor', group: 'medical_healthcare', specialFeature: 'Dealer + Credit', color: 'teal', units: ['box', 'strip', 'pack', 'bottle'], defaultUnit: 'box', showGst: true, showBatchExpiry: true, showWholesalePrice: true },
  { key: 'clinic', name: 'Clinic / Hospital', group: 'medical_healthcare', specialFeature: 'Patient + Appointment', color: 'teal', units: ['visit', 'consultation', 'test'], defaultUnit: 'visit', showCustomService: true },
  { key: 'dental_clinic', name: 'Dental Clinic', group: 'medical_healthcare', specialFeature: 'Treatment Billing', color: 'cyan', units: ['treatment', 'visit', 'session'], defaultUnit: 'treatment', showCustomService: true },
  { key: 'diagnostic_lab', name: 'Diagnostic Lab / Scan Centre', group: 'medical_healthcare', specialFeature: 'Test + Report', color: 'sky', units: ['test', 'scan', 'package'], defaultUnit: 'test', showCustomService: true },
  { key: 'optical_shop', name: 'Optical / Eye Glass Shop', group: 'medical_healthcare', specialFeature: 'Lens Prescription', color: 'indigo', units: ['pcs', 'pair', 'box'], defaultUnit: 'pcs', showCustomService: true, showWarranty: true },
  { key: 'veterinary', name: 'Veterinary Clinic', group: 'medical_healthcare', specialFeature: 'Pet Records', color: 'emerald', units: ['visit', 'dose', 'pack'], defaultUnit: 'visit', showCustomService: true },
  { key: 'surgical_shop', name: 'Surgical & Medical Equipment', group: 'medical_healthcare', specialFeature: 'Batch + Inventory', color: 'teal', units: ['pcs', 'box', 'kit', 'pack'], defaultUnit: 'pcs', showBarcode: true, showGst: true, showBatchExpiry: true },

  // 4. Repair & Maintenance Businesses (34-40)
  { key: 'mobile_repair', name: 'Mobile / Laptop Repair Centre', group: 'repair_maintenance', specialFeature: 'Repair Job Card', color: 'cyan', units: ['job', 'service', 'pcs'], defaultUnit: 'job', showCustomService: true, showImeiWarranty: true, showWarranty: true },
  { key: 'car_service', name: 'Car / Bike Service Centre', group: 'repair_maintenance', specialFeature: 'Vehicle + Job Card', color: 'blue', units: ['job', 'service', 'L', 'pcs'], defaultUnit: 'job', showCustomService: true, showVehicleJobCard: true },
  { key: 'ac_fridge_service', name: 'AC & Refrigerator Service', group: 'repair_maintenance', specialFeature: 'Technician + AMC', color: 'sky', units: ['service', 'amc', 'job', 'pcs'], defaultUnit: 'service', showCustomService: true },
  { key: 'electrical_service', name: 'Electrical Service', group: 'repair_maintenance', specialFeature: 'Service Orders', color: 'amber', units: ['service', 'hour', 'job', 'pcs'], defaultUnit: 'service', showCustomService: true },
  { key: 'plumbing_service', name: 'Plumbing Service', group: 'repair_maintenance', specialFeature: 'Labour + Material', color: 'blue', units: ['service', 'hour', 'job', 'pcs'], defaultUnit: 'service', showCustomService: true },
  { key: 'water_purifier', name: 'Water Purifier Service Centre', group: 'repair_maintenance', specialFeature: 'AMC + Filter', color: 'cyan', units: ['service', 'amc', 'filter', 'pcs'], defaultUnit: 'service', showCustomService: true },
  { key: 'appliance_repair', name: 'Home Appliance Repair', group: 'repair_maintenance', specialFeature: 'Warranty + Repair', color: 'violet', units: ['job', 'service', 'pcs'], defaultUnit: 'job', showCustomService: true, showWarranty: true },

  // 5. Personal & Professional Services (41-48)
  { key: 'salon', name: 'Salon / Beauty Parlour', group: 'personal_services', specialFeature: 'Appointment + Commission', color: 'pink', units: ['service', 'session', 'package', 'pcs'], defaultUnit: 'service', showCustomService: true },
  { key: 'spa_massage', name: 'Spa / Massage Centre', group: 'personal_services', specialFeature: 'Packages + Booking', color: 'rose', units: ['session', 'package', 'hour'], defaultUnit: 'session', showCustomService: true },
  { key: 'gym', name: 'Gym / Fitness Centre', group: 'personal_services', specialFeature: 'Membership + Renewal', color: 'rose', units: ['month', 'quarter', 'year', 'session'], defaultUnit: 'month', showCustomService: true },
  { key: 'laundry', name: 'Laundry / Dry Cleaning', group: 'personal_services', specialFeature: 'Order Tracking', color: 'sky', units: ['pcs', 'kg', 'pair', 'set'], defaultUnit: 'pcs', showCustomService: true },
  { key: 'photography', name: 'Photography / Videography', group: 'personal_services', specialFeature: 'Event + Advance', color: 'violet', units: ['package', 'event', 'day', 'pcs'], defaultUnit: 'package', showCustomService: true },
  { key: 'printing_press', name: 'Printing Press / Xerox Shop', group: 'personal_services', specialFeature: 'Page + Print Cost', color: 'slate', units: ['page', 'copy', 'box', 'job'], defaultUnit: 'page', showCustomService: true },
  { key: 'tailoring', name: 'Tailoring / Stitching Centre', group: 'personal_services', specialFeature: 'Measurement + Delivery', color: 'pink', units: ['garment', 'order', 'meter'], defaultUnit: 'garment', showCustomService: true },
  { key: 'pest_control', name: 'Pest Control Services', group: 'personal_services', specialFeature: 'Service Schedule', color: 'emerald', units: ['service', 'sqft', 'amc'], defaultUnit: 'service', showCustomService: true },

  // 6. Education, Booking & Business Services (49-55)
  { key: 'tuition', name: 'Tuition / Coaching Centre', group: 'education_booking', specialFeature: 'Student + Fees', color: 'violet', units: ['month', 'term', 'course', 'book'], defaultUnit: 'month', showCustomService: true },
  { key: 'school_college', name: 'School / College Fee Mgmt', group: 'education_booking', specialFeature: 'Fee Management', color: 'indigo', units: ['term', 'year', 'month', 'fee'], defaultUnit: 'term', showCustomService: true },
  { key: 'travel_agency', name: 'Travel Agency / Tour Operator', group: 'education_booking', specialFeature: 'Tour Booking', color: 'sky', units: ['package', 'ticket', 'person', 'trip'], defaultUnit: 'package', showCustomService: true },
  { key: 'vehicle_rental', name: 'Car / Bike Rental', group: 'education_booking', specialFeature: 'Booking + Deposit', color: 'blue', units: ['day', 'hour', 'km', 'trip'], defaultUnit: 'day', showCustomService: true },
  { key: 'equipment_rental', name: 'Equipment / Machinery Rental', group: 'education_booking', specialFeature: 'Rental Duration', color: 'amber', units: ['day', 'hour', 'week', 'month'], defaultUnit: 'day', showCustomService: true },
  { key: 'hotel_lodge', name: 'Hotel / Lodge / Room Booking', group: 'education_booking', specialFeature: 'Room + Check-in', color: 'orange', units: ['night', 'room', 'day', 'hour'], defaultUnit: 'night', showCustomService: true },
  { key: 'interior_construction', name: 'Interior Design / Contractor', group: 'education_booking', specialFeature: 'Project + Milestone', color: 'slate', units: ['sqft', 'project', 'milestone', 'day'], defaultUnit: 'sqft', showCustomService: true },
];

export const COLOR_CLASSES = {
  emerald: { activeNav: 'bg-emerald-600 text-white shadow-sm', primaryBtn: 'bg-emerald-600 hover:bg-emerald-700 text-white', accentText: 'text-emerald-600', badgeBg: 'bg-emerald-600', focusBorder: 'focus:border-emerald-600' },
  orange: { activeNav: 'bg-orange-600 text-white shadow-sm', primaryBtn: 'bg-orange-600 hover:bg-orange-700 text-white', accentText: 'text-orange-600', badgeBg: 'bg-orange-600', focusBorder: 'focus:border-orange-600' },
  teal: { activeNav: 'bg-teal-600 text-white shadow-sm', primaryBtn: 'bg-teal-600 hover:bg-teal-700 text-white', accentText: 'text-teal-600', badgeBg: 'bg-teal-600', focusBorder: 'focus:border-teal-600' },
  indigo: { activeNav: 'bg-indigo-600 text-white shadow-sm', primaryBtn: 'bg-indigo-600 hover:bg-indigo-700 text-white', accentText: 'text-indigo-600', badgeBg: 'bg-indigo-600', focusBorder: 'focus:border-indigo-600' },
  rose: { activeNav: 'bg-rose-600 text-white shadow-sm', primaryBtn: 'bg-rose-600 hover:bg-rose-700 text-white', accentText: 'text-rose-600', badgeBg: 'bg-rose-600', focusBorder: 'focus:border-rose-600' },
  pink: { activeNav: 'bg-pink-600 text-white shadow-sm', primaryBtn: 'bg-pink-600 hover:bg-pink-700 text-white', accentText: 'text-pink-600', badgeBg: 'bg-pink-600', focusBorder: 'focus:border-pink-600' },
  sky: { activeNav: 'bg-sky-600 text-white shadow-sm', primaryBtn: 'bg-sky-600 hover:bg-sky-700 text-white', accentText: 'text-sky-600', badgeBg: 'bg-sky-600', focusBorder: 'focus:border-sky-600' },
  blue: { activeNav: 'bg-blue-700 text-white shadow-sm', primaryBtn: 'bg-blue-700 hover:bg-blue-800 text-white', accentText: 'text-blue-700', badgeBg: 'bg-blue-700', focusBorder: 'focus:border-blue-700' },
  amber: { activeNav: 'bg-amber-600 text-white shadow-sm', primaryBtn: 'bg-amber-600 hover:bg-amber-700 text-white', accentText: 'text-amber-600', badgeBg: 'bg-amber-600', focusBorder: 'focus:border-amber-600' },
  slate: { activeNav: 'bg-slate-800 text-white shadow-sm', primaryBtn: 'bg-slate-800 hover:bg-slate-900 text-white', accentText: 'text-slate-800', badgeBg: 'bg-slate-800', focusBorder: 'focus:border-slate-800' },
  cyan: { activeNav: 'bg-cyan-700 text-white shadow-sm', primaryBtn: 'bg-cyan-700 hover:bg-cyan-800 text-white', accentText: 'text-cyan-700', badgeBg: 'bg-cyan-700', focusBorder: 'focus:border-cyan-700' },
  violet: { activeNav: 'bg-violet-600 text-white shadow-sm', primaryBtn: 'bg-violet-600 hover:bg-violet-700 text-white', accentText: 'text-violet-600', badgeBg: 'bg-violet-600', focusBorder: 'focus:border-violet-600' },
};
