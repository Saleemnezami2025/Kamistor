// Business facts used by the header/footer, contact page, FAQ and all SEO structured data.
// Fill the empty values with the store's real details - empty fields are hidden on the
// site and left out of the schema.org data (never publish placeholder addresses or phones:
// Google treats inconsistent business details as a negative local-ranking signal).
export const SITE = {
  name: 'Kamistor',
  tagline: 'Elegance in Pink',
  url: 'https://kamistor.com',
  email: 'kamistor@gmail.com',
  phone: '',
  // WhatsApp number with country code, e.g. '+19165551234'. Empty = no WhatsApp button.
  whatsapp: '+447386031797',
  priceRange: '$$',
  logo: 'https://kamistor.com/images/kamistor-logo-trim.png',
  address: {
    streetAddress: '',
    locality: 'Sacramento',
    region: 'CA',
    postalCode: '',
    country: 'US'
  },
  // Downtown Sacramento - replace with the store's exact coordinates once the address is set
  geo: { latitude: 38.5816, longitude: -121.4944 },
  // e.g. [{ days: ['Monday', 'Tuesday'], opens: '10:00', closes: '18:00' }]
  hours: [],
  serviceAreas: [
    'Sacramento', 'Midtown', 'East Sacramento', 'Natomas', 'Land Park', 'Elk Grove', 'Roseville',
    'Folsom', 'Citrus Heights', 'Rancho Cordova', 'West Sacramento', 'Carmichael', 'Davis'
  ],
  social: {
    instagram: '',
    facebook: '',
    pinterest: ''
  }
};

export const POLICIES = {
  freeShippingThreshold: 150,
  flatShipping: 10,
  standardDelivery: '10-20 business days',
  internationalDelivery: '15-25 business days',
  returnDays: 30,
  refundDays: '5-7 business days',
  cancelWindow: '1 hour'
};

export const absoluteUrl = (path = '/') => `${SITE.url}${path.startsWith('/') ? path : `/${path}`}`;
