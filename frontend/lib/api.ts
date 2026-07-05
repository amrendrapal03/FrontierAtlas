const isDev = process.env.NODE_ENV === "development";
const defaultApiUrl = isDev ? "http://127.0.0.1:8787" : "/api"; // In production, fallback to relative path (or ensure NEXT_PUBLIC_API_URL is set)
const API_BASE = (process.env.NEXT_PUBLIC_API_URL || defaultApiUrl).replace(/\/$/, "");
export async function fetchApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE}${path}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.status} ${response.statusText}`);
  }

  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch (error) {
    console.error(`[fetchApi] JSON parse error on ${url}. Status: ${response.status}. Body text: "${text.substring(0, 100)}..."`);
    throw error;
  }
}
