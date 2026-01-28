import express from "express";
import { createWorkspace, getWorkspace, getWorkspaceSummary } from "../controllers/workspace.controller.js";

const router = express.Router();

// Create workspace
router.post("/", createWorkspace);

// Get workspace
router.get("/:workspaceId", getWorkspace);

// Get workspace summary
router.get("/:workspaceId/summary", getWorkspaceSummary);

export default router;