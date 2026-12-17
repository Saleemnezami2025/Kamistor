// NEW BACKEND API - Replaces Base44 entities
import * as api from './apiClient';

// Base44-style "-field" / "field" sort plus optional limit, applied client-side
const sortAndLimit = (items, sortOrder, limit) => {
  let result = [...items];
  if (sortOrder) {
    const desc = sortOrder.startsWith('-');
    const field = desc ? sortOrder.substring(1) : sortOrder;
    result.sort((a, b) => {
      const aVal = a[field] ?? '';
      const bVal = b[field] ?? '';
      if (aVal === bVal) return 0;
      return (aVal > bVal ? 1 : -1) * (desc ? -1 : 1);
    });
  }
  return limit ? result.slice(0, limit) : result;
};

// Concurrent identical calls (e.g. every ProductCard on a grid asking for the user)
// share one in-flight request; nothing is cached once it settles.
const inFlight = new Map();
const shared = (key, fn) => {
  if (!inFlight.has(key)) {
    inFlight.set(key, fn().finally(() => inFlight.delete(key)));
  }
  return inFlight.get(key);
};

// User entity (auth)
export const User = {
  me: async () => {
    try {
      return await shared('me', () => api.auth.me());
    } catch (error) {
      if (error.response?.status === 401) {
        throw new Error('must be logged in');
      }
      throw error;
    }
  },
  list: async () => {
    return await api.auth.listUsers();
  },
  // Admin: change another account (block / unblock, store credit)
  update: async (id, data) => {
    return await api.auth.updateUser(id, data);
  },
  updateMe: async (data) => {
    return await api.auth.updateMe(data);
  },
  logout: () => {
    api.auth.logout();
  }
};

// Product entity
export const Product = {
  list: async () => {
    return await api.products.list();
  },
  get: async (id) => {
    return await api.products.get(id);
  },
  filter: async (filters, sortOrder, limit) => {
    const products = await api.products.filter({ ...filters, limit: sortOrder ? undefined : limit });
    return sortAndLimit(products, sortOrder, limit);
  },
  create: async (data) => {
    return await api.products.create(data);
  },
  update: async (id, data) => {
    return await api.products.update(id, data);
  },
  delete: async (id) => {
    return await api.products.delete(id);
  }
};

// Order entity
export const Order = {
  list: async () => {
    return await api.orders.list();
  },
  filter: async (filters, sortOrder, limit) => {
    // If filtering by customer_email, use my-orders endpoint
    if (filters.customer_email) {
      const orders = (await api.orders.myOrders())
        .filter(item => !filters.status || item.status === filters.status);
      // Apply sorting and limit
      let sorted = orders;
      if (sortOrder) {
        const desc = sortOrder.startsWith('-');
        const field = desc ? sortOrder.substring(1) : sortOrder;
        sorted = orders.sort((a, b) => {
          const aVal = a[field] || '';
          const bVal = b[field] || '';
          if (desc) {
            return bVal > aVal ? 1 : bVal < aVal ? -1 : 0;
          }
          return aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
        });
      }
      if (limit) {
        sorted = sorted.slice(0, limit);
      }
      return sorted;
    }
    // Otherwise get all and filter client-side
    const allOrders = await api.orders.list();
    let filtered = allOrders.filter(item => {
      if (filters.customer_email && item.customer_email !== filters.customer_email) return false;
      if (filters.status && item.status !== filters.status) return false;
      return true;
    });
    // Apply sorting and limit
    if (sortOrder) {
      const desc = sortOrder.startsWith('-');
      const field = desc ? sortOrder.substring(1) : sortOrder;
      filtered = filtered.sort((a, b) => {
        const aVal = a[field] || '';
        const bVal = b[field] || '';
        if (desc) {
          return bVal > aVal ? 1 : bVal < aVal ? -1 : 0;
        }
        return aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
      });
    }
    if (limit) {
      filtered = filtered.slice(0, limit);
    }
    return filtered;
  },
  get: async (id) => {
    return await api.orders.get(id);
  },
  track: async (code) => {
    return await api.orders.track(code);
  },
  create: async (data) => {
    return await api.orders.create(data);
  },
  update: async (id, data) => {
    return await api.orders.update(id, data);
  }
};

// CartItem entity
export const CartItem = {
  filter: async (filters) => {
    // For guest cart, return empty array (handled in components)
    try {
      return await api.cart.get();
    } catch (error) {
      if (error.response?.status === 401) {
        return [];
      }
      throw error;
    }
  },
  create: async (data) => {
    return await api.cart.add(data);
  },
  update: async (id, data) => {
    return await api.cart.update(id, data);
  },
  delete: async (id) => {
    return await api.cart.remove(id);
  }
};

// Category entity
export const Category = {
  list: async (sortOrder) => {
    return sortAndLimit(await api.categories.list(), sortOrder);
  },
  get: async (id) => {
    return await api.categories.get(id);
  },
  filter: async (filters, sortOrder, limit) => {
    return sortAndLimit(await api.categories.filter(filters), sortOrder, limit);
  },
  create: async (data) => {
    return await api.categories.create(data);
  },
  update: async (id, data) => {
    return await api.categories.update(id, data);
  },
  setHomepage: async (id, data) => {
    return await api.categories.setHomepage(id, data);
  },
  delete: async (id) => {
    return await api.categories.delete(id);
  }
};

// StoreSettings entity
export const StoreSettings = {
  list: async () => {
    const data = await api.settings.getStoreSettings();
    return Array.isArray(data) ? data : (data ? [data] : []);
  },
  create: async (data) => {
    return await api.settings.updateStoreSettings(data);
  },
  update: async (id, data) => {
    return await api.settings.updateStoreSettings(data);
  }
};

// AdminAccess entity
export const AdminAccess = {
  list: async () => {
    const data = await api.settings.getAdminAccess();
    return Array.isArray(data) ? data : (data ? [data] : []);
  },
  create: async (data) => {
    return await api.settings.updateAdminAccess(data);
  },
  update: async (id, data) => {
    return await api.settings.updateAdminAccess(data);
  }
};

// Review entity
export const Review = {
  list: async () => {
    return await api.reviews.list();
  },
  get: async (id) => {
    // Get by product ID
    return await api.reviews.getByProduct(id);
  },
  // Public product pages get approved reviews for one product; the admin list covers everything else
  filter: async (filters = {}, sortOrder, limit) => {
    const rows = filters.product_id
      ? await api.reviews.getByProduct(filters.product_id)
      : await api.reviews.list();
    const matched = rows.filter(r => Object.entries(filters).every(([k, v]) => k === 'product_id' || r[k] === v));
    return sortAndLimit(matched, sortOrder, limit);
  },
  markHelpful: async (id) => {
    return await api.reviews.markHelpful(id);
  },
  create: async (data) => {
    return await api.reviews.create(data);
  },
  update: async (id, data) => {
    return await api.reviews.update(id, data);
  },
  delete: async (id) => {
    return await api.reviews.delete(id);
  }
};

// Wishlist entity
export const Wishlist = {
  list: async () => {
    return await api.wishlist.get();
  },
  filter: async (filters) => {
    const allItems = await shared('wishlist', () => api.wishlist.get());
    // Filter client-side
    return allItems.filter(item => {
      if (filters.user_email && item.user_email !== filters.user_email) return false;
      if (filters.product_id && item.product_id !== filters.product_id) return false;
      return true;
    });
  },
  create: async (data) => {
    return await api.wishlist.add(data.product_id || data);
  },
  delete: async (id) => {
    return await api.wishlist.remove(id);
  }
};

// Referral entity
export const Referral = {
  list: async () => {
    return await api.referrals.list();
  },
  filter: async (filters) => {
    // If filtering by referrer_email, use my-referrals endpoint
    if (filters.referrer_email) {
      return await api.referrals.myReferrals();
    }
    // Otherwise get all and filter client-side
    const allReferrals = await api.referrals.list();
    return allReferrals.filter(item => {
      if (filters.referrer_email && item.referrer_email !== filters.referrer_email) return false;
      if (filters.buyer_email && item.buyer_email !== filters.buyer_email) return false;
      return true;
    });
  },
  get: async (id) => {
    // Not implemented in backend yet
    throw new Error('Not implemented');
  },
  create: async (data) => {
    return await api.referrals.createCode();
  }
};

// ReferralCode entity
export const ReferralCode = {
  list: async () => {
    return await api.referrals.getCodes();
  },
  filter: async (filters) => {
    if (filters.code) {
      const result = await api.referrals.validateCode(filters.code);
      return result.valid ? [result.code] : [];
    }
    return await api.referrals.getCodes();
  },
  create: async (data) => {
    return await api.referrals.createCode(data);
  }
};

// CustomProduct entity (made-to-measure garment catalog)
export const CustomProduct = {
  list: async () => {
    return await api.customProducts.list();
  },
  listAll: async () => {
    return await api.customProducts.list(true);
  },
  get: async (id) => {
    return await api.customProducts.get(id);
  },
  create: async (data) => {
    return await api.customProducts.create(data);
  },
  update: async (id, data) => {
    return await api.customProducts.update(id, data);
  },
  delete: async (id) => {
    return await api.customProducts.delete(id);
  }
};

// CustomOrder entity (made-to-measure workflow)
export const CustomOrder = {
  list: async (sortOrder) => {
    return sortAndLimit(await api.customOrders.list(), sortOrder);
  },
  myOrders: async () => {
    return await api.customOrders.myOrders();
  },
  assigned: async () => {
    return await api.customOrders.assigned();
  },
  setStatus: async (id, status, note) => {
    return await api.customOrders.setStatus(id, status, note);
  },
  assign: async (id, tailorId, dueDate, tailorFee) => {
    return await api.customOrders.assign(id, tailorId, dueDate, tailorFee);
  },
  saveNotes: async (id, notes) => {
    return await api.customOrders.saveNotes(id, notes);
  },
  track: async (orderNumber) => {
    return await api.customOrders.track(orderNumber);
  },
  get: async (id) => {
    return await api.customOrders.get(id);
  },
  create: async (data) => {
    return await api.customOrders.create(data);
  },
  update: async (id, data) => {
    return await api.customOrders.update(id, data);
  },
  delete: async (id) => {
    return await api.customOrders.delete(id);
  }
};

// Placeholder entities (not yet implemented in backend)
export const BankAccount = {
  list: async () => { return []; },
  create: async () => { throw new Error('Not implemented'); },
  update: async () => { throw new Error('Not implemented'); }
};

export const PaymentSettings = {
  list: async () => { return []; },
  create: async () => { throw new Error('Not implemented'); },
  update: async () => { throw new Error('Not implemented'); }
};

// StyleProfile entity - one profile per logged-in user
export const StyleProfile = {
  list: async () => {
    return await api.styleProfiles.mine();
  },
  filter: async () => {
    return await api.styleProfiles.mine();
  },
  create: async (data) => {
    return await api.styleProfiles.save(data);
  },
  update: async (id, data) => {
    return await api.styleProfiles.save(data);
  }
};

export const Staff = {
  list: async () => {
    return await api.staff.list();
  },
  create: async (data) => {
    return await api.staff.create(data);
  },
  update: async (id, data) => {
    return await api.staff.update(id, data);
  }
};

export const ContactMessage = {
  create: async (data) => {
    return await api.messages.contact(data);
  }
};

export const NewsletterSubscription = {
  create: async (email) => {
    return await api.messages.subscribe(email);
  }
};

export const OutfitBundle = {
  list: async () => { return []; },
  create: async () => { throw new Error('Not implemented'); }
};

export const UserMeasurements = {
  list: async () => { return []; },
  create: async () => { throw new Error('Not implemented'); },
  update: async () => { throw new Error('Not implemented'); }
};

export const AdminCredentials = {
  list: async () => { return []; },
  create: async () => { throw new Error('Not implemented'); }
};
