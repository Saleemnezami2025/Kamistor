// Base44 Functions - COMMENTED OUT (Base44-specific features)
// These functions were specific to Base44 platform and are not available in the new backend

// export const processStripePayment = base44.functions.processStripePayment;
// export const validateReferralCode = base44.functions.validateReferralCode;
// export const index = base44.functions.index;
// export const getProductRecommendations = base44.functions.getProductRecommendations;
// export const aiProductSearch = base44.functions.aiProductSearch;
// export const visualProductSearch = base44.functions.visualProductSearch;
// export const customerSupportBot = base44.functions.customerSupportBot;
// export const generatePersonalizedEmail = base44.functions.generatePersonalizedEmail;
// export const sendAbandonedCartEmails = base44.functions.sendAbandonedCartEmails;
// export const sendPostPurchaseEmails = base44.functions.sendPostPurchaseEmails;
// export const sendBirthdayEmails = base44.functions.sendBirthdayEmails;
// export const sendNewArrivalEmails = base44.functions.sendNewArrivalEmails;

// Placeholder implementations (return errors or empty results)
export const processStripePayment = async () => {
  throw new Error('Stripe payment processing not yet implemented in new backend');
};

export const validateReferralCode = async (code) => {
  // Use the new API instead
  const { referrals } = await import('./apiClient');
  return await referrals.validateCode(code);
};

export const getProductRecommendations = async (params = {}) => {
  // Return empty recommendations gracefully without throwing errors
  return {
    data: {
      success: false,
      recommendations: [],
      reasoning: '',
      isPersonalized: false,
      error: 'Product recommendations not yet implemented in new backend'
    }
  };
};

export const aiProductSearch = async () => {
  console.warn('AI product search not yet implemented in new backend');
  return [];
};

export const visualProductSearch = async () => {
  console.warn('Visual product search not yet implemented in new backend');
  return [];
};

// Customer support bot - COMMENTED OUT (Base44-specific)
export const customerSupportBot = async () => {
  console.warn('Customer support bot is a Base44-specific feature and is not available');
  return { message: 'Customer support bot is not available' };
};

export const generatePersonalizedEmail = async () => {
  console.warn('Email generation not yet implemented in new backend');
  return null;
};

export const sendAbandonedCartEmails = async () => {
  console.warn('Abandoned cart emails not yet implemented in new backend');
  return null;
};

export const sendPostPurchaseEmails = async () => {
  console.warn('Post-purchase emails not yet implemented in new backend');
  return null;
};

export const sendBirthdayEmails = async () => {
  console.warn('Birthday emails not yet implemented in new backend');
  return null;
};

export const sendNewArrivalEmails = async () => {
  console.warn('New arrival emails not yet implemented in new backend');
  return null;
};
