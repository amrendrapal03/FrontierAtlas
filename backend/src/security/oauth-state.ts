const STATE_BYTES = 32;

export const createOAuthState = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(STATE_BYTES));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
};

/** Constant-time comparison for the state values after a cheap length check. */
export const isValidOAuthState = (
  expected: string | undefined,
  received: string | undefined,
): boolean => {
  if (!expected || !received || expected.length !== received.length) {
    return false;
  }

  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= expected.charCodeAt(index) ^ received.charCodeAt(index);
  }

  return difference === 0;
};
