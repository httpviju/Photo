# Photo 4×6 Print — Security Specification

## 1. Data Invariants
1. A `/users/{uid}` document can only be created by its verified owner and MUST start with `subscriptionStatus: "free"`, `planId: "free"`, `planName: "Free"`, `expiresAt: null`, `licenseKey: ""`, and `notes: ""`.
2. Only an Admin (`isAdmin()`) can list `/users`, modify subscription status/expiry/license keys/notes, or manage `/admins`, `/plans`, and `/appConfig`.
3. Users can only read their own `/users/{uid}` and list their own `/subscriptionRequests` (`where("userId", "==", uid)`).
4. A `/subscriptionRequests/{requestId}` document MUST reference an existing `/plans/{planId}`, match `request.auth.uid`, match `request.auth.token.email`, and start with `status: "pending"`.
5. Once a subscription request leaves `"pending"` (`"approved"` or `"rejected"`), non-admin users cannot edit or delete it.

## 2. Adversarial Payloads Covered
1. Self-granting `subscriptionStatus: "active"` during user registration.
2. Updating own `expiresAt` or `licenseKey` via partial `updateDoc`.
3. Adding a shadow field (`isAdmin: true` / `role: "superadmin"`) to `/users/{uid}`.
4. Listing all `/users` as a non-admin user (PII scraping).
5. Creating a `/admins/{uid}` doc as a non-admin user.
6. Submitting a subscription request with `status: "approved"` directly.
7. Submitting a subscription request for another user's `userId`.
8. Submitting a subscription request referencing a non-existent `planId`.
9. Modifying a `/plans/{planId}` price as a non-admin user.
10. Injecting oversized (`> 128` char) or invalid-character document IDs.
11. Unverified email spoofing the bootstrapped admin address.
12. Overwriting immutable `createdAt` or providing a forged client timestamp.
