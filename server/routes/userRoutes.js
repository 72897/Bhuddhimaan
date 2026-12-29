import express from "express";
import { auth } from "../middleware/auth.js";
import {
  getCreationContent,
  getPublishedCreations,
  getUserCreations,
  toggleLikeCreations,
} from "../controllers/userController.js";

const userRouter = express.Router();

userRouter.get("/get-user-creations", auth, getUserCreations);
userRouter.get("/get-published-creations", auth, getPublishedCreations);
userRouter.get("/creations/:id/content", auth, getCreationContent);
userRouter.post("/toggle-like-creations", auth, toggleLikeCreations);

export default userRouter;
