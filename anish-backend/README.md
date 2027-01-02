
- **Health & Keepalive:** GET /api/health and /api/keepalive monitor Express and Atlas.

- **Awareness Relay:** Broadcasts live collaborator focus and block edit locks via Socket.IO.

- **Export Routes:** Serves sanitized .html, .doc, and .pdf downloads for documents.

- **Google OAuth:** Verifies Google ID tokens and provisions or links user accounts.

- **Token Signing:** HMAC-SHA256 signed session tokens verified on REST and Socket.IO.

- **CORS Policy:** Allows Cloudflare Pages production domain and local Vite dev origins.

- **Permission Sync:** Disconnects or downgrades sockets immediately on live role changes.

- **Share Regeneration:** Issuing a new shareCode clears prior sharedUsers immediately.

- **Mailer Fallback:** Falls back cleanly or times out fast if GAS_MAILER_URL fails.

- **Error Handler:** Preserves explicit HTTP status codes on thrown API errors.

- **Session Check:** GET /api/auth/me returns sanitized current user profile data.

- **Server Entry:** Binds Express REST API and Socket.IO server to configured PORT.
