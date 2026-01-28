import mongoose from "mongoose";
import { nanoid } from "nanoid";    


const workspaceSchema = new mongoose.Schema({
    workspaceId: {
      type: String,
      unique: true,
      default: () => `ws_${nanoid(10)}`, // Generate: ws_abc123xyz
    },
    name: {
      type: String,
      required: [true, 'Workspace name is required'],
      trim: true,
      maxlength: [100, 'Workspace name cannot exceed 100 characters'],
    },
    teamLeadName: {
      type: String,
      required: [true, 'Team lead name is required'],
      trim: true,
      maxlength: [100, 'Team lead name cannot exceed 100 characters'],
    },
    developers: [
      {
        type: String, // Array of developer IDs
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true, // Adds createdAt and updatedAt
  },
 )

 workspaceSchema.index({workspaceId: 1});
 workspaceSchema.index({isActive:1});


export default mongoose.model("Workspace", workspaceSchema);
