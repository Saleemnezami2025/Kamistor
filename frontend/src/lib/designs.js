// Shared by the tailor's "My designs" screen, the admin review and the Custom Made page.

export const DESIGN_STYLES = [
  ['shalwar_kameez', 'Shalwar kameez'],
  ['perahan_tunban', 'Perahan tunban'],
  ['kurta', 'Kurta'],
  ['waistcoat', 'Waistcoat'],
  ['sherwani', 'Sherwani'],
  ['kameez', 'Kameez only'],
  ['frock', 'Frock'],
  ['anarkali', 'Anarkali'],
  ['lehenga', 'Lehenga'],
  ['gharara', 'Gharara'],
  ['abaya', 'Abaya'],
  ['kids_shalwar_kameez', 'Kids shalwar kameez'],
  ['kids_frock', 'Kids frock'],
  ['other', 'Other'],
];
export const styleLabel = (key) => DESIGN_STYLES.find(([k]) => k === key)?.[1] || String(key || '').replace(/_/g, ' ');

export const FABRIC_SUGGESTIONS = [
  'Cotton', 'Lawn', 'Linen', 'Silk', 'Cotton silk', 'Khaddar', 'Wash & wear', 'Jamawar',
  'Karandi', 'Boski', 'Chiffon', 'Georgette', 'Velvet', 'Organza', 'Raw silk', 'Marina'
];

export const COLOR_PRESETS = [
  { name: 'White', hex: '#FFFFFF' }, { name: 'Off white', hex: '#F4EFE6' }, { name: 'Cream', hex: '#FFFDD0' },
  { name: 'Beige', hex: '#E8DCC4' }, { name: 'Black', hex: '#111111' }, { name: 'Charcoal', hex: '#36454F' },
  { name: 'Grey', hex: '#808080' }, { name: 'Navy blue', hex: '#1F2A44' }, { name: 'Royal blue', hex: '#4169E1' },
  { name: 'Sky blue', hex: '#87CEEB' }, { name: 'Bottle green', hex: '#0B4F3C' }, { name: 'Olive', hex: '#6B6B2A' },
  { name: 'Maroon', hex: '#800000' }, { name: 'Burgundy', hex: '#6D1A36' }, { name: 'Brown', hex: '#6F4E37' },
  { name: 'Mustard', hex: '#D4A017' }, { name: 'Gold', hex: '#C9A253' }, { name: 'Pink', hex: '#F4A6C1' },
  { name: 'Magenta', hex: '#C2185B' }, { name: 'Peach', hex: '#FFCBA4' }, { name: 'Lilac', hex: '#C8A2C8' },
];

// Colours the Custom Made page offers for Kamistor's own garments when none are listed
export const DEFAULT_COLORS = [
  { name: 'White', hex: '#FFFFFF' }, { name: 'Cream', hex: '#FFFDD0' }, { name: 'Black', hex: '#000000' },
  { name: 'Navy Blue', hex: '#000080' }, { name: 'Royal Blue', hex: '#4169E1' }, { name: 'Sky Blue', hex: '#87CEEB' },
  { name: 'Maroon', hex: '#800000' }, { name: 'Dark Green', hex: '#006400' }, { name: 'Brown', hex: '#8B4513' },
  { name: 'Grey', hex: '#808080' }, { name: 'Beige', hex: '#F5F5DC' }, { name: 'Gold', hex: '#FFD700' },
];

// The invisible marks around it keep "$40.00" in this order inside right-to-left text (Dari, Pashto, Urdu)
export const money = (n) => `⁦$${(Number(n) || 0).toFixed(2)}⁩`;

export const designStatus = (d) => {
  if (d.approval_status === 'pending') return { label: 'Waiting for review', tone: 'amber' };
  if (d.approval_status === 'rejected') return { label: 'Changes needed', tone: 'rose' };
  if (!d.is_active) return { label: 'Paused', tone: 'grey' };
  return { label: 'Live in the shop', tone: 'green' };
};
