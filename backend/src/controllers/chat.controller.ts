import { Context } from "hono";
import * as chatService from "../services/chat.service.js";
import { sendMessageSchema } from "../validators/chat.validator.js";
export const listChats = async (c: Context) => {
  return c.json({ status: "success", data: [] });
};
export const sendMessage = async (c: Context) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = sendMessageSchema.safeParse(body);
  if (!parsed.success) return c.json({ status: "error", message: "message is required" }, 400);
  const reply = await chatService.getReply(parsed.data.message);
  return c.json({ status: "success", data: { reply } });
};