from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(r"C:\Users\gchan\Desktop\Frontier_Atlas")
OUTPUT = ROOT / "output" / "documents" / "FrontierAtlas_Backend_Security_Interview_Guide.docx"

NAVY = "17324D"
PALE_BLUE = "EEF4F8"
PALE_GRAY = "F5F6F7"
MID_GRAY = "65717D"
LIGHT_BORDER = "D9D9D9"
BLACK = "000000"
WHITE = "FFFFFF"
ORANGE = "E85A32"


def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=100, start=120, bottom=100, end=120):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for margin, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{margin}"))
        if node is None:
            node = OxmlElement(f"w:{margin}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_table_borders(table):
    tbl_pr = table._tbl.tblPr
    borders = tbl_pr.find(qn("w:tblBorders"))
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = borders.find(qn(f"w:{edge}"))
        if tag is None:
            tag = OxmlElement(f"w:{edge}")
            borders.append(tag)
        tag.set(qn("w:val"), "single")
        tag.set(qn("w:sz"), "4")
        tag.set(qn("w:color"), LIGHT_BORDER)


def repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def set_repeat_table_header(row):
    repeat_table_header(row)


def add_page_number(paragraph):
    paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run = paragraph.add_run("Page ")
    run.font.size = Pt(8)
    run.font.color.rgb = RGBColor.from_string(MID_GRAY)
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instruction = OxmlElement("w:instrText")
    instruction.set(qn("xml:space"), "preserve")
    instruction.text = " PAGE "
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    text = OxmlElement("w:t")
    text.text = "1"
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run._r.extend([begin, instruction, separate, text, end])


def set_repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def keep_with_next(paragraph):
    paragraph.paragraph_format.keep_with_next = True


def add_heading(doc, text, level=1):
    p = doc.add_heading(text, level=level)
    keep_with_next(p)
    return p


def add_body(doc, text, bold_lead=None):
    p = doc.add_paragraph()
    if bold_lead and text.startswith(bold_lead):
        p.add_run(bold_lead).bold = True
        p.add_run(text[len(bold_lead):])
    else:
        p.add_run(text)
    return p


def add_bullets(doc, items, level=0):
    for item in items:
        p = doc.add_paragraph(style="List Bullet" if level == 0 else "List Bullet 2")
        p.add_run(item)


def add_numbered(doc, items):
    for index, item in enumerate(items, start=1):
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Inches(0.28)
        p.paragraph_format.first_line_indent = Inches(-0.28)
        p.add_run(f"{index}. ")
        p.add_run(item)


def add_code(doc, text):
    for line in text.strip("\n").splitlines():
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Inches(0.25)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.0
        r = p.add_run(line if line else " ")
        r.font.name = "Consolas"
        r._element.rPr.rFonts.set(qn("w:ascii"), "Consolas")
        r._element.rPr.rFonts.set(qn("w:hAnsi"), "Consolas")
        r.font.size = Pt(8.5)
        r.font.color.rgb = RGBColor.from_string(NAVY)


def add_table(doc, headers, rows, widths=None):
    table = doc.add_table(rows=1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    set_table_borders(table)
    header = table.rows[0]
    set_repeat_table_header(header)
    for index, text in enumerate(headers):
        cell = header.cells[index]
        set_cell_shading(cell, NAVY)
        set_cell_margins(cell)
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = p.add_run(text)
        run.bold = True
        run.font.size = Pt(9)
        run.font.color.rgb = RGBColor.from_string(WHITE)
        if widths:
            cell.width = Inches(widths[index])
    for row_index, values in enumerate(rows):
        cells = table.add_row().cells
        for index, value in enumerate(values):
            cell = cells[index]
            set_cell_margins(cell)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            if row_index % 2 == 1:
                set_cell_shading(cell, PALE_BLUE)
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            run = p.add_run(str(value))
            run.font.size = Pt(8.5)
            if widths:
                cell.width = Inches(widths[index])
    doc.add_paragraph().paragraph_format.space_after = Pt(0)
    return table


def add_question(doc, number, question, answer):
    p = doc.add_paragraph()
    p.paragraph_format.keep_with_next = True
    r = p.add_run(f"{number}. {question}")
    r.bold = True
    r.font.color.rgb = RGBColor.from_string(BLACK)
    a = doc.add_paragraph(answer)
    a.paragraph_format.left_indent = Inches(0.18)
    return a


doc = Document()
section = doc.sections[0]
section.page_width = Inches(8.5)
section.page_height = Inches(11)
section.top_margin = Inches(0.72)
section.bottom_margin = Inches(0.68)
section.left_margin = Inches(0.82)
section.right_margin = Inches(0.82)
section.different_first_page_header_footer = True

styles = doc.styles
normal = styles["Normal"]
normal.font.name = "Aptos"
normal._element.rPr.rFonts.set(qn("w:ascii"), "Aptos")
normal._element.rPr.rFonts.set(qn("w:hAnsi"), "Aptos")
normal.font.size = Pt(10.5)
normal.font.color.rgb = RGBColor.from_string(BLACK)
normal.paragraph_format.space_after = Pt(6)
normal.paragraph_format.line_spacing = 1.12

for style_name, size, before, after in (
    ("Title", 25, 0, 12),
    ("Subtitle", 12, 0, 16),
    ("Heading 1", 17, 16, 7),
    ("Heading 2", 13, 12, 5),
    ("Heading 3", 11, 9, 4),
):
    style = styles[style_name]
    style.font.name = "Aptos Display" if style_name != "Subtitle" else "Aptos"
    style._element.rPr.rFonts.set(qn("w:ascii"), style.font.name)
    style._element.rPr.rFonts.set(qn("w:hAnsi"), style.font.name)
    style.font.size = Pt(size)
    style.font.color.rgb = RGBColor.from_string(BLACK)
    style.font.bold = style_name != "Subtitle"
    style.paragraph_format.space_before = Pt(before)
    style.paragraph_format.space_after = Pt(after)

for list_style in ("List Bullet", "List Bullet 2", "List Number"):
    styles[list_style].font.name = "Aptos"
    styles[list_style].font.size = Pt(10.25)
    styles[list_style].paragraph_format.space_after = Pt(3)

header = section.header
hp = header.paragraphs[0]
hp.text = "FRONTIERATLAS BACKEND SECURITY MODULE"
hp.alignment = WD_ALIGN_PARAGRAPH.LEFT
for run in hp.runs:
    run.font.name = "Aptos"
    run.font.size = Pt(8)
    run.font.bold = True
    run.font.color.rgb = RGBColor.from_string(MID_GRAY)

add_page_number(section.footer.paragraphs[0])

# Cover
p = doc.add_paragraph(style="Title")
p.alignment = WD_ALIGN_PARAGRAPH.LEFT
p.add_run("FrontierAtlas Backend Security Module")
p = doc.add_paragraph(style="Subtitle")
p.add_run("Interview preparation guide and complete problem solving journey")

p = doc.add_paragraph()
p.paragraph_format.space_before = Pt(14)
r = p.add_run("Module scope")
r.bold = True
r.font.color.rgb = RGBColor.from_string(ORANGE)

add_body(doc, "Role-based access control, privileged API protection, OAuth state validation, refresh-token hashing, CSRF defense, Redis-backed rate limiting, audit logging, safe error handling, security headers, secret cleanup, database migrations, and CI enforcement.")

add_body(doc, "This guide is written as a first-person explanation I can use in a backend or general software engineering interview. It describes what I found, how I reasoned about the risks, what I implemented, and how I verified the result. The implementation was completed and tested locally. Production credential rotation, Git-history cleanup, database migration execution, and deployment were intentionally left as controlled operational steps.")

doc.add_paragraph().add_run("Verification snapshot").bold = True
add_bullets(doc, [
    "19 focused security tests passed.",
    "The TypeScript backend build passed.",
    "The Prisma schema validated successfully.",
    "No production deployment or database mutation was performed during implementation.",
])

doc.add_page_break()

add_heading(doc, "How to use this guide", 1)
add_body(doc, "I use the first sections to prepare a concise project story, then study the design decisions and flows in more depth. The final question bank lets me practice explaining the work without memorizing code line by line.")

add_heading(doc, "Contents", 2)
add_numbered(doc, [
    "The interview summary",
    "How I encountered the problem",
    "Root cause analysis",
    "How I traced the codebase",
    "Solutions I considered",
    "The solution I implemented",
    "Files changed and responsibilities",
    "How the system works after the changes",
    "Testing and verification",
    "Debugging and technical decisions",
    "Concepts and technologies",
    "Deployment and operational plan",
    "Possible Interview Questions",
])

add_heading(doc, "Important accuracy boundary", 2)
add_body(doc, "I should describe this as implemented and locally verified backend security work. I should not say it was deployed unless the migrations and Worker release are actually completed. I can explain the deployment order and the reasons I deliberately avoided an unsafe automatic rollout.")

doc.add_page_break()

add_heading(doc, "The interview summary", 1)
add_heading(doc, "Thirty second version", 2)
add_body(doc, "I audited the FrontierAtlas backend and found that several global catalog mutation endpoints had weak or missing authorization. Anonymous clients could invoke paper ingestion and method seeding, while any authenticated user could update or delete global papers and methods. I implemented database-backed roles, reusable authorization middleware, OAuth and token hardening, CSRF checks, Redis rate limits, audit events, safer CORS and error handling, migrations, and a CI security test gate. I verified the work with 19 tests, TypeScript compilation, and Prisma schema validation.")

add_heading(doc, "Two minute version", 2)
add_body(doc, "The application already authenticated users with JWT access and refresh tokens, but authentication was being treated as authorization. Routes checked whether a token existed but did not check whether the user had permission to modify shared catalog data. Two routes were worse: paper ingestion and method taxonomy seeding were publicly callable. Refresh tokens were stored as raw bearer credentials, OAuth requests did not use state, and cross-origin cookies used SameSite=None without a separate Origin check for unsafe requests.")
add_body(doc, "I started by tracing requests from the Hono route definitions through authentication middleware, controllers, services, Prisma models, Redis, and Cloudflare configuration. I separated identity verification from permission enforcement. The access token still carries only userId. A new requireRole middleware loads the user's current role from PostgreSQL for privileged requests and fails closed unless the route explicitly allows that role. I chose this over putting roles into JWTs because database-backed checks make demotions effective immediately and avoid trusting stale authorization claims.")
add_body(doc, "I then hardened the surrounding session boundary. Refresh tokens are hashed before storage, OAuth flows use one-time provider-specific state cookies, cookie-authenticated writes require a trusted Origin, and Redis counters limit authentication and catalog-write abuse. Privileged handlers emit structured audit metadata without logging bodies or credentials. I also fixed an existing middleware bug where downstream failures were incorrectly returned as invalid-token errors.")

add_heading(doc, "Result in one sentence", 2)
add_body(doc, "The module changed the backend from 'a valid token can mutate shared data' to explicit, testable, least-privilege authorization with hardened session and abuse-prevention controls.")

doc.add_page_break()

add_heading(doc, "How I encountered the problem", 1)
add_body(doc, "I encountered the problem while reviewing the API surface as part of a wider production-readiness audit. I did not begin by assuming the authentication system was broken. Instead, I listed every route that could change data and compared the protection on each route with the business meaning of the operation.")

add_heading(doc, "What was going wrong", 2)
add_bullets(doc, [
    "POST /api/v1/research-papers/ingest had validation but no authentication or authorization middleware.",
    "POST /api/v1/methods/seed was public and performed many database updates.",
    "Paper PUT and DELETE routes required a valid user token but did not distinguish an ordinary user from an administrator.",
    "Method create, update, and delete routes had the same authentication-only protection.",
    "Refresh tokens were stored directly in PostgreSQL and the refresh endpoint returned raw access and refresh tokens in JSON.",
    "Google and GitHub OAuth authorization requests had no state parameter, so callbacks could not prove that the browser initiated the flow.",
    "Production cookies used SameSite=None for cross-origin frontend-to-Worker requests, but unsafe cookie-authenticated requests had no explicit Origin validation.",
    "Sensitive and expensive endpoints had no application-level rate limits.",
    "The environment example contained live-looking Neon credentials rather than safe placeholders.",
])

add_heading(doc, "Why the symptoms were easy to miss", 2)
add_body(doc, "The application had a real authentication middleware, HttpOnly cookies, password hashing, Zod validation, and refresh-token rotation. Those controls made the code look protected at first glance. The main defect was at the authorization boundary: a valid identity was treated as sufficient permission for operations that affected every user. Because the frontend did not expose obvious admin controls, the dangerous routes were easier to overlook during normal UI testing.")

add_heading(doc, "Threat model I used", 2)
add_table(doc, ["Actor", "Capability before the change", "Risk"], [
    ["Anonymous client", "Call ingestion and method-seeding endpoints", "Catalog corruption and unauthorized bulk updates"],
    ["Ordinary account", "Update or delete shared papers and methods", "Broken function-level authorization"],
    ["Database reader", "Read usable refresh-token bearer values", "Session takeover"],
    ["Cross-site attacker", "Trigger ambient cookie requests", "CSRF risk because SameSite=None was required"],
    ["Automated attacker", "Repeat login or write requests without application limits", "Brute force and resource abuse"],
], widths=[1.25, 2.75, 2.85])

doc.add_page_break()

add_heading(doc, "Root cause analysis", 1)
add_heading(doc, "Authentication and authorization were conflated", 2)
add_body(doc, "The original authMiddleware verified a JWT and placed userId into the Hono context. That answered 'who is making the request?' It did not answer 'is this user allowed to perform this operation?' The routes had no role model, permission matrix, or separate authorization middleware.")

add_code(doc, '''paperRoutes.put("/:slug", authMiddleware, updatePaper);
paperRoutes.delete("/:slug", authMiddleware, deletePaper);

// A valid account was the only requirement.''')

add_heading(doc, "The data model had no user role", 2)
add_body(doc, "The Prisma User model had identity and profile fields but no authorization attribute. Therefore, controllers and middleware had no durable server-side source of truth for administrative permissions.")

add_heading(doc, "OAuth callbacks lacked request correlation", 2)
add_body(doc, "The OAuth login handlers constructed provider URLs with client ID, redirect URI, and scopes, but no random state value. The callbacks accepted any authorization code sent to the callback route. Without state, the application could not bind the callback to the browser session that started the flow.")

add_heading(doc, "Refresh tokens were treated like ordinary database values", 2)
add_body(doc, "A refresh token is a bearer credential: possession is enough to request a new session. Storing the raw value meant a read-only database compromise could immediately become account access. Returning the refresh token in JSON also weakened the benefit of placing it in an HttpOnly cookie.")

add_heading(doc, "Cross-origin cookies required a second CSRF boundary", 2)
add_body(doc, "The frontend and Worker use different origins, so production cookies use SameSite=None and Secure. That configuration is necessary for the current deployment topology, but it means SameSite cannot serve as the only CSRF defense. Unsafe cookie-authenticated requests also need to prove they came from an allowed frontend origin.")

add_heading(doc, "Security controls were not enforced by tests", 2)
add_body(doc, "The repository contained legacy tests, but the package test command intentionally exited with an error. The deployment workflow performed a typecheck but did not execute authorization tests. As a result, route protection could regress without stopping a release.")

doc.add_page_break()

add_heading(doc, "How I traced the codebase", 1)
add_body(doc, "I followed each request from the route entry point to its final database operation. This prevented me from judging middleware or controllers in isolation.")

add_numbered(doc, [
    "I enumerated the Hono routers and marked every POST, PUT, and DELETE endpoint.",
    "I inspected auth.middleware.ts to identify what the token established in the request context.",
    "I followed paper and method routes into their controllers and services to confirm that the operations changed shared records.",
    "I inspected schema.prisma and confirmed that User had no role field.",
    "I traced signup and OAuth account creation to verify whether a client could mass-assign future security fields.",
    "I traced access and refresh token creation, persistence, rotation, cookie creation, and JSON responses.",
    "I inspected the CORS and cookie settings in index.ts and auth.controller.ts to understand the cross-origin session design.",
    "I reviewed Redis access to determine whether the existing Upstash connection could support rate limiting without adding another service.",
    "I reviewed the GitHub Actions deployment workflow and test scripts to determine how to enforce the new behavior before deployment.",
])

add_heading(doc, "The key evidence path", 2)
add_code(doc, '''HTTP request
  -> route definition
  -> authMiddleware verifies JWT and sets userId
  -> controller accepts request
  -> service executes Prisma mutation
  -> PostgreSQL changes shared catalog data

Missing step before my change:
  -> server-side permission decision''')

add_heading(doc, "How I verified findings without damaging production", 2)
add_body(doc, "I treated source-level evidence as sufficient for destructive authorization findings. I did not call the public seed, ingestion, update, or delete routes in production because proving the issue through a live mutation could corrupt data. I used harmless live checks for read-only behavior and then built local route and middleware tests for the security boundary.")

doc.add_page_break()

add_heading(doc, "Solutions I considered", 1)
add_table(doc, ["Decision", "Options considered", "Choice and reason"], [
    ["Role location", "JWT claim; database lookup; cached permission service", "Database lookup for privileged requests. Demotions take effect immediately and the database remains authoritative."],
    ["Role representation", "Free-form string; Prisma enum; separate permission tables", "Prisma enum with USER, ADMIN, SERVICE. It is constrained and sufficient for the current scope."],
    ["Authorization placement", "Controller checks; route middleware; frontend-only guards", "Composable route middleware. It is consistent, testable, and runs before controllers."],
    ["Service ingestion", "Shared admin credentials; API key; SERVICE role", "SERVICE role for least privilege. It can ingest but cannot edit or delete unrelated catalog data."],
    ["Refresh-token storage", "Plaintext; reversible encryption; one-way hash", "SHA-256 digest. The server only needs equality lookup, not token recovery."],
    ["Existing tokens", "Support both formats; migrate plaintext to hashes; invalidate sessions", "Invalidate existing rows. Converting would require reading and preserving exposed bearer values."],
    ["Rate limiting", "In-memory; database; Redis fixed window; external-only WAF", "Redis fixed window plus Cloudflare as an outer layer. It works across Worker isolates and uses existing infrastructure."],
    ["Redis failure", "Fail closed; fail open", "Fail open for application availability, with logging and an expectation of Cloudflare/WAF protection."],
    ["CSRF defense", "SameSite only; synchronizer token; Origin checks", "Origin checks for unsafe cookie requests. They fit the existing JSON API and cross-origin deployment."],
    ["OAuth state", "Single state cookie; provider-specific state cookies", "Separate Google and GitHub cookies to prevent one provider flow from overwriting the other."],
], widths=[1.25, 2.45, 3.15])

add_heading(doc, "Why I did not put roles in the JWT", 2)
add_body(doc, "Embedding a role in the access token would remove one database read, but it would make permissions stale until the token expired. An administrator who was demoted could retain access for the remainder of the token lifetime. Privileged mutations are relatively infrequent, so an immediate database-backed decision was the better tradeoff. If the system later needs more scale, I could add a very short role cache with explicit invalidation.")

add_heading(doc, "Why I did not build a full permission table", 2)
add_body(doc, "A role-permission schema supports complex organizations and custom policies, but this application currently needs three stable identities and a small permission matrix. Adding policy tables, role assignment APIs, and management screens would increase complexity without solving a present requirement. The middleware API still leaves room for finer permissions later.")

add_heading(doc, "Why I used middleware instead of controller checks", 2)
add_body(doc, "Controller checks are easy to forget and mix security rules with business logic. By composing authMiddleware, requireRole, rateLimit, and auditPrivilegedAction in the route definition, the protection is visible at the API boundary and executes before request handling. Tests can exercise each control independently.")

add_heading(doc, "The solution I implemented", 1)
add_heading(doc, "Database-backed roles", 2)
add_body(doc, "I added a UserRole enum with USER, ADMIN, and SERVICE, then added a non-null role column with USER as the default. The default protects existing data and prevents signup or OAuth from granting elevated access. I also indexed the column because privileged requests query it.")
add_code(doc, '''enum UserRole {
  USER
  ADMIN
  SERVICE
}

model User {
  role UserRole @default(USER)
  @@index([role])
}''')

add_heading(doc, "Composable authorization", 2)
add_body(doc, "authMiddleware still verifies identity and sets userId. requireRole then loads the current database role, rejects missing or deleted accounts, validates that the stored value is recognized, and returns 403 when the role is not explicitly allowed. Unknown roles fail closed.")
add_code(doc, '''paperRoutes.post(
  "/ingest",
  authMiddleware,
  requireRole("ADMIN", "SERVICE"),
  privilegedWriteRateLimit,
  auditPrivilegedAction("research-paper"),
  validator,
  ingestPaper,
);''')

add_heading(doc, "Refresh-token hashing", 2)
add_body(doc, "The application still sends the raw refresh token to the browser in an HttpOnly cookie because the browser must present it later. Before persistence, the service computes a SHA-256 digest. Logout and refresh hash the presented token and query by that digest. The raw value is never recoverable from the database.")
add_code(doc, '''const refreshToken = await generateRefreshToken(userId);
const tokenHash = await hashRefreshToken(refreshToken);

await prisma.refreshToken.create({
  data: { token: tokenHash, userId, expiresAt },
});''')

add_heading(doc, "OAuth state and verified identity", 2)
add_body(doc, "Each provider login generates 32 cryptographically random bytes, converts them to a URL-safe state value, and stores it in a provider-specific HttpOnly, SameSite=Lax cookie with a ten-minute lifetime. The callback consumes the cookie and compares the state values before exchanging the authorization code. GitHub linking accepts only a verified email, and Google must return verified_email=true.")

add_heading(doc, "Rate limiting", 2)
add_body(doc, "I implemented a reusable fixed-window middleware over Upstash Redis. A key combines the operation prefix, actor or client IP, and time bucket. The middleware returns standard rate-limit metadata and a 429 response after the configured threshold. Credential, OAuth, session, paper-write, and method-write counters use separate namespaces so one activity does not consume another activity's allowance.")

add_heading(doc, "CSRF and origin enforcement", 2)
add_body(doc, "For GET, HEAD, and OPTIONS, the middleware does nothing. For unsafe methods, it checks whether an access or refresh cookie is present. Cookie-authenticated writes require an exact allowlisted Origin. Requests using bearer authentication without ambient cookies remain available to service clients.")

add_heading(doc, "Audit and error handling", 2)
add_body(doc, "Privileged operations emit JSON events containing the resource, method, path, actor ID, actor role, response status, duration, and Cloudflare request identifier. I deliberately excluded request bodies, cookies, and tokens. A global error handler returns a generic response with a request ID while logs retain the error name and message for diagnosis.")

doc.add_page_break()

add_heading(doc, "Files changed and responsibilities", 1)
add_table(doc, ["File", "Responsibility"], [
    ["backend/prisma/schema.prisma", "Defines UserRole and adds the indexed User.role field with a USER default."],
    ["prisma/migrations/20260913090000_add_user_roles", "Creates the enum, role column, default, and index."],
    ["prisma/migrations/20260913091000_invalidate_plaintext_refresh_tokens", "Deletes legacy raw refresh-token rows and forces a one-time sign-in."],
    ["src/security/roles.ts", "Provides the role union, allowed values, and runtime role validation."],
    ["src/security/token-hash.ts", "Computes deterministic SHA-256 refresh-token digests."],
    ["src/security/oauth-state.ts", "Generates random state and performs constant-time comparison."],
    ["src/security/origins.ts", "Centralizes exact production, preview, and local origin allowlisting."],
    ["src/middleware/auth.middleware.ts", "Separates JWT identity verification from database-backed role authorization."],
    ["src/middleware/rate-limit.middleware.ts", "Applies reusable Redis fixed-window limits and 429 responses."],
    ["src/middleware/csrf.middleware.ts", "Requires a trusted Origin for unsafe cookie-session requests."],
    ["src/middleware/audit.middleware.ts", "Emits privacy-conscious structured privileged-action events."],
    ["src/routes/paper.routes.ts", "Protects ingestion, update, and deletion and removes duplicate route declarations."],
    ["src/routes/method.routes.ts", "Protects seed, create, update, and deletion operations."],
    ["src/routes/auth.routes.ts", "Adds independent credential, OAuth, and session rate limits."],
    ["src/controllers/auth.controller.ts", "Adds OAuth state, verified-email rules, and cookie-only refresh responses."],
    ["src/services/auth.service.ts", "Hashes refresh tokens before database writes and lookups."],
    ["src/index.ts", "Adds secure headers, request IDs, safe errors, stricter CORS, and global CSRF middleware."],
    ["backend/.env.example", "Replaces exposed values with a complete placeholder-only environment template."],
    ["tests/unit/authorization.middleware.test.ts", "Covers permissions, route guards, token hashing, rate limits, OAuth state, and CSRF."],
    [".github/workflows/deploy.yml", "Generates Prisma before typechecking and runs security tests before deployment."],
    ["docs/security/access-control.md", "Documents roles, enforcement, session behavior, limits, and deployment order."],
], widths=[2.75, 4.1])

doc.add_page_break()

add_heading(doc, "How the system works after the changes", 1)
add_heading(doc, "Privileged paper ingestion", 2)
add_code(doc, '''Request
  -> secure headers and request ID
  -> CORS and cookie Origin protection
  -> authMiddleware verifies access JWT
  -> requireRole loads current PostgreSQL role
  -> only ADMIN or SERVICE continues
  -> Redis rate limit checks the actor bucket
  -> audit middleware starts timing
  -> Zod validates the payload
  -> controller and service write the paper
  -> audit event records outcome without sensitive data''')

add_heading(doc, "Administrator update or deletion", 2)
add_body(doc, "The flow is the same, but requireRole accepts ADMIN only. A SERVICE account can ingest through its narrowly permitted route but cannot update or delete papers or methods. An ordinary user receives 403 even with a valid access token.")

add_heading(doc, "Login and token creation", 2)
add_numbered(doc, [
    "The route applies the credential rate limit using the client IP.",
    "Zod validates the login body and the service verifies the password hash.",
    "The service creates an access token and refresh token.",
    "The access token and raw refresh token are set as HttpOnly cookies.",
    "Only the refresh-token SHA-256 digest is inserted into PostgreSQL.",
    "The JSON response contains the user profile, not raw token values.",
])

add_heading(doc, "Refresh rotation", 2)
add_numbered(doc, [
    "The browser sends the HttpOnly refresh cookie.",
    "Because this is an unsafe cookie request, the Origin must be allowlisted.",
    "The service verifies the refresh JWT and hashes the presented raw token.",
    "Prisma looks up the stored digest and validates user ownership and expiry.",
    "A transaction deletes the old digest and inserts the new digest.",
    "New cookies are returned, while the JSON response contains no token values.",
])

add_heading(doc, "OAuth login", 2)
add_numbered(doc, [
    "The provider login endpoint is rate-limited.",
    "The server generates a random state and saves it in a short-lived provider-specific cookie.",
    "The browser is redirected to Google or GitHub with the same state value.",
    "The provider redirects back with a code and state.",
    "The callback consumes and validates state before exchanging the code.",
    "The server accepts only a verified provider email, creates or finds the user, and sets hardened session cookies.",
])

add_heading(doc, "Authorization response semantics", 2)
add_table(doc, ["Condition", "Status", "Meaning"], [
    ["No access credential", "401", "The caller has not established an identity."],
    ["Invalid or expired token", "401", "The credential cannot establish an identity."],
    ["Token valid but account deleted", "401", "The represented identity no longer exists."],
    ["Identity valid but role disallowed", "403", "The server knows the caller but denies the operation."],
    ["Rate threshold exceeded", "429", "The caller must wait before retrying."],
    ["Cookie write from untrusted origin", "403", "The ambient session cannot be used from that site."],
], widths=[2.3, 0.7, 3.85])

doc.add_page_break()

add_heading(doc, "Testing and verification", 1)
add_body(doc, "I verified the module at three levels: security behavior, TypeScript integration, and database-schema validity. I used local tests instead of invoking destructive production routes.")

add_heading(doc, "Automated security coverage", 2)
add_table(doc, ["Test group", "Behavior verified"], [
    ["Role authorization", "Anonymous, deleted, ordinary, administrator, service, and unknown-role behavior."],
    ["Route protection", "Anonymous paper ingestion and method seeding return 401 before controllers run."],
    ["Error propagation", "A valid token does not cause downstream server failures to be mislabeled as 401."],
    ["Token hashing", "The digest is deterministic, differs from the token, and is a 64-character SHA-256 hex value."],
    ["OAuth state", "States are random, provider URLs and cookies agree, and invalid callbacks fail before exchange."],
    ["Rate limiting", "Allowed requests pass, the threshold is enforced, expiry is set once, and 429 is returned."],
    ["CSRF", "Missing and hostile origins fail; production origin, bearer clients, and safe reads pass."],
], widths=[1.65, 5.2])

add_heading(doc, "Verification commands", 2)
add_code(doc, '''npm test
npm run build
npx prisma validate --schema=prisma/schema.prisma''')

add_heading(doc, "Observed result", 2)
add_bullets(doc, [
    "19 tests across six suites passed with zero failures.",
    "tsc --noEmit completed successfully.",
    "Prisma reported that schema.prisma was valid.",
    "A repository scan found no previously exposed Neon password values in the current backend source.",
])

add_heading(doc, "How I reduced regression risk", 2)
add_body(doc, "I added the security suite to the deployment workflow and moved Prisma generation ahead of typechecking. This makes generated types available before compilation and prevents a future change from removing route protections without failing CI. I kept the new tests independent of the live database so authorization tests remain fast and deterministic.")

add_heading(doc, "What remains unverified until deployment", 2)
add_bullets(doc, [
    "Production migration execution against the actual Neon schema.",
    "Cloudflare Worker secrets and OAuth redirect configuration.",
    "Rate limiting against the production Upstash instance.",
    "Operational audit-log ingestion and retention.",
    "End-to-end login, refresh, admin mutation, and service ingestion after rollout.",
])

add_heading(doc, "Debugging and technical decisions", 1)
add_heading(doc, "Downstream errors were being converted into authentication errors", 2)
add_body(doc, "The original authMiddleware placed both token verification and await next() inside one try block. That meant any exception thrown by a controller, authorization lookup, or database operation was caught and returned as 'Invalid token'. While writing the security tests, I added a downstream failure case and exposed this behavior.")
add_code(doc, '''// Problematic shape
try {
  const payload = await verifyAccessToken(token);
  await next();              // downstream errors were caught here
} catch {
  return invalidToken();
}

// Fixed shape
try {
  userId = (await verifyAccessToken(token)).userId;
} catch {
  return invalidToken();
}
await next();                // downstream errors reach normal error handling''')
add_body(doc, "This was important for both security and operations. A 401 should mean the client can correct its authentication. A database outage is a server failure and must not be hidden as a credential problem.")

add_heading(doc, "Existing sessions could not be safely converted", 2)
add_body(doc, "The database contained raw refresh tokens. I considered reading each value and replacing it with a digest, but that migration would still process and preserve the compromised bearer credentials. I chose to delete existing refresh-token rows. This causes a one-time logout, but it establishes a clean security boundary.")

add_heading(doc, "Rate-limit failure behavior required an availability tradeoff", 2)
add_body(doc, "If Redis is unavailable, failing closed would block every login and privileged write even if PostgreSQL and the Worker were healthy. I chose to log the failure and continue. This decision assumes Cloudflare rate controls remain active as the outer defense. In a higher-risk environment, I would consider fail-closed behavior specifically for login after measuring Redis reliability.")

add_heading(doc, "Deployment order mattered", 2)
add_body(doc, "The new middleware queries users.role. Deploying the Worker before adding that column would make privileged requests fail. The role migration must run first, an initial trusted administrator must be assigned, legacy sessions must be invalidated, and only then should the Worker be deployed. I documented this rather than silently adding a risky automatic production migration to the existing workflow.")

add_heading(doc, "The repository test setup was incomplete", 2)
add_body(doc, "The package test command originally failed intentionally, and the older database tests targeted an obsolete five-shard abstraction. I introduced a focused security suite that can run without a production database and connected it to CI. I did not claim that the legacy integration suite was repaired; that remains separate technical debt.")

add_heading(doc, "Current secret removal was not enough", 2)
add_body(doc, "Replacing .env.example removes the values from the current tree, but Git preserves old versions. I documented credential rotation and history cleanup as mandatory deployment prerequisites. Rotation revokes the actual credentials; history cleanup only reduces future exposure.")

add_heading(doc, "Concepts and technologies", 1)
add_heading(doc, "Authentication versus authorization", 2)
add_body(doc, "Authentication establishes identity. Authorization decides whether that identity may perform a specific action. The module keeps these separate: authMiddleware verifies the JWT, while requireRole evaluates a server-side permission rule.")

add_heading(doc, "Role-based access control", 2)
add_body(doc, "RBAC assigns permissions through named roles instead of scattering user-specific checks through controllers. USER handles normal account behavior, ADMIN owns shared catalog administration, and SERVICE represents non-human ingestion with narrower access.")

add_heading(doc, "Least privilege", 2)
add_body(doc, "The SERVICE role illustrates least privilege. The ingestion integration can submit papers but cannot delete or edit unrelated catalog records. A compromised service credential therefore has a smaller impact than an administrator credential.")

add_heading(doc, "JWT and server-side authorization state", 2)
add_body(doc, "JWTs provide signed, stateless identity claims. They are useful for short-lived access tokens, but claims remain valid until expiry. By storing only userId in the token and resolving privileged roles from PostgreSQL, the backend avoids trusting stale role claims.")

add_heading(doc, "Bearer-token hashing", 2)
add_body(doc, "Password hashing protects low-entropy secrets and needs a slow adaptive algorithm such as bcrypt. Refresh tokens are already high-entropy random bearer values, so a fast cryptographic digest such as SHA-256 is appropriate for equality lookup. The security benefit is that the stored digest cannot itself be presented as the refresh token.")

add_heading(doc, "OAuth state", 2)
add_body(doc, "OAuth state links the callback to the browser session that started authorization. It protects against login CSRF and session swapping. The value must be unpredictable, short-lived, stored server-side or in a protected cookie, checked before token exchange, and consumed once.")

add_heading(doc, "CSRF and SameSite", 2)
add_body(doc, "CSRF exists because browsers attach cookies automatically. SameSite=None is required by the current cross-origin frontend and API, so unsafe cookie requests must pass an Origin allowlist. Bearer-token clients are different because another site cannot cause the browser to attach an Authorization header automatically.")

add_heading(doc, "Redis fixed-window rate limiting", 2)
add_body(doc, "A fixed-window limiter increments a counter for a client and time bucket and sets an expiry. It is simple and inexpensive, although requests can burst near a window boundary. Sliding-window or token-bucket algorithms provide smoother behavior but add operational complexity that was unnecessary for the first iteration.")

add_heading(doc, "Middleware composition", 2)
add_body(doc, "Hono middleware provides a pipeline around route handlers. Order is security-sensitive: request context and transport protections run globally; authentication establishes identity; authorization checks the role; rate limiting controls abuse; audit middleware records the outcome; validation and business logic run afterward.")

add_heading(doc, "Prisma migrations", 2)
add_body(doc, "The Prisma schema describes the application model, while SQL migrations change the real database. A schema edit alone is not a deployment. The role migration adds the enum and column, and the second migration intentionally invalidates legacy plaintext sessions.")

add_heading(doc, "Cloudflare Workers considerations", 2)
add_body(doc, "Worker instances are distributed and may be short-lived, so in-memory counters cannot provide a global rate limit. Upstash Redis supplies shared state. Cloudflare's CF-Connecting-IP and CF-Ray headers provide the client and request identifiers used by the middleware and logs.")

add_heading(doc, "Deployment and operational plan", 1)
add_body(doc, "I intentionally separated implementation from production rollout because the release changes the authorization schema and session format. The safe rollout sequence is:")
add_numbered(doc, [
    "Rotate every Neon credential that appeared in the old environment example and inspect access logs.",
    "Remove the old values from repository history and enable secret scanning.",
    "Back up the production database and review the migration against the current schema.",
    "Apply the add_user_roles migration.",
    "Assign ADMIN only explicitly to one trusted account through a controlled database operation.",
    "Apply the refresh-token invalidation migration and communicate the one-time logout.",
    "Confirm Worker JWT, OAuth, Redis, and database secrets in Cloudflare.",
    "Deploy the Worker only after CI passes.",
    "Run smoke tests for anonymous, USER, ADMIN, and SERVICE behavior.",
    "Monitor 401, 403, 429, 500, OAuth failure, and privileged audit events during rollout.",
])

add_heading(doc, "Post-deployment checks", 2)
add_bullets(doc, [
    "Anonymous ingestion and seeding return 401.",
    "A USER token receives 403 for global catalog mutations.",
    "ADMIN can perform reviewed administrative operations.",
    "SERVICE can ingest but cannot update or delete.",
    "OAuth callbacks fail without a matching state cookie.",
    "Refresh rotation stores a digest and does not return raw tokens in JSON.",
    "Untrusted cookie-session origins receive 403.",
    "Repeated credential requests receive 429 and Retry-After.",
    "Audit events contain actor and result metadata but no credentials or payloads.",
])

add_heading(doc, "Future security work outside this module", 2)
add_bullets(doc, [
    "Harden or remove the arbitrary image-proxy endpoint.",
    "Upgrade vulnerable Next.js, Hono, parser, image, and CSS dependencies.",
    "Add Cloudflare WAF rules and persistent audit-log retention.",
    "Validate JWT secret length and required bindings at Worker startup.",
    "Repair legacy integration tests and add staging end-to-end security tests.",
])

doc.add_page_break()

add_heading(doc, "Possible Interview Questions", 1)

questions = [
    ("What was the main security problem?", "Several catalog routes confused authentication with authorization. A valid account could update or delete global data, and ingestion and seeding were publicly callable. I introduced explicit roles and enforced them at the route boundary."),
    ("How did you discover the issue?", "I enumerated every state-changing route and traced it through middleware, controllers, services, and Prisma. Comparing each operation's business impact with its middleware chain made the missing permission checks visible."),
    ("Why is authentication alone insufficient?", "Authentication proves identity. It does not grant permission. An ordinary user can be correctly authenticated and still be forbidden from deleting a shared research paper."),
    ("What is broken function-level authorization?", "It occurs when a server exposes a privileged function without checking whether the caller is allowed to use it. The authenticated paper and method mutations were examples because every valid user received the same capability."),
    ("Why did you choose RBAC?", "The application needed a small, stable permission matrix for ordinary users, administrators, and ingestion services. RBAC made those rules explicit without the complexity of a full policy engine."),
    ("Why did you add a SERVICE role?", "An automated ingestion client should not share full administrator power. SERVICE can ingest papers but cannot update or delete other catalog data, which follows least privilege."),
    ("Why is USER the database default?", "It makes schema migration safe for existing accounts and prevents newly registered accounts from receiving privilege accidentally. Signup and OAuth never accept role input."),
    ("How did you prevent role mass assignment?", "The role field is absent from signup validation and user-creation data. The database supplies USER by default, so a request body cannot promote its own account."),
    ("Why do you check roles in PostgreSQL instead of the JWT?", "Database checks make revocation and demotion effective immediately. A role claim in a JWT could remain valid until token expiry. Privileged writes are infrequent enough that the extra query is justified."),
    ("What would you do if the role query became expensive?", "I would measure it first. If needed, I would add a short-lived cache keyed by user ID and invalidate it when roles change. I would keep PostgreSQL as the source of truth."),
    ("Why return 401 in some cases and 403 in others?", "401 means identity is missing or invalid. 403 means the server knows the identity but the role does not permit the action. Correct semantics help clients and monitoring distinguish the two."),
    ("What does fail closed mean in your middleware?", "If a role is missing, unknown, or not explicitly allowed, access is denied. The middleware does not infer privilege from unexpected data."),
    ("How does requireRole work?", "It reads userId established by authMiddleware, queries the current user's role, validates the role against known values, stores the role in context for downstream logging, and either calls next or returns 401 or 403."),
    ("Why compose middleware at the route?", "The route clearly shows the required controls before business logic. It reduces duplicated controller checks and lets me test identity, authorization, rate limiting, and auditing independently."),
    ("Why hash refresh tokens?", "They are bearer credentials. If the database contains raw values, a read-only breach can become session takeover. A digest supports equality lookup without storing a usable token."),
    ("Why SHA-256 instead of bcrypt for refresh tokens?", "Refresh tokens already have high entropy, so brute-force resistance from a slow password hash is unnecessary. SHA-256 is suitable for deterministic lookup of random tokens. Passwords still need bcrypt because users choose low-entropy values."),
    ("Can an attacker use the stored hash as a refresh token?", "No. The server hashes the presented raw token and compares digests. Presenting the digest produces a different digest and also fails JWT verification."),
    ("Why invalidate existing refresh tokens?", "The old rows stored raw bearer credentials. Migrating them would preserve potentially exposed sessions. Deleting the rows establishes a clean boundary at the cost of one forced sign-in."),
    ("How does refresh rotation work after the change?", "The server verifies the presented JWT, hashes it, finds the digest, validates ownership and expiry, then uses a transaction to delete the old digest and create a new digest. The browser receives new HttpOnly cookies."),
    ("Why remove tokens from the JSON response?", "The browser already authenticates with HttpOnly cookies. Returning the same tokens to JavaScript makes them available to XSS and weakens the cookie boundary."),
    ("What is OAuth state protecting against?", "It protects against login CSRF and session swapping by binding the provider callback to the browser session that initiated authorization."),
    ("Why use separate state cookies for Google and GitHub?", "Concurrent provider flows should not overwrite one another. Provider-specific cookies make each callback validate against the correct initiating flow."),
    ("Why consume the state cookie?", "State should be single-use. Removing the cookie prevents a valid callback value from being replayed through the same browser session."),
    ("Why require verified OAuth email addresses?", "The application links identities by email. Accepting an unverified provider email could associate an attacker-controlled provider identity with another user's local account."),
    ("Why was CSRF relevant?", "Production cookies use SameSite=None because the frontend and API are cross-origin. Browsers attach those cookies automatically, so unsafe requests need an additional trusted-origin check."),
    ("Why exempt bearer-token clients from the cookie Origin check?", "A third-party site cannot make a browser attach an Authorization bearer token automatically. The CSRF risk comes from ambient cookies, while service clients need non-browser API access."),
    ("Why use exact Origin matching?", "Substring checks can trust hostile domains such as localhost.attacker.example. Exact production matching and anchored local/preview patterns avoid that mistake."),
    ("How does the rate limiter work?", "It increments an Upstash Redis counter keyed by operation, client or actor, and fixed time bucket. The first request sets expiry. Requests beyond the threshold receive 429 and Retry-After."),
    ("Why Redis rather than an in-memory Map?", "Cloudflare runs multiple short-lived Worker isolates. An in-memory counter would differ by isolate and disappear during restarts. Redis gives all isolates shared state."),
    ("What is the weakness of a fixed-window limiter?", "A client can burst at the boundary between two windows. A sliding window or token bucket smooths that behavior, but fixed windows were simpler and sufficient for the first control."),
    ("Why does the limiter fail open?", "I did not want a Redis outage to take authentication and catalog administration offline. The middleware logs the failure and relies on Cloudflare as an outer limit. This is an explicit availability tradeoff."),
    ("What did you log for privileged actions?", "Resource, method, path, actor ID, actor role, response status, duration, and Cloudflare request ID. I excluded bodies, cookies, tokens, and secrets."),
    ("How did you avoid leaking internal errors?", "I added a global handler that logs structured diagnostic information and returns a stable generic error with a request ID. Clients do not need ORM stack details."),
    ("What subtle bug did testing uncover?", "authMiddleware wrapped await next in its token-verification try block. Any downstream exception became 401 Invalid token. I narrowed the try block to JWT verification so actual server failures reach the normal error handler."),
    ("How did you test without modifying production data?", "I tested middleware with small Hono applications and mocked role and Redis stores. I also tested route protection at the router boundary. I did not prove destructive findings by calling production mutation endpoints."),
    ("What did the test suite cover?", "Nineteen tests covered identities and roles, public route rejection, downstream error propagation, hashing, OAuth state, rate limiting, and CSRF origin behavior."),
    ("How did you validate database changes?", "I ran Prisma schema validation and kept explicit SQL migrations. The migrations add the enum and role column, then invalidate plaintext refresh-token sessions."),
    ("Why must the migration run before the Worker deployment?", "The new authorization middleware queries users.role. If the application deploys first, that column will not exist and privileged requests will fail."),
    ("Why did you not automatically promote the first existing user?", "Automatic promotion based on creation order or guessed email could grant privilege to the wrong account. The initial administrator must be assigned explicitly through a reviewed operation."),
    ("How did you handle the exposed database credentials?", "I removed them from the current environment template and replaced them with placeholders. I documented rotation and history cleanup because deleting a value from the latest file neither revokes it nor removes old commits."),
    ("What did you change in CI?", "The workflow now generates Prisma before typechecking and runs the security tests before deployment. This turns authorization behavior into a release gate."),
    ("Did you deploy the module?", "No. I completed and verified the code locally. I deliberately left production rollout pending credential rotation, migration review, administrator provisioning, session invalidation, and smoke testing."),
    ("What would you monitor after deployment?", "Rates of 401, 403, 429, and 500 responses; OAuth state failures; Redis limiter failures; privileged audit events; login success rates; and unexpected spikes in catalog writes."),
    ("What would you improve next?", "I would secure the arbitrary image proxy, upgrade vulnerable dependencies, validate required Worker secrets at startup, add persistent audit retention, and repair full staging integration tests."),
    ("How would you extend this beyond three roles?", "I would introduce permissions as named capabilities and map roles to permissions. requireRole could evolve into requirePermission without changing controllers, but I would do that only when the product needs finer policy."),
    ("What was your most important engineering decision?", "Keeping authorization state database-backed for privileged operations. It made role changes immediate, established one authoritative source, and kept access tokens focused on identity."),
    ("What was the main tradeoff?", "The design adds a database lookup to privileged requests and forces one session reset during migration. I accepted those costs for immediate revocation and removal of raw bearer credentials."),
    ("How would you explain the business impact?", "The change prevents anonymous or ordinary accounts from corrupting the research catalog, reduces session-theft impact from a database leak, and gives the team audit evidence and automated regression protection."),
]

for index, (question, answer) in enumerate(questions, 1):
    add_question(doc, index, question, answer)

add_heading(doc, "Final interview checklist", 1)
add_bullets(doc, [
    "I can clearly distinguish authentication, authorization, and ownership.",
    "I can draw the privileged request, OAuth, and refresh-rotation flows.",
    "I can defend database-backed roles and explain their performance tradeoff.",
    "I can explain why refresh tokens use SHA-256 while passwords use bcrypt.",
    "I can explain 401, 403, and 429 response semantics.",
    "I can explain SameSite=None, CSRF, Origin validation, and bearer-client exemptions.",
    "I can describe the middleware error-propagation bug that the tests uncovered.",
    "I can state exactly what was locally verified and what remains for production rollout.",
    "I can describe the forced-logout migration and why it is safer than preserving old sessions.",
    "I can discuss next steps without claiming the module solves every security concern.",
])

add_heading(doc, "Resume-ready description", 2)
add_body(doc, "Implemented a backend security module for a Cloudflare Workers and Hono API, adding database-backed RBAC, least-privilege service access, OAuth state validation, hashed refresh-token rotation, Redis rate limiting, CSRF protection, structured audit logging, Prisma migrations, and automated security tests.")

add_heading(doc, "Closing answer", 2)
add_body(doc, "The part I would emphasize is that I did more than add an admin if-statement. I traced the complete request and session lifecycle, separated identity from permission, designed the migration and operational boundary, and wrote tests around both expected access and failure behavior. I also documented what was not deployed so the release could be completed safely.")

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
doc.save(OUTPUT)
print(OUTPUT)
