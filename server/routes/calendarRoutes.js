import express from "express";
import { auth } from "../middleware/auth.js";
import {
  createPost,
  deletePost,
  getPosts,
  importPosts,
  updatePost,
} from "../controllers/calendarController.js";

const calendarRouter = express.Router();

calendarRouter.use(auth);

calendarRouter.get("/", getPosts);
calendarRouter.post("/", createPost);
calendarRouter.post("/import", importPosts);
calendarRouter.put("/:id", updatePost);
calendarRouter.delete("/:id", deletePost);

export default calendarRouter;
