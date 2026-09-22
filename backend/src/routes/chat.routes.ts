import { Hono } from "hono";
import * as chatController from "../controllers/chat.controller.js";
const chatRoutes = new Hono();
chatRoutes.get("/", chatController.listChats as any);
chatRoutes.post("/", chatController.sendMessage as any);
export default chatRoutes;