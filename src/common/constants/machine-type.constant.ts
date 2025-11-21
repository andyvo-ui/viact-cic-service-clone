/**
 * Machine Type Constants
 * Mapping of machine type ID to name
 */
export const MACHINE_TYPE_MAP: Record<number, string> = {
  64: 'Tower Crane',
  65: 'Luffing Jib Crane',
  66: "Builder's Hoist",
  67: 'Crawler Crane',
  68: 'Spider Crane',
  69: 'Mobile Crane',
  70: 'Excavator',
  71: 'Excavator (Lifting Purpose)',
  72: 'Electric Forklift',
  73: 'Skid-Steer Loader',
  74: 'Crane Lorry',
  75: 'Aerial Working Platform',
  76: 'Manual Telescopic Platform',
  77: 'Air Compressor',
  78: 'Bar Bending Machine',
  79: 'Material Hoist',
  80: 'Drilling Machine',
  81: 'Electric Stacker',
  82: 'Forklift',
  83: 'Generator',
  84: 'Hoisting System',
  85: 'Hoisting Systems',
  86: 'Roof Derrick Crane',
  87: 'Scissor Platform',
  88: 'Sheet Pile Driver',
  89: 'Others',
  90: 'Aluminum Monorail',
  91: 'Double Track Monorail',
  92: 'Triple Track Monorail',
  93: 'Double Track Monorail with Electric',
  94: 'Chain Block',
  95: 'Electric Chain Block',
  96: 'Electric Chain Block with Electric Trolley',
  97: 'Davit',
  98: 'Electric Winch',
  99: 'Passenger Hoist',
  103: '1 Leg Chain Sling',
  104: '2 Leg Chain Sling',
  105: '4 Leg Chain Sling',
  106: 'Lashing Chain',
  107: 'Duplex Webbing Sling',
  108: 'Round Sling',
  109: 'Concrete Hopper',
  110: 'Cylinder Cage',
  111: 'Man Cage',
  112: 'Dangerous Goods Store',
  113: 'Hoisting Frame',
  114: 'Lifting Beam',
  115: 'Omega Anchor',
  116: 'Hoisting Bracket',
  117: 'Retractable Fall Arrestor',
  118: 'Eye Bracket',
  119: 'Bucket',
  120: 'Lifting Clamp',
  121: 'Lifting Clutch',
  122: 'Steel Hook',
  123: 'Shackle',
  124: 'Cable Drum Frame',
  125: 'Chain Swivel',
  126: 'Connecting Link',
  127: 'Container',
  128: 'Helmet Cage',
  129: 'Material Bin',
  130: 'Material Cage',
  131: 'Oil Barrel Cage',
  132: 'Water Bottle Cage',
  133: 'Water Tank',
  134: 'Rest Shelter',
  135: 'Loading Platform',
  136: 'Nylon Bag',
  137: 'Tie Down',
  138: 'Rope Net',
  139: 'Wire',
  140: 'Tools Cabinet',
  141: 'Steel Frame',
  142: 'Lifeline',
  143: 'Eye Bolt',
  145: 'Electric Drill',
  146: 'Grinder',
  147: 'Electric Impact Driver',
  148: 'Stationary Drilling Machine',
  149: 'Circular Saw',
  150: 'Circular Saw Bench',
  151: 'Electric Welding Machine',
  152: 'Other',
  153: 'Ladder',
  154: 'Straight Ladder',
  155: 'Portable Workbench',
  156: 'Martial Arts Inspired Chair',
  157: 'Access Ladder on Crane Boom',
  158: 'Other Ladder',
  159: 'Other Sling',
  160: 'Compactor',
  161: 'Loader',
  162: 'Bulldozer',
  163: 'Forklift Truck',
  164: 'Drilling Machine',
  165: 'Exploration Drill',
  166: 'Mobile Elevating Work Platform',
  167: 'Upright Standing Lifting Platform',
  168: 'Others (Load-Moving Machinery)',
  169: 'Dumper',
  170: 'Other Lifting Machinery',
  171: 'Hand-Cranked Lifting Platform',
  173: 'Cannon',
  174: 'Drilling Machine (Huge)',
  175: 'Crane Ship',
  176: 'Tyre-Mounted Hydraulic Telescopic Boom Crane',
  177: 'Truck',
  178: 'Gantry Crane',
  179: 'Locomotive',
  180: 'Rock Breaker',
  181: 'Blower',
  182: 'Dump Truck',
  184: 'Stone Clamping Machine',
};

/**
 * Get machine type name by ID
 * @param id Machine type ID
 * @returns Machine type name or 'Unknown' if not found
 */
export function getMachineTypeName(id: number): string {
  return MACHINE_TYPE_MAP[id] || 'Unknown';
}

/**
 * Get all machine type IDs
 * @returns Array of machine type IDs
 */
export function getAllMachineTypeIds(): number[] {
  return Object.keys(MACHINE_TYPE_MAP).map(Number);
}

/**
 * Get all machine type entries
 * @returns Array of {id, name} objects
 */
export function getAllMachineTypes(): Array<{ id: number; name: string }> {
  return Object.entries(MACHINE_TYPE_MAP).map(([id, name]) => ({
    id: Number(id),
    name,
  }));
}

/**
 * Check if machine type ID exists
 * @param id Machine type ID
 * @returns True if exists, false otherwise
 */
export function isValidMachineType(id: number): boolean {
  return id in MACHINE_TYPE_MAP;
}

/**
 * VIACT Machine Type Mapping
 * Mapping of machine type name to ID
 */
export const VIACT_MACHINE_TYPE_MAP: Record<string | number, number> = {
  camera: 152,
  11111: 11111,
};

/**
 * Get VIACT machine type ID by name
 * @param name Machine type name
 * @returns Machine type ID or 0 if not found
 */
export function getVIACTMachineTypeId(name: string | number): number {
  return VIACT_MACHINE_TYPE_MAP[name] || 0;
}
