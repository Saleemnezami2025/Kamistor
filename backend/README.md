# Kamistor Backend Server

This is the Node.js/Express backend server for the Kamistor e-commerce platform.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file in the `server` directory with the following variables:
```
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=kamistor_db
JWT_SECRET=your_jwt_secret_key
PORT=5000
```

3. Make sure MySQL is running and create the database:
```sql
CREATE DATABASE kamistor_db;
```

4. Run the server:
```bash
# Development mode (with nodemon)
npm run dev

# Production mode
npm start
```

## API Endpoints

### Auth
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user (requires auth)
- `PUT /api/auth/me` - Update current user (requires auth)

### Products
- `GET /api/products` - Get all products
- `GET /api/products/:id` - Get single product
- `POST /api/products/filter` - Filter products
- `POST /api/products` - Create product (admin, requires auth)
- `PUT /api/products/:id` - Update product (admin, requires auth)
- `DELETE /api/products/:id` - Delete product (admin, requires auth)

### Orders
- `GET /api/orders` - Get all orders (admin, requires auth)
- `GET /api/orders/my-orders` - Get user orders (requires auth)
- `GET /api/orders/:id` - Get single order
- `POST /api/orders` - Create order
- `PUT /api/orders/:id` - Update order (admin, requires auth)

### Cart
- `GET /api/cart` - Get user cart (requires auth)
- `POST /api/cart` - Add to cart (requires auth)
- `PUT /api/cart/:id` - Update cart item (requires auth)
- `DELETE /api/cart/:id` - Remove from cart (requires auth)
- `DELETE /api/cart` - Clear cart (requires auth)

### Categories
- `GET /api/categories` - Get all categories
- `GET /api/categories/:id` - Get single category
- `POST /api/categories/filter` - Filter categories
- `POST /api/categories` - Create category (admin, requires auth)
- `PUT /api/categories/:id` - Update category (admin, requires auth)
- `DELETE /api/categories/:id` - Delete category (admin, requires auth)

### Reviews
- `GET /api/reviews/product/:productId` - Get product reviews
- `GET /api/reviews` - Get all reviews (admin, requires auth)
- `POST /api/reviews` - Create review (requires auth)
- `PUT /api/reviews/:id` - Update review (admin, requires auth)
- `DELETE /api/reviews/:id` - Delete review (admin, requires auth)

### Wishlist
- `GET /api/wishlist` - Get user wishlist (requires auth)
- `POST /api/wishlist` - Add to wishlist (requires auth)
- `DELETE /api/wishlist/:id` - Remove from wishlist (requires auth)

### Settings
- `GET /api/settings/store/list` - Get store settings
- `POST /api/settings/store` - Update store settings (admin, requires auth)
- `GET /api/settings/admin-access/list` - Get admin access (admin, requires auth)
- `POST /api/settings/admin-access` - Update admin access (admin, requires auth)

### Referrals
- `GET /api/referrals` - Get all referrals (admin, requires auth)
- `GET /api/referrals/my-referrals` - Get user referrals (requires auth)
- `GET /api/referrals/codes` - Get referral codes (requires auth)
- `POST /api/referrals/validate` - Validate referral code
- `POST /api/referrals/codes` - Create referral code (requires auth)

### Custom Products
- `GET /api/custom-products` - Get all custom products (admin, requires auth)
- `GET /api/custom-products/my-products` - Get user custom products (requires auth)
- `GET /api/custom-products/:id` - Get single custom product (requires auth)
- `POST /api/custom-products` - Create custom product (requires auth)
- `PUT /api/custom-products/:id` - Update custom product (requires auth)
- `DELETE /api/custom-products/:id` - Delete custom product (requires auth)

### Custom Orders
- `GET /api/custom-orders` - Get all custom orders (admin, requires auth)
- `GET /api/custom-orders/my-orders` - Get user custom orders (requires auth)
- `GET /api/custom-orders/:id` - Get single custom order (requires auth)
- `POST /api/custom-orders` - Create custom order (requires auth)
- `PUT /api/custom-orders/:id` - Update custom order (requires auth)
- `DELETE /api/custom-orders/:id` - Delete custom order (requires auth)

### Upload
- `POST /api/upload` - Upload single file (requires auth)
- `POST /api/upload/multiple` - Upload multiple files (requires auth)

## Authentication

Most endpoints require authentication. Include the JWT token in the Authorization header:
```
Authorization: Bearer <token>
```

## Database Schema

The backend expects MySQL tables for:
- users
- products
- orders
- cart_items
- categories
- reviews
- wishlist
- store_settings
- admin_access
- referrals
- referral_codes
- custom_products
- custom_orders

See the plan.txt file for detailed schema information.




