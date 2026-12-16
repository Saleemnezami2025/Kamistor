import { createClient } from '@base44/sdk';
// import { getAccessToken } from '@base44/sdk/utils/auth-utils';

// Create a client with authentication required
export const base44 = createClient({
  appId: "68c1e51494315ec2b6d0572e", 
  requiresAuth: true // Ensure authentication is required for all operations
});
