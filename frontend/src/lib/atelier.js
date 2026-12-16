// Made-to-measure workflow shared by the customer, tailor (Atelier) and admin screens.
// Mirrors backend/routes/customOrders.js.

export const STAGES = [
  { key: 'pending', label: 'Received', customer: 'Order received', owner: 'admin', hint: 'Review measurements and price, then confirm.' },
  { key: 'confirmed', label: 'Confirmed', customer: 'Confirmed', owner: 'admin', hint: 'Assign a tailor and set a due date.' },
  { key: 'assigned', label: 'Assigned', customer: 'With your tailor', owner: 'tailor', hint: 'Waiting for the tailor to start.' },
  { key: 'cutting', label: 'Cutting', customer: 'Cutting the fabric', owner: 'tailor' },
  { key: 'stitching', label: 'Stitching', customer: 'Stitching', owner: 'tailor' },
  { key: 'finishing', label: 'Finishing', customer: 'Finishing touches', owner: 'tailor' },
  { key: 'quality_check', label: 'Quality check', customer: 'Quality check', owner: 'admin', hint: 'Inspect, then mark ready to ship or send back for rework.' },
  { key: 'ready_to_ship', label: 'Ready to ship', customer: 'Packed and ready', owner: 'admin', hint: 'Add the carrier and tracking number, then mark shipped.' },
  { key: 'shipped', label: 'Shipped', customer: 'On its way', owner: 'admin' },
  { key: 'delivered', label: 'Delivered', customer: 'Delivered', owner: 'admin' }
];

export const CANCELLED = { key: 'cancelled', label: 'Cancelled', customer: 'Cancelled', owner: 'admin' };

export const stageIndex = (status) => STAGES.findIndex(s => s.key === status);

export const stageOf = (status) => STAGES.find(s => s.key === status) || (status === 'cancelled' ? CANCELLED : { key: status, label: status, customer: status });

// What the tailor's single big button does at each stage
export const TAILOR_NEXT = {
  assigned: { to: 'cutting', action: 'Start cutting' },
  cutting: { to: 'stitching', action: 'Cutting done — start stitching' },
  stitching: { to: 'finishing', action: 'Stitching done — start finishing' },
  finishing: { to: 'quality_check', action: 'Finished — send photos for quality check' }
};

// Tailor-side measurement labels (Dari/Pashto tailoring terms the customer form uses)
export const MEASUREMENT_FIELDS = [
  { key: 'qad_height', label: 'Kameez length (Qad)', required: true },
  { key: 'baghal_chest', label: 'Chest (Baghal)', required: true },
  { key: 'shanah_shoulder', label: 'Shoulder (Shanah)', required: true },
  { key: 'yakhan_collar', label: 'Collar (Yakhan)' },
  { key: 'asteen_sleeve', label: 'Sleeve (Asteen)', required: true },
  { key: 'qad_tunban_salwar_height', label: 'Shalwar length (Tunban)' },
  { key: 'daman_bottom', label: 'Hem width (Daman)' }
];

export const humanize = (value) => String(value || '').replace(/_/g, ' ');

export const daysUntil = (date) => {
  if (!date) return null;
  const due = new Date(date);
  const today = new Date();
  due.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  return Math.round((due - today) / 86400000);
};
