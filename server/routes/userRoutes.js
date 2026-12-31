import express from "express";
import { auth } from "../middleware/auth.js";
import {
  deleteCreation,
  getCreationContent,
  getPublishedCreations,
  getUsage,
  getUserCreations,
  setCreationPublished,
  toggleLikeCreations,
} from "../controllers/userController.js";

const userRouter = express.Router();

userRouter.get("/get-user-creations", auth, getUserCreations);
userRouter.get("/get-published-creations", auth, getPublishedCreations);
userRouter.get("/creations/:id/content", auth, getCreationContent);
userRouter.get("/usage", auth, getUsage);
userRouter.patch("/creations/:id", auth, setCreationPublished);
userRouter.delete("/creations/:id", auth, deleteCreation);
userRouter.post("/toggle-like-creations", auth, toggleLikeCreations);

export default userRouter;
