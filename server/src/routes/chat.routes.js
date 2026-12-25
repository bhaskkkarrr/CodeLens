import express from "express";
import * as chatController from "../controllers/chat.controller.js";
import { isVerified } from "../middleware/isVerified.middleware.js";

const chatRouter = express.Router();

chatRouter.get("/c/:repoId", isVerified, chatController.getChat);
chatRouter.get("/chats", isVerified, chatController.allChats);
chatRouter.post("/ask-question", isVerified, chatController.ask_questions)

export default chatRouter;
