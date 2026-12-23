import mongoose from "mongoose";
const repoSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "UserId is required"],
    },
    githubRepoId: {
      type: String,
      required: [true, "Repository ID is required"],
    },
    githubOwner: String,
    githubName: String,
    htmlUrl: {
      type: String,
      required: true
    },

    githubRepoUrl: {
      type: String,
      default: null,
    },

    defaultBranch: {
      type: String,
    },

    visibility: {
      type: String,
      enum: ["public", "private"],
    },

    // Ingestion information
    status: {
      type: String,
      enum: [
        "queued",
        "cloning",
        "scanning",
        "parsing",
        "chunking",
        "embedding",
        "storing",
        "completed",
        "failed"
      ],
      default: "queued",
      index: true
    },

    indexedCommitSha: {
      type: String,
      default: null
    },

    lastIndexedAt: {
      type: Date,
      default: null
    },
    indexingProgress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    stats: {
      totalFiles: {
        type: Number,
        default: 0
      },
      processedFiles: {
        type: Number,
        default: 0
      },
      skippedFiles: {
        type: Number,
        default: 0
      },
      totalChunks: {
        type: Number,
        default: 0
      }
    },
    error: {
      message: {
        type: String,
        default: null
      },
      occurredAt: {
        type: Date,
        default: null
      }
    }

  },
  { timestamps: true },
);

const RepositoryModel = mongoose.model("Repositories", repoSchema);
export default RepositoryModel;
