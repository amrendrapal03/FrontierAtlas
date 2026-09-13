-- Refresh tokens are stored as SHA-256 digests after this release. Existing
-- rows contain bearer credentials in plaintext and cannot be migrated without
-- preserving that exposure, so invalidate them. Users will need to sign in
-- again once after deployment.
DELETE FROM "refresh_tokens";
