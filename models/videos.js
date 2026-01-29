const mongoose = require("mongoose");

const videoSchema = mongoose.Schema({
  tenant: {
    type: String,
    required: [true, "Tenant is required"],
    index: true,
  },
  uploadedBy: {
    type: String,
    required: [true, "Uploaded by email is required"],
    index: true,
  },
  originalName: {
    type: String,
    required: [true, "Original file name is required"],
  },
  fileName: {
    type: String,
    required: [true, "File name is required"],
    unique: true,
  },
  filePath: {
    type: String,
    required: [true, "File path is required"],
  },
  fileSize: {
    type: Number,
    required: [true, "File size is required"],
  },
  duration: {
    type: Number,
    default: 0,
  },
  status: {
    type: String,
    enum: ["processing", "safe", "flagged"],
    default: "processing",
    index: true,
  },
  moderationScore: {
    type: Number,
    default: 0,
    min: 0,
    max: 1,
  },
  framesAnalyzed: {
    type: Number,
    default: 0,
  },
  issues: [
    {
      type: {
        type: String,
        enum: [
          "nudity",
          "weapons",
          "drugs",
          "alcohol",
          "offensive",
          "gore",
          "processing_error",
        ],
      },
      confidence: {
        type: Number,
        min: 0,
        max: 1,
      },
      timestamp: {
        type: Number,
        default: 0,
      },
      message: {
        type: String,
      },
    },
  ],
  uploadDate: {
    type: Date,
    default: Date.now,
    index: true,
  },
  processedDate: {
    type: Date,
  },
});

// Compound indexes for efficient queries
videoSchema.index({ tenant: 1, uploadedBy: 1 });
videoSchema.index({ tenant: 1, status: 1 });
videoSchema.index({ tenant: 1, uploadDate: -1 });

module.exports = mongoose.model("video", videoSchema);
