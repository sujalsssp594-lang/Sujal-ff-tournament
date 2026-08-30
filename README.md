# Sujal FF Tournament

A real, deployable tournament website starter with:
- Public tournament listing
- Team registration
- SQLite database
- Admin login/dashboard
- Tournament creation/deletion
- Manual payment-reference verification
- Room ID/password management
- Uploaded QR payment image

## Run locally

1. Install Node.js 20+.
2. Open this folder in a terminal.
3. Run `npm install`.
4. Set environment variables (recommended):
   - `ADMIN_USERNAME=your_admin_name`
   - `ADMIN_PASSWORD=sujal@2008`
   - `SESSION_SECRET=long-random-secret`
5. Run `npm start`.
6. Open `http://localhost:3000`.

If environment variables are not set, the initial credentials are `admin` / `sujal@2008`. Change them before any public deployment.

## Deploy

Use a Node.js hosting provider that supports a persistent filesystem for SQLite, or change the database layer to a managed PostgreSQL/MySQL service before scaling to multiple servers.

## Payment note

The QR is included as `public/payment-qr.jpg`. The site records a payment reference and leaves it `Pending` until the admin verifies it. For real online payment automation, use a legitimate payment gateway and its server-side webhook/signature verification rather than trusting a client-side success message.

## Production checklist

- Use HTTPS.
- Set a strong `SESSION_SECRET`.
- Change the admin password.
- Use a managed database for multi-server deployments.
- Add rate limiting, CSRF protection, validation, backups and audit logs.
- Make sure the tournament/entry-fee/prize model complies with applicable laws, game rules and payment-provider rules before accepting real money.
