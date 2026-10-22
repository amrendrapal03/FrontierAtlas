// The root layout already applies Inter to <body> (app/layout.tsx), so pages inherit it.
// A second next/font Inter instance here produced a different class hash in the server
// and client bundles of "use client" pages (e.g. /benchmarks), causing hydration errors.
export const atlasUiFont = { className: "" };
