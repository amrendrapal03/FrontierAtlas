export const isAllowedFrontendOrigin = (origin: string): boolean => {
  const isLocal = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  const isProduction = origin === "https://frontieratlas.co";
  const isPreview = /^https:\/\/[a-z0-9-]+\.frontieratlas\.pages\.dev$/.test(origin);

  return isLocal || isProduction || isPreview;
};
