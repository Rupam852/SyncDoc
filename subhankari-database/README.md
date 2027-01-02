
- **User Presence Color:** Stores per-user hex color for live collaborator cursors.

- **OTP Purpose Enum:** Separates signup email verification from password reset flows.

- **Pinned Documents:** pinnedBy array tracks per-user pinned files independently.

- **Connection Lifecycle:** Logs MongoDB Atlas readiness and handles reconnect errors.

- **Seed Script:** Run npm run seed from root to populate sample AST documents.

- **AST Blocks:** Supports paragraph, heading, code, list, quote, callout, and diagram.

- **Verification Flag:** isVerified tracks OTP-confirmed email user accounts.

- **OTP Cleanup:** Prevents brute-force reuse by deleting OTP records after verification.

- **Index Setup:** Mongoose auto-creates unique email and TTL OTP indexes on startup.

- **Slug Field:** URL-friendly slug used for clean exported download filenames.

- **Timestamps:** createdAt and updatedAt fields managed automatically by Mongoose.

- **Sample Content:** Seeded documents showcase headings, code, lists, and diagrams.
