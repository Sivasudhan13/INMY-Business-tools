const ALL_BUSINESS_TYPES = [
  // Legacy / core aliases
  'restaurant',
  'medical',
  'retail',
  'grocery',
  'supermarket',
  'textile',
  'electronics',
  'hardware',
  'bakery',
  'jewellery',
  'salon',
  'car_service',
  'mobile_repair',
  'laundry',
  'gym',
  'tuition',
  'services',
  // Full 55 Business Categories
  'boutique',
  'computer_shop',
  'footwear',
  'cosmetics',
  'building_materials',
  'spare_parts',
  'stationery',
  'furniture',
  'sports_shop',
  'fast_food',
  'cafe',
  'juice_icecream',
  'catering',
  'meat_shop',
  'fish_shop',
  'fruits_veg',
  'milk_dairy',
  'medical_wholesale',
  'clinic',
  'dental_clinic',
  'diagnostic_lab',
  'optical_shop',
  'veterinary',
  'surgical_shop',
  'ac_fridge_service',
  'electrical_service',
  'plumbing_service',
  'water_purifier',
  'appliance_repair',
  'spa_massage',
  'photography',
  'printing_press',
  'tailoring',
  'pest_control',
  'school_college',
  'travel_agency',
  'vehicle_rental',
  'equipment_rental',
  'hotel_lodge',
  'interior_construction',
];

const NON_MEDICAL_TYPES = ALL_BUSINESS_TYPES.filter((t) => t !== 'medical');

const DEFAULT_RESTAURANT_CATEGORIES = ['Food', 'Beverages', 'Snacks', 'Meals', 'Desserts', 'Others'];

function getDefaultModulesForType(businessType) {
  if (businessType === 'medical') {
    return {
      restaurantBilling: false,
      restaurantInventory: false,
      menuManagement: false,
      medicalPos: true,
      medicineInventory: true,
      batchManagement: true,
      expiryManagement: true,
      crm: true,
      supplierManagement: true,
    };
  }
  return {
    restaurantBilling: true,
    restaurantInventory: true,
    menuManagement: true,
    medicalPos: false,
    medicineInventory: false,
    batchManagement: false,
    expiryManagement: false,
    crm: false,
    supplierManagement: false,
  };
}

module.exports = {
  ALL_BUSINESS_TYPES,
  NON_MEDICAL_TYPES,
  DEFAULT_RESTAURANT_CATEGORIES,
  getDefaultModulesForType,
};
