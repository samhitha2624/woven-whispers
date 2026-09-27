# Firebase setup

## Recommended low-cost architecture

- **Firestore**: product metadata, stock, customers, and orders.
- **Cloudflare R2** (bucket `productimages`): product images. The public image URL is stored in the Firestore product document.
- **Sample checkout**: delivery details and orders are stored in Firestore. No payment is collected. Add a payment provider before accepting real purchases.

R2 has no egress fees and a free tier (10 GB storage), which comfortably covers a growing catalog. See **Image storage (Cloudflare R2)** below for setup.

## Product document shape

Create a `products` collection in Firestore. Each active document should contain:

```json
{
  "name": "Banarasi Silk Saree",
  "department": "Women",
  "category": "Sarees",
  "price": 6499,
  "mrp": 7999,
  "tag": "Festive Offer",
  "color": "Crimson red",
  "image": "https://pub-xxxxxxxxxxxxxxxx.r2.dev/products/3f2c9a0e-....jpg",
  "images": [
    "https://pub-xxxxxxxxxxxxxxxx.r2.dev/products/3f2c9a0e-....jpg",
    "https://pub-xxxxxxxxxxxxxxxx.r2.dev/products/8b41d7c2-....jpg"
  ],
  "description": "Pure silk Banarasi weave with zari buttis and a rich pallu.",
  "sizes": ["Free Size"],
  "active": true,
  "stock": 12
}
```

- `images` holds up to 8 photos in display order and powers the product carousel; `image` is always the first (main) photo. Products saved with only `image` still work as a one-photo gallery.
- `price` is the selling price in whole Indian rupees (INR). `mrp` (optional) is the original price; when it is higher than `price`, customers see it struck through with the “% off”. `tag` (optional, up to 24 characters) is a label shown on the product photo, e.g. “Festive Offer”.
- Orders store the full breakdown (`mrpTotal`, `discount`, `subtotal`, `shipping`, `total`) plus each line’s `unitPrice` and `unitMrp`. All totals come from `calculateTotals` in `src/lib/money.ts`, shared by the bag, checkout and server. Orders store `currency: "INR"`.
- `department` is `"Women"` or `"Girls"`, and `category` must be one of the categories listed for that department in `src/lib/catalog/taxonomy.ts`. Products saved before departments existed are shown as Women.

The storefront shows only products saved in Firestore; there is no built-in sample catalog. Until products are added (or while Firebase Admin is not configured) customers see a friendly “No products added yet” message, and `/api/products` returns `[]`. If Firestore cannot be reached, pages show “We couldn’t load our collection” with a Try again button and the API returns a 503. Products that are missing a name, price or photo are hidden from customers and marked **Incomplete** in the admin table. Creating an order requires real active products with stock.

## Environment variables

The provided Firebase web configuration is already in `.env.local` and `.env.example`. Add the Firebase Admin SDK service-account values from **Project settings → Service accounts → Generate new private key** when you want server-side Firestore product reads.

Keep the private key server-only. Do not add `.env.local` to git or use `NEXT_PUBLIC_` for these values.

The admin product form has a photo gallery: upload several JPG, PNG or WebP files (up to 5 MB each) at once or paste HTTPS links, reorder them, and choose the main photo. Up to 8 photos per product. The upload API verifies the admin token and the file type, then saves the image to R2 under `products/`. When a product is deleted or a photo is removed or replaced, the file is deleted from R2 if no other product or home page setting still uses it.

## Home page (Storefront tab)

`/admin → Storefront` lets the admin replace the hero photo and the “Our story” photo at any time (upload or HTTPS link, plus a short description for screen readers) and tick which products appear under “Featured styles”. The photos are saved in Firestore at `settings/storefront`. The home page reads products and these settings on every request, so changes show up immediately.

## Image storage (Cloudflare R2)

1. In the Cloudflare dashboard open **R2 → productimages → Settings** and enable **Public access** with the **r2.dev subdomain** (or connect a custom domain such as `images.yourdomain.in`). Copy that public URL. The `…r2.cloudflarestorage.com` address is the private S3 API endpoint and cannot be used to show images.
2. Open **R2 → Manage R2 API Tokens → Create API token**, choose **Object Read & Write**, and limit it to the `productimages` bucket. Copy the **Access Key ID** and **Secret Access Key** (the secret is shown only once).
3. Fill in `.env.local`:

   ```
   R2_ACCOUNT_ID=b1d941605330579c80597d1cf0fb9316
   R2_BUCKET=productimages
   R2_ACCESS_KEY_ID=<access key id>
   R2_SECRET_ACCESS_KEY=<secret access key>
   R2_PUBLIC_URL=<public r2.dev URL or custom domain, no trailing slash>
   ```

4. Restart the dev server. Keep these values server-only: never commit them or prefix them with `NEXT_PUBLIC_`.

## Firestore security rules

All database access happens on the server through the Firebase Admin SDK, which bypasses security rules, and the browser never reads Firestore directly. The rules in [`firestore.rules`](firestore.rules) therefore deny all client reads and writes. Publish them in **Firebase console → Firestore Database → Rules** (paste the file and click **Publish**), or with the Firebase CLI: `firebase deploy --only firestore:rules`. Do not leave the database in test mode, which allows anyone with your public web config to read orders and edit products.

The app only uses single-field queries (`active ==`, `image ==`, `images array-contains`), which Firestore indexes automatically, so no composite indexes are needed.

## Admin dashboard

Open `/admin` to manage products and view orders. Before it can access data:

1. Enable **Email/Password** in Firebase Authentication and create an admin user.
2. Add `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` from a Firebase service account to `.env.local`.
3. Copy that user's Firebase Authentication **UID** into `ADMIN_UIDS` in `.env.local`. You can list multiple UIDs separated by commas.
4. Restart the development server, then sign in at `/admin`.

The server checks the Firebase ID token and the UID allowlist on every admin API request. Without these settings, admin reads and writes are denied. Product edits use the Firestore `products` collection; orders read the `orders` collection. The dashboard shows customer, address, line items, total, and order status. Admins can update order status.

The sample checkout delivers within India only. It asks for a 10-digit Indian mobile number (stored as +91…), a state or union territory, and a 6-digit PIN code, and checks them again on the server. Delivery is free on orders of ₹999 or more, otherwise ₹79 (see `src/lib/money.ts`). The server verifies prices, sizes, and stock, then saves an order with `demo: true` and `paymentStatus: "not_collected"`. Placing an order deducts the ordered quantity from each product’s stock in the same Firestore transaction (all sizes of a product share one stock count), so two customers can’t buy the last item at the same time. Cancelling an order in admin returns its stock; reopening a cancelled order deducts it again if enough stock is left. Orders placed before this feature have no `stockDeducted` flag and are not restocked. The storefront shows a confirmation and clears the bag after a successful order. It does not send email or charge the customer. Do not treat these orders as paid purchases.

The storefront has a separate `/products` page with Women / Girls tabs plus search, category, size, price, and sort controls. Links such as `/products?department=Girls&category=Ethnic%20Wear` open it pre-filtered. The homepage features a short collection preview. Until Firebase Admin is configured, the public catalog uses the sample products.

## Project layout

```
src/
  app/                      Routes: pages (/, /products, /admin) and API handlers under app/api
  components/
    storefront/             Customer-facing UI: Storefront, ProductCard, ProductModal, CartDrawer, CheckoutModal
    admin/                  AdminDashboard and its styles
  lib/
    catalog/                Product types, validation, departments & categories (taxonomy)
    firebase/               client.ts (browser SDK) and admin.ts (server-only Admin SDK)
    server/admin-api.ts     Admin auth guard and product validation for API routes
    server/r2.ts            Cloudflare R2 uploads and clean-up for product images
    server/storefront.ts    Server-side loading of products and home page settings
    storefront-settings.ts  Home page photo settings (types, defaults, validation)
    money.ts                INR formatting and delivery charges
    india.ts                States / UTs, PIN code and mobile validation
```
