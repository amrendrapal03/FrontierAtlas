// Provider-neutral for v1. Real Groq/OpenAI in Phase 2.
export async function getReply(message: string): Promise<string> {
  return `Backend connected. You said: "${message}". Real AI (Groq) + paper context coming next.`;
}