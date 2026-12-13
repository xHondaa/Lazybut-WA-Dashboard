# Lazybut WhatsApp inbox

Next.js 16 app for the WhatsApp order confirmation team. Reads chats and orders
from Firebase, sends through the Railway WhatsApp app.

## Screens
- `/login` sign in, forgot password, reset link sent (Firebase Auth, email and password, no sign-up)
- `/dashboard` inbox, chat, order panel, template picker
- `/dashboard/templates` template maker: write a template, preview it, send it to Meta for review

## Setup before going live
1. Firebase console, Authentication, Sign-in method: turn on Email/Password.
2. Authentication, Settings, User actions: turn OFF "Enable create (sign-up)". Otherwise anyone with the public API key can make an account.
3. Authentication, Users: add each team member (email and password).
4. Vercel env vars (Production):
   - `ALLOWED_EMAILS` (optional, comma separated). Only these emails can send messages.
   - `WHATSAPP_BUSINESS_ACCOUNT_ID` and `WHATSAPP_ACCESS_TOKEN` for the template maker. Same token the Railway app uses; needs `whatsapp_business_management`.
5. Order panel from Shopify: in the Shopify Dev Dashboard (dev.shopify.com), create an app in the same organization as the store, give its version the `read_orders` scope, install it on the store, then add `SHOPIFY_CLIENT_ID` and `SHOPIFY_CLIENT_SECRET` in Vercel (and `SHOPIFY_SHOP=lazybut` if the store handle differs). Without these the panel falls back to what Firebase has.
6. The existing `NEXT_PUBLIC_FIREBASE_*` and `RAILWAY_API_URL` stay as they are.

The send APIs now check the signed-in user's Firebase token. The old basic-auth
password in `proxy.js` is removed.

## Local testing
Run the Firebase Auth and Firestore emulators, then start the app with
`NEXT_PUBLIC_USE_FIREBASE_EMULATORS=1` in `.env.local`. Never set that in Vercel.
