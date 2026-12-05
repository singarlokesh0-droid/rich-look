# RICH LOOK MEN'S COLLECTION

Responsive fashion storefront and mobile-friendly store admin built with Next.js, TypeScript and Supabase.

## Run locally

1. Install Node.js 20+ and npm.
2. Copy `.env.example` to `.env.local` and add a Supabase project URL and **anon/public** key.
3. In the Supabase SQL editor, run `database/schema.sql` once. It creates the tables, row-level security policies, product image bucket, demo catalog and the transactional COD order function.
   For an existing store database, run `database/category-catalog.sql` to add the new category catalog and starter products, then `database/admin-dashboard.sql` to add dashboard analytics, customer, inventory-history and store-settings integration, `database/announcement-promotions.sql` to add announcement types and priority, `database/shopping-orders.sql` to harden order placement and enable order tracking, `database/customer-accounts.sql` to enable secure profile editing, verified mobile identity, full address management and customer order cancellation, and `database/admin-mfa.sql` to require AAL2 for administrator database operations.
4. Create an account at `/register`. In Supabase SQL editor, promote that account to store admin:

   ```sql
   update public.profiles
   set role = 'admin'
   where id = (select id from auth.users where email = 'owner@example.com');
   ```

5. Install and start the app:

   ```powershell
   npm install
   npm run dev
   ```

Open `http://localhost:3000`. Use `/admin` to manage products, inventory, customer order history, sales analytics, store settings, categories, announcements and order status. Admins must enroll a TOTP authenticator and verify an AAL2 challenge before the dashboard or privileged database operations are available. Enable TOTP MFA in Supabase Auth and apply `database/admin-mfa.sql` to existing databases. Supabase row-level security, not just the admin page, enforces store-owner permissions. Admins can create, preview, schedule, prioritize, edit, activate and delete announcements; the customer-facing top bar scrolls active scheduled messages, pauses on hover/focus, and updates through Supabase Realtime plus periodic refresh. Customers can review orders at `/orders` and open an individual tracking page from its order ID.

Run `npm run typecheck`, `npm run lint` and `npm run build` before deployment.

## Install the shopping app

The storefront is an installable Progressive Web App and continues to use the existing Next.js, Supabase Auth and database. Deploy over HTTPS (Vercel's default) to enable installation.

- **Android:** Open the site in Chrome, tap the browser menu, then choose **Install app** or **Add to Home screen** and confirm.
- **iPhone/iPad:** Open the site in Safari, tap **Share**, choose **Add to Home Screen**, then tap **Add**. iOS installation must be started from Safari.

The app manifest supplies the store name, app icons and launch-screen colors. Its service worker only caches the static install shell (icons, manifest and offline page) plus fingerprinted Next.js static assets. Page navigations, account data, checkout, admin pages, API requests and Supabase requests are never cached. When offline, navigations receive a generic offline screen without account or order data.

## Store capabilities and configuration

- The SQL schema seeds a small starter catalog so the storefront and COD checkout can be exercised immediately. Admin-created inventory is persisted in Supabase and appears in live shop listings and product rails.
- Product image uploads are decoded, rasterized and optimized in the browser before storage; the bucket limits size and allowed MIME types. Admins can choose multiple gallery images or capture a photo on supported mobile devices, preview and remove images, and edit saved product images. Products, prices, stock, categories and visibility persist in Supabase; active products appear in their matching customer-facing category. The displayed discount percentage is calculated from the selling and original prices.
- The product dashboard supports adding, editing and deleting products, quick price and stock updates, and activation/deactivation. The `/admin` page verifies the signed-in profile role and requires a verified TOTP factor at AAL2, while Supabase row-level security and storage policies enforce authorization for writes.
- Dashboard totals, customer details, order status and revenue charts are queried from Supabase. Inventory changes are recorded with before/after quantities and a reason; the admin stock adjustment RPC checks the administrator role before updating stock.
- Admins can configure the public store name, contact details, logo, INR currency display and announcement-bar visibility. Only these storefront settings are readable publicly; only administrators can update them.
- Customer accounts use Supabase Auth; passwords are never stored by this app. Registration captures a full name, email and international-format mobile number. Email/password sign-in is available after any required email confirmation; password sign-in by mobile is available after the customer verifies that number through the configured Supabase SMS provider. Set Supabase Auth email confirmation, SMS provider and redirect URL settings for the deployed domain.
- Password recovery uses Supabase email links. Add `/account` and `/reset-password` to the Supabase Auth redirect allowlist and configure the provider’s production email templates. Never expose a Supabase service-role key in the browser.
- Checkout uses a transactional database function that checks product availability, validates size and colour, uses database prices, reserves stock and records an order. COD is the only enabled method. UPI and gateway payments are intentionally not offered or represented as paid; add a provider only after configuring merchant credentials and verified server-side webhooks.
- Cart contents persist in the browser; checkout requires a signed-in customer and saves validated contact and delivery details through the database order function. Product prices, coupon discounts, shipping and stock are recalculated server-side when the order is placed. UPI and online gateway choices remain disabled until a real provider, server-side credentials and verified payment callbacks are configured.
- Newsletter and contact submissions are stored in Supabase. Configure an email provider separately if you want automatic notifications or newsletter campaigns.
- Guest wishlists and cart contents remain device-local for guest-friendly browsing. Signed-in wishlists sync to the customer-owned Supabase wishlist table and remain available across devices. The account dashboard supports profile and password changes, verified email and mobile updates, address add/edit/delete, order history and tracking, plus cancellation while an order is pending or confirmed. Profile edits and order cancellation use owner-scoped database functions; customer roles cannot be changed through the browser. Account login is required to place an order.
- Set `NEXT_PUBLIC_SITE_URL` to the canonical deployed URL so sitemap and robots metadata point to the correct domain.

## Production checklist

- Use a production Supabase project, review its Auth settings and monitor database/storage usage.
- Enable TOTP MFA and Auth abuse/rate-limit protections in Supabase Auth. Confirm that administrator access requires AAL2 after applying `database/admin-mfa.sql`.
- Set the owner profile role only through a trusted Supabase SQL/admin path. Never expose a service-role key in the browser or in `NEXT_PUBLIC_*`.
- Replace the starter legal text, review consumer/privacy obligations, and configure real contact/support details.
- Configure and verify a payment provider server-side before enabling online methods. Add email notifications and operational monitoring for orders.
- Deploy over HTTPS and set `NEXT_PUBLIC_SITE_URL` to the live origin.

