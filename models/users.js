const mongoose = require("mongoose");
mongoose.connect("mongodb://localhost:27017/assignmentPulsegen");

const userSchema = mongoose.Schema({
  tenant: {
    type: String,
    required: [true, "Tenant is required"],
    trim: true,
    minlength: [3, "Tenant must be at least 3 characters"],
    maxlength: [30, "Tenant cannot exceed 30 characters"],
    index: true,
  },
  email: {
    type: String,
    required: [true, "Email is required"],
    lowercase: true,
    trim: true,
    match: [
      /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
      "Please provide a valid email",
    ],
    index: true,
  },
  password: {
    type: String,
    required: [true, "Password is required"],
    minlength: [6, "Password must be at least 6 characters"],
    select: false, // Don't return password by default in queries
  },
  role: {
    type: String,
    enum: ["Admin", "User"],
    default: "User",
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Compound index for tenant + email uniqueness
userSchema.index({ tenant: 1, email: 1 }, { unique: true });

module.exports = mongoose.model("user", userSchema);
