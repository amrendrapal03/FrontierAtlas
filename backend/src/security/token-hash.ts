const encoder = new TextEncoder();

/**
 * Refresh tokens are bearer credentials. Persist only a one-way digest so a
 * database read cannot be turned directly into authenticated sessions.
 */
export const hashRefreshToken = async (token: string): Promise<string> => {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(token));

  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
};
