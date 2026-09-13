-- All existing and newly created accounts remain ordinary users by default.
-- ADMIN and SERVICE roles must be assigned through a reviewed operational
-- process; the public signup and OAuth flows cannot select a role.
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN', 'SERVICE');

ALTER TABLE "users"
ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'USER';

CREATE INDEX "users_role_idx" ON "users"("role");
