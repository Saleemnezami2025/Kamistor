import axios from 'axios';

// In development the API runs on its own port; the built site is served by the API server itself
export const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000/api' : '/api');
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '');

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Helper function to normalize image URLs
// Converts relative URLs to absolute backend URLs
export const normalizeImageUrl = (url) => {
  if (!url) return url;
  
  // If already an absolute URL (http/https), return as-is
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  
  // If relative URL starting with /uploads, convert to absolute backend URL
  if (url.startsWith('/uploads/')) {
    return `${BACKEND_URL}${url}`;
  }
  
  // If relative URL without leading slash, add it
  if (url.startsWith('uploads/')) {
    return `${BACKEND_URL}/${url}`;
  }
  
  // Return as-is if it doesn't match any pattern
  return url;
};

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  // Don't set Content-Type for FormData - let axios set it automatically with boundary
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }
  return config;
});

// Handle 401 errors gracefully to prevent infinite loops
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Clear invalid token
      localStorage.removeItem('token');
      // Don't redirect automatically - let components handle it
    }
    return Promise.reject(error);
  }
);

// Auth
export const auth = {
  login: async (data) => {
    const response = await api.post('/auth/login', data);
    if (response.data.token) {
      localStorage.setItem('token', response.data.token);
    }
    return response.data;
  },
  register: async (data) => {
    const response = await api.post('/auth/register', data);
    if (response.data.token) {
      localStorage.setItem('token', response.data.token);
    }
    return response.data;
  },
  // A fresh token for a signed-in person (partner apps call this when they open, so they stay signed in)
  refresh: async () => {
    const response = await api.post('/auth/refresh');
    if (response.data.token) localStorage.setItem('token', response.data.token);
    return response.data;
  },
  // Second step for accounts with two-step sign-in
  loginMfa: async (mfaToken, code) => {
    const response = await api.post('/auth/login/mfa', { mfa_token: mfaToken, code });
    if (response.data.token) localStorage.setItem('token', response.data.token);
    return response.data;
  },
  // "Continue with Google": client_id is null until GOOGLE_CLIENT_ID is set on the server
  googleConfig: async () => (await api.get('/auth/google/config')).data,
  google: async (credential) => {
    const response = await api.post('/auth/google', { credential });
    if (response.data.token) localStorage.setItem('token', response.data.token);
    return response.data;
  },
  forgotPassword: async (email) => (await api.post('/auth/forgot-password', { email })).data,
  resetPassword: async (token, password) => (await api.post('/auth/reset-password', { token, password })).data,
  changePassword: async (currentPassword, newPassword) => {
    const response = await api.put('/auth/me/password', { current_password: currentPassword, new_password: newPassword });
    if (response.data.token) localStorage.setItem('token', response.data.token);
    return response.data;
  },
  twoFactor: {
    status: async () => (await api.get('/auth/2fa')).data,
    setup: async () => (await api.post('/auth/2fa/setup')).data,
    enable: async (code) => (await api.post('/auth/2fa/enable', { code })).data,
    disable: async (code) => (await api.post('/auth/2fa/disable', { code })).data
  },
  me: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  },
  updateMe: async (data) => {
    const response = await api.put('/auth/me', data);
    return response.data;
  },
  listUsers: async () => {
    const response = await api.get('/auth/users');
    return response.data;
  },
  updateUser: async (id, data) => (await api.put(`/auth/users/${id}`, data)).data,
  logout: () => {
    localStorage.removeItem('token');
    window.location.href = '/';
  }
};

// Products
export const products = {
  list: async (scope) => {
    const response = await api.get('/products', { params: scope ? { scope } : {} });
    return response.data;
  },
  mine: async () => (await api.get('/products/mine')).data,
  review: async (id, status, note) => (await api.put(`/products/${id}/review`, { status, note })).data,
  get: async (id) => {
    const response = await api.get(`/products/${id}`);
    return response.data;
  },
  filter: async (filters) => {
    const response = await api.post('/products/filter', filters);
    return response.data;
  },
  create: async (data) => {
    // If data is FormData, axios will handle it automatically (headers set in interceptor)
    const response = await api.post('/products', data);
    return response.data;
  },
  update: async (id, data) => {
    // If data is FormData, axios will handle it automatically (headers set in interceptor)
    const response = await api.put(`/products/${id}`, data);
    return response.data;
  },
  delete: async (id) => {
    const response = await api.delete(`/products/${id}`);
    return response.data;
  }
};

// Orders
// Each order has a private key that only this browser holds (guests see and pay for their own
// order with it). Kept for the last few orders placed here.
const ORDER_KEYS = 'orderKeys';
const readOrderKeys = () => { try { return JSON.parse(localStorage.getItem(ORDER_KEYS) || '{}') || {}; } catch { return {}; } };
export const rememberOrderKey = (id, key) => {
  if (!id || !key) return;
  const keys = readOrderKeys();
  keys[id] = key;
  const recent = Object.entries(keys).slice(-20);
  localStorage.setItem(ORDER_KEYS, JSON.stringify(Object.fromEntries(recent)));
};
const orderKeyHeader = (id) => { const k = readOrderKeys()[id]; return k ? { 'X-Order-Key': k } : {}; };

export const orders = {
  list: async () => {
    const response = await api.get('/orders');
    return response.data;
  },
  myOrders: async () => {
    const response = await api.get('/orders/my-orders');
    return response.data;
  },
  get: async (id) => {
    const response = await api.get(`/orders/${id}`, { headers: orderKeyHeader(id) });
    return response.data;
  },
  track: async (code) => {
    const response = await api.get(`/orders/track/${encodeURIComponent(code)}`);
    return response.data;
  },
  taxRate: async (state, city, country) => (await api.get('/orders/tax-rate', { params: { state, city, country } })).data,
  create: async (data) => {
    const response = await api.post('/orders', data);
    const { access_key, ...order } = response.data || {};
    rememberOrderKey(order.id, access_key);
    return order;
  },
  update: async (id, data) => {
    const response = await api.put(`/orders/${id}`, data);
    return response.data;
  }
};

// Cart
export const cart = {
  get: async () => {
    const response = await api.get('/cart');
    return response.data;
  },
  add: async (data) => {
    const response = await api.post('/cart', data);
    return response.data;
  },
  update: async (id, data) => {
    const response = await api.put(`/cart/${id}`, data);
    return response.data;
  },
  remove: async (id) => {
    const response = await api.delete(`/cart/${id}`);
    return response.data;
  },
  clear: async () => {
    const response = await api.delete('/cart');
    return response.data;
  },
  // Guests: keep only items in the browser bag that can still be bought
  validate: async (items) => (await api.post('/cart/validate', { items })).data
};

// Categories
export const categories = {
  list: async () => {
    const response = await api.get('/categories');
    return response.data;
  },
  get: async (id) => {
    const response = await api.get(`/categories/${id}`);
    return response.data;
  },
  filter: async (filters) => {
    const response = await api.post('/categories/filter', filters);
    return response.data;
  },
  create: async (data) => {
    const response = await api.post('/categories', data);
    return response.data;
  },
  update: async (id, data) => {
    const response = await api.put(`/categories/${id}`, data);
    return response.data;
  },
  // Show this category as a homepage circle: { show_on_home, home_label, home_alt }
  setHomepage: async (id, data) => (await api.put(`/categories/${id}/homepage`, data)).data,
  delete: async (id) => {
    const response = await api.delete(`/categories/${id}`);
    return response.data;
  }
};

// Reviews
export const reviews = {
  getByProduct: async (productId) => {
    const response = await api.get(`/reviews/product/${productId}`);
    return response.data;
  },
  list: async () => {
    const response = await api.get('/reviews');
    return response.data;
  },
  create: async (data) => {
    const response = await api.post('/reviews', data);
    return response.data;
  },
  update: async (id, data) => {
    const response = await api.put(`/reviews/${id}`, data);
    return response.data;
  },
  delete: async (id) => {
    const response = await api.delete(`/reviews/${id}`);
    return response.data;
  },
  markHelpful: async (id) => {
    const response = await api.post(`/reviews/${id}/helpful`);
    return response.data;
  }
};

// Wishlist
export const wishlist = {
  get: async () => {
    const response = await api.get('/wishlist');
    return response.data;
  },
  add: async (productId) => {
    const response = await api.post('/wishlist', { product_id: productId });
    return response.data;
  },
  remove: async (id) => {
    const response = await api.delete(`/wishlist/${id}`);
    return response.data;
  }
};

// Settings
export const settings = {
  getStoreSettings: async () => {
    const response = await api.get('/settings/store/list');
    return response.data;
  },
  updateStoreSettings: async (data) => {
    const response = await api.post('/settings/store', data);
    return response.data;
  },
  getAdminAccess: async () => {
    const response = await api.get('/settings/admin-access/list');
    return response.data;
  },
  updateAdminAccess: async (data) => {
    const response = await api.post('/settings/admin-access', data);
    return response.data;
  },
  taxRates: async () => (await api.get('/settings/tax-rates')).data,
  saveTaxRate: async (data) => (await api.post('/settings/tax-rates', data)).data,
  deleteTaxRate: async (id) => (await api.delete(`/settings/tax-rates/${id}`)).data
};

// Referrals
export const referrals = {
  list: async () => {
    const response = await api.get('/referrals');
    return response.data;
  },
  myReferrals: async () => {
    const response = await api.get('/referrals/my-referrals');
    return response.data;
  },
  getCodes: async () => {
    const response = await api.get('/referrals/codes');
    return response.data;
  },
  validateCode: async (code) => {
    const response = await api.post('/referrals/validate', { code });
    return response.data;
  },
  createCode: async (data) => {
    const response = await api.post('/referrals/codes', data || {});
    return response.data;
  }
};

// Custom Products (made-to-measure garment catalog)
export const customProducts = {
  list: async (includeInactive = false) => {
    const response = await api.get('/custom-products', { params: includeInactive ? { all: 1 } : {} });
    return response.data;
  },
  get: async (id) => {
    const response = await api.get(`/custom-products/${id}`);
    return response.data;
  },
  create: async (data) => {
    const response = await api.post('/custom-products', data);
    return response.data;
  },
  update: async (id, data) => {
    const response = await api.put(`/custom-products/${id}`, data);
    return response.data;
  },
  delete: async (id) => {
    const response = await api.delete(`/custom-products/${id}`);
    return response.data;
  },
  // Admin: approve a tailor's design with the customer price, or send it back with a note
  review: async (id, data) => (await api.put(`/custom-products/${id}/review`, data)).data,
  // Tailor: their own designs
  mine: async () => (await api.get('/custom-products/mine')).data,
  createMine: async (data) => (await api.post('/custom-products/mine', data)).data,
  updateMine: async (id, data) => (await api.put(`/custom-products/mine/${id}`, data)).data,
  setMineActive: async (id, isActive) => (await api.put(`/custom-products/mine/${id}/active`, { is_active: isActive })).data,
  removeMine: async (id) => (await api.delete(`/custom-products/mine/${id}`)).data
};

// Custom Orders
export const customOrders = {
  list: async () => {
    const response = await api.get('/custom-orders');
    return response.data;
  },
  myOrders: async () => {
    const response = await api.get('/custom-orders/my-orders');
    return response.data;
  },
  get: async (id) => {
    const response = await api.get(`/custom-orders/${id}`);
    return response.data;
  },
  create: async (data) => {
    const response = await api.post('/custom-orders', data);
    return response.data;
  },
  update: async (id, data) => {
    const response = await api.put(`/custom-orders/${id}`, data);
    return response.data;
  },
  delete: async (id) => {
    const response = await api.delete(`/custom-orders/${id}`);
    return response.data;
  },
  assigned: async () => {
    const response = await api.get('/custom-orders/assigned');
    return response.data;
  },
  // extra: { photos } when sending for quality check, { carrier, tracking_number } when shipping
  setStatus: async (id, status, note, extra = {}) => {
    const response = await api.put(`/custom-orders/${id}/status`, { status, note, ...extra });
    return response.data;
  },
  assign: async (id, tailorId, dueDate, tailorFee) => {
    const response = await api.put(`/custom-orders/${id}/assign`, {
      tailor_id: tailorId, due_date: dueDate || null, ...(tailorFee !== undefined && tailorFee !== '' ? { tailor_fee: tailorFee } : {})
    });
    return response.data;
  },
  saveNotes: async (id, notes) => {
    const response = await api.put(`/custom-orders/${id}/notes`, { production_notes: notes });
    return response.data;
  },
  track: async (orderNumber) => {
    const response = await api.get(`/custom-orders/track/${encodeURIComponent(orderNumber)}`);
    return response.data;
  },
  earnings: async () => (await api.get('/custom-orders/earnings')).data
};

// Tailor & seller applications and verification documents
export const partners = {
  requirements: async () => (await api.get('/partners/requirements')).data,
  apply: async (formData) => (await api.post('/partners/applications', formData)).data,
  applications: async () => (await api.get('/partners/applications')).data,
  approve: async (id, data) => (await api.put(`/partners/applications/${id}/approve`, data || {})).data,
  reject: async (id, note) => (await api.put(`/partners/applications/${id}/reject`, { note })).data,
  myDocuments: async () => (await api.get('/partners/documents/mine')).data,
  userDocuments: async (userId) => (await api.get('/partners/documents', { params: { user_id: userId } })).data,
  pendingDocuments: async () => (await api.get('/partners/documents/pending')).data,
  uploadDocuments: async (formData) => (await api.post('/partners/documents', formData)).data,
  reviewDocument: async (id, status, note) => (await api.put(`/partners/documents/${id}/review`, { status, note })).data,
  // Private files need the sign-in header, so they are fetched as a blob and opened locally
  openDocument: async (id) => {
    const response = await api.get(`/partners/documents/${id}/file`, { responseType: 'blob' });
    const url = URL.createObjectURL(response.data);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
};

// Marketplace sellers
export const vendors = {
  me: async () => (await api.get('/vendors/me')).data,
  updateMe: async (data) => (await api.put('/vendors/me', data)).data,
  certify: async () => (await api.post('/vendors/me/certify')).data,
  sales: async () => (await api.get('/vendors/me/sales')).data,
  orders: async () => (await api.get('/vendors/me/orders')).data,
  ship: async (orderId, carrier, trackingNumber) =>
    (await api.put(`/vendors/me/orders/${orderId}/ship`, { carrier, tracking_number: trackingNumber })).data,
  store: async (slug) => (await api.get(`/vendors/store/${encodeURIComponent(slug)}`)).data,
  list: async () => (await api.get('/vendors')).data,
  salesOf: async (id) => (await api.get(`/vendors/${id}/sales`)).data,
  update: async (id, data) => (await api.put(`/vendors/${id}`, data)).data
};

// Monthly payments to sellers and tailors (admin)
export const payouts = {
  month: async (period) => (await api.get('/payouts', { params: period ? { period } : {} })).data,
  record: async (data) => (await api.post('/payouts', data)).data,
  remove: async (id) => (await api.delete(`/payouts/${id}`)).data,
  taxSummary: async (year) => (await api.get('/payouts/tax-summary.csv', { params: { year }, responseType: 'blob' })).data
};

export const notifications = {
  list: async () => (await api.get('/notifications')).data,
  readAll: async () => (await api.post('/notifications/read')).data,
  pushKey: async () => (await api.get('/notifications/push-key')).data,
  subscribe: async (subscription) => (await api.post('/notifications/push', subscription)).data,
  unsubscribe: async (endpoint) => (await api.delete('/notifications/push', { data: { endpoint } })).data
};

// Staff accounts (tailors, admins)
export const staff = {
  list: async () => {
    const response = await api.get('/staff');
    return response.data;
  },
  create: async (data) => {
    const response = await api.post('/staff', data);
    return response.data;
  },
  update: async (id, data) => {
    const response = await api.put(`/staff/${id}`, data);
    return response.data;
  }
};

// AI virtual try-on
export const tryOn = {
  config: async () => (await api.get('/try-on/config')).data,
  start: async (productId, image) => (await api.post('/try-on', { product_id: productId, image })).data,
  status: async (id) => (await api.get(`/try-on/${id}`)).data
};

// Payments (Stripe Checkout)
export const payments = {
  config: async () => {
    const response = await api.get('/payments/config');
    return response.data;
  },
  checkout: async (orderId) => {
    const response = await api.post('/payments/checkout', { order_id: orderId }, { headers: orderKeyHeader(orderId) });
    return response.data;
  },
  cancel: async (orderId) => {
    const response = await api.post(`/payments/cancel/${orderId}`, {}, { headers: orderKeyHeader(orderId) });
    return response.data;
  },
  // Made-to-measure orders: the key comes from the order that was just placed
  customCheckout: async (orderId, key) => (await api.post('/payments/custom-checkout', { order_id: orderId }, { headers: key ? { 'X-Order-Key': key } : {} })).data,
  customCancel: async (orderId, key) => (await api.post(`/payments/custom-cancel/${orderId}`, {}, { headers: key ? { 'X-Order-Key': key } : {} })).data
};

// Product import from another website's product page (admin)
export const importer = {
  product: async (url) => {
    const response = await api.post('/import/product', { url });
    return response.data;
  }
};

// Live chat (shopper side uses the chat's private key; team side uses the admin sign-in)
export const chat = {
  start: async (data) => (await api.post('/chat/start', data)).data,
  messages: async (id, key, after = 0) => (await api.get(`/chat/${id}/messages`, { params: { after }, headers: { 'X-Chat-Key': key } })).data,
  send: async (id, key, body, language) => (await api.post(`/chat/${id}/messages`, { body, language }, { headers: { 'X-Chat-Key': key } })).data,
  human: async (id, key, data) => (await api.post(`/chat/${id}/human`, data, { headers: { 'X-Chat-Key': key } })).data,
  adminList: async (status) => (await api.get('/chat/admin/conversations', { params: status ? { status } : {} })).data,
  adminGet: async (id, after = 0) => (await api.get(`/chat/admin/${id}`, { params: { after } })).data,
  adminSend: async (id, body) => (await api.post(`/chat/admin/${id}/messages`, { body })).data,
  adminSetStatus: async (id, status) => (await api.put(`/chat/admin/${id}`, { status })).data
};

// Address help at checkout (suggestions while typing, city/state from ZIP)
export const address = {
  suggest: async (q, country) => (await api.get('/address/suggest', { params: { q, country } })).data,
  zip: async (zip, country = 'US') => (await api.get(`/address/zip/${encodeURIComponent(zip)}`, { params: { country } })).data
};

// Shipping by destination country (checkout, cart, Admin → Settings)
export const shipping = {
  quote: async ({ address, items, subtotal }) => (await api.post('/shipping/quote', { address, items, subtotal })).data,
  zones: async () => (await api.get('/shipping/zones')).data,
  adminZones: async () => (await api.get('/shipping/admin/zones')).data,
  saveZones: async (zones) => (await api.put('/shipping/admin/zones', { zones })).data
};

// Contact form + newsletter
export const messages = {
  contact: async (data) => {
    const response = await api.post('/messages/contact', data);
    return response.data;
  },
  subscribe: async (email) => {
    const response = await api.post('/messages/newsletter', { email });
    return response.data;
  },
  reportListing: async (data) => (await api.post('/messages/report-listing', data)).data,
  stockAlert: async (productId, size, email) => (await api.post('/messages/stock-alert', { product_id: productId, size, email })).data,
  listingReports: async () => (await api.get('/messages/listing-reports')).data,
  inbox: async () => (await api.get('/messages/contact')).data,
  markRead: async (id, isRead = true) => (await api.put(`/messages/contact/${id}`, { is_read: isRead })).data,
  removeMessage: async (id) => (await api.delete(`/messages/contact/${id}`)).data,
  resolveReport: async (id, note) => (await api.put(`/messages/listing-reports/${id}/resolve`, { note })).data
};

// Style profiles (style quiz)
export const styleProfiles = {
  mine: async () => {
    const response = await api.get('/style-profiles/mine');
    return response.data;
  },
  save: async (data) => {
    const response = await api.put('/style-profiles/mine', data);
    return response.data;
  }
};

// Admin overview: what needs attention, and which outside services are switched on
export const adminOverview = {
  attention: async () => (await api.get('/admin/attention')).data,
  setupStatus: async () => (await api.get('/admin/setup-status')).data
};

// Visitors & AI (Admin)
export const visitors = {
  summary: async (days = 30) => (await api.get('/visitors/summary', { params: { days } })).data
};

// Home page category circles (Admin -> Homepage)
export const homeTiles = {
  list: async () => (await api.get('/home-tiles')).data,
  all: async () => (await api.get('/home-tiles/all')).data,
  create: async (data) => (await api.post('/home-tiles', data)).data,
  update: async (id, data) => (await api.put(`/home-tiles/${id}`, data)).data,
  remove: async (id) => (await api.delete(`/home-tiles/${id}`)).data,
  reorder: async (ids) => (await api.put('/home-tiles/order', { ids })).data
};

// Upload
export const upload = {
  single: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    // Don't set Content-Type header - let axios set it automatically with boundary
    const response = await api.post('/upload', formData);
    return response.data;
  },
  multiple: async (files) => {
    const formData = new FormData();
    files.forEach(file => {
      formData.append('files', file);
    });
    // Don't set Content-Type header - let axios set it automatically with boundary
    const response = await api.post('/upload/multiple', formData);
    return response.data;
  }
};

export default api;

