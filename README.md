# QR Ticketing and Attendance MVP

This is a small Supabase/Express API and React/Vite client. Supabase provides the persistent PostgreSQL database and atomic check-in function. It is designed for keyboard-emulation USB scanners: the VS3007 and STK-6000S work as long as they are configured as keyboard HID devices.

## Requirements

- Node.js 18+
- A Supabase project
- A USB scanner configured for keyboard-emulation mode

## Setup

1. Create a Supabase project and copy `supabase/migrations/202612160001_initial.sql` into the Supabase SQL Editor, then run it. Alternatively, install the Supabase CLI, link the project, and run `supabase db push`.
2. Copy `backend/.env.example` to `backend/.env`, set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and replace `STAFF_API_KEY` with a private value. Never expose the service-role key in frontend code.
3. Copy `frontend/.env.example` to `frontend/.env` and set the same API key in `VITE_STAFF_API_KEY`.
4. Install and start the API:

   ```powershell
   cd backend
   npm install
   npm install
   npm run dev
   ```

5. In another terminal:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

Open the Vite URL on the host computer. For phones on the same Wi-Fi, use the computer's LAN address (for example `http://192.168.1.20:5173`) and set `VITE_API_URL` to `http://192.168.1.20:3000` before starting Vite. Allow Node through the private-network firewall if Windows prompts. The API listens on `0.0.0.0`.

The attendee page is `/`. The staff page is `/staff`.

## API

`POST /api/tickets/register` with `{ "fullName": "Juan Dela Cruz" }` creates a cryptographically random 64-character token and returns ticket data.

`GET /api/tickets/:token/qr` returns the PNG QR image. The QR payload is the ticket token.

`POST /api/tickets/scan`, `GET /api/attendance`, and `GET /api/statistics` are staff-only and require `x-staff-key: STAFF_API_KEY`. Scan accepts `{ "token": "..." }` and returns `VALID`, `ALREADY_USED`, or `INVALID`. The scan calls a Supabase `SECURITY DEFINER` RPC that locks the ticket row and inserts attendance atomically.

## Scanner testing

1. Plug in the VS3007 or STK-6000S and open `/staff`.
2. Click the scanner input once; it stays focused after every result.
3. Scan a generated QR code. The handler submits when the 64-character token is complete, or immediately on an Enter suffix.
4. Scan it again to see `ALREADY_USED`; scan an unknown value to see `INVALID`.
5. Supabase has a unique attendance-per-ticket constraint and the scan RPC locks the ticket row, so simultaneous scans cannot create duplicate attendance records.

For API checks, first obtain a token from registration, then call the scan route with the staff header. The backend can be tested independently of the frontend with curl or Postman.

## Structure

`backend/src/routes` contains REST resources, `backend/src/db/supabase.js` contains the Supabase client, `supabase/migrations` contains the schema/RPC migration, and `frontend/src/main.jsx` contains the two intentionally minimal pages. No payment, seating, camera access, or scanner SDK is included.
