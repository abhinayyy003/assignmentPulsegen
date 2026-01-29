// in app.js
// require("dotenv").config();

var express = require("express");
var router = express.Router();

const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const axios = require("axios");
const FormData = require("form-data");

const userModel = require("../models/users.js");
const videoModel = require("../models/videos.js");

// Environment Variables
const SIGHTENGINE_API_USER = process.env.SIGHTENGINE_API_USER;
const SIGHTENGINE_API_SECRET = process.env.SIGHTENGINE_API_SECRET;
const JWT_SECRET = process.env.JWT_SECRET;
const EMAIL_USER = process.env.EMAIL_USER;
const EMAIL_APP_PASSWORD = process.env.EMAIL_APP_PASSWORD;

// Ensure directories exist
const createDirectories = () => {
  const dirs = ["uploads/temp", "uploads/videos"];
  dirs.forEach((dir) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
};
createDirectories();

// Configure multer for temporary video upload
const upload = multer({
  dest: "uploads/temp/",
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /mp4|avi|mov|wmv|flv|mkv|webm/;
    const extname = allowedTypes.test(
      path.extname(file.originalname).toLowerCase(),
    );
    const mimetype = file.mimetype.startsWith("video/");

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error("Only video files are allowed!"));
    }
  },
});

// GET login page
router.get("/", function (req, res, next) {
  res.render("index", { title: "Login" });
});

// GET create admin page
router.get("/create-admin", function (req, res, next) {
  res.render("createAdmin", { title: "Create Tenant Admin" });
});

// GET admin dashboard page
router.get("/admin-dashboard", function (req, res, next) {
  let token = req.cookies.token;
  if (!token) {
    return res.redirect("/");
  }

  try {
    let decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.role !== "Admin") {
      return res.redirect("/");
    }
    res.render("adminDashboard", {
      title: "Admin Dashboard",
      tenant: decoded.tenant,
      email: decoded.email,
    });
  } catch (error) {
    res.redirect("/");
  }
});

// GET user dashboard page
router.get("/user-dashboard", function (req, res, next) {
  let token = req.cookies.token;
  if (!token) {
    return res.redirect("/");
  }

  try {
    let decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.role !== "User") {
      return res.redirect("/");
    }
    res.render("userDashboard", {
      title: "User Dashboard",
      tenant: decoded.tenant,
      email: decoded.email,
    });
  } catch (error) {
    res.redirect("/");
  }
});

// POST create tenant admin
router.post("/createTenantAdmin", async (req, res) => {
  try {
    let { tenant, email, password } = req.body;

    if (!tenant || !email || !password) {
      return res
        .status(400)
        .json({ error: "Tenant, email, and password are required" });
    }

    let existingAdmin = await userModel.findOne({
      tenant: tenant,
      role: "Admin",
    });
    if (existingAdmin) {
      return res
        .status(400)
        .json({ error: "Admin already exists for this tenant" });
    }

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(password, salt);

    let createdUser = await userModel.create({
      tenant: tenant,
      email: email,
      password: hash,
      role: "Admin",
    });

    let token = jwt.sign(
      { email: email, tenant: tenant, role: "Admin" },
      JWT_SECRET,
    );
    res.cookie("token", token);

    res.status(201).json({
      message: "Admin created successfully",
      redirect: "/admin-dashboard",
      user: {
        tenant: createdUser.tenant,
        email: createdUser.email,
        role: createdUser.role,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST create tenant user
router.post("/createTenantUser", async (req, res) => {
  try {
    let { email } = req.body;

    let token = req.cookies.token;
    if (!token) {
      return res
        .status(401)
        .json({ error: "Unauthorized. Please login as admin" });
    }

    let decoded = jwt.verify(token, JWT_SECRET);

    let admin = await userModel
      .findOne({ email: decoded.email, role: "Admin" })
      .select("+password");
    if (!admin) {
      return res.status(403).json({ error: "Only admins can create users" });
    }

    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    let existingUser = await userModel.findOne({
      tenant: admin.tenant,
      email: email,
    });
    if (existingUser) {
      return res
        .status(400)
        .json({ error: "User already exists in this tenant" });
    }

    const newPassword = generateSecurePassword(12);

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(newPassword, salt);

    let createdUser = await userModel.create({
      tenant: admin.tenant,
      email: email,
      password: hash,
      role: "User",
    });

    await sendCredentialsEmail(email, admin.tenant, newPassword);

    res.status(201).json({
      message: "User created successfully. Credentials sent to email.",
      user: {
        tenant: createdUser.tenant,
        email: createdUser.email,
        role: createdUser.role,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST login
router.post("/login", async (req, res) => {
  try {
    let { tenant, email, password } = req.body;

    if (!tenant || !email || !password) {
      return res
        .status(400)
        .json({ error: "Tenant, email, and password are required" });
    }

    let user = await userModel
      .findOne({ tenant: tenant, email: email })
      .select("+password");
    if (!user) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    let token = jwt.sign(
      { email: email, tenant: tenant, role: user.role },
      JWT_SECRET,
    );
    res.cookie("token", token);

    res.status(200).json({
      message: "Login successful",
      redirect: user.role === "Admin" ? "/admin-dashboard" : "/user-dashboard",
      user: {
        tenant: user.tenant,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST upload video, Upload to multer, save to DB, process with Sightengine
router.post("/upload-video", upload.single("video"), async (req, res) => {
  let videoRecord = null;

  try {
    let token = req.cookies.token;
    if (!token) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(401).json({ error: "Unauthorized. Please login" });
    }

    let decoded = jwt.verify(token, JWT_SECRET);

    if (decoded.role !== "User") {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(403).json({ error: "Only users can upload videos" });
    }

    if (!req.file) {
      return res.status(400).json({ error: "No video file uploaded" });
    }

    // Step 1: Move file from temp to permanent storage
    const tempPath = req.file.path;
    const fileName =
      "video-" +
      Date.now() +
      "-" +
      Math.round(Math.random() * 1e9) +
      path.extname(req.file.originalname);
    const finalPath = path.join("uploads/videos/", fileName);

    fs.renameSync(tempPath, finalPath);

    console.log("Video saved to file system:", finalPath);

    // Step 2: Create video record in database with 'processing' status
    videoRecord = await videoModel.create({
      tenant: decoded.tenant,
      uploadedBy: decoded.email,
      originalName: req.file.originalname,
      fileName: fileName,
      filePath: finalPath,
      fileSize: req.file.size,
      status: "processing",
      moderationScore: 0,
      framesAnalyzed: 0,
      issues: [],
    });

    console.log("✓ Video record created in DB:", videoRecord._id);

    // Step 3: Start Sightengine analysis (in background)
    processVideoWithSightengine(videoRecord._id, finalPath);

    // Step 4: Return immediate response
    res.status(201).json({
      message: "Video uploaded successfully. Processing started.",
      videoId: videoRecord._id,
      status: "processing",
    });
  } catch (error) {
    console.error("Upload error:", error);

    // Cleanup on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    if (videoRecord && fs.existsSync(videoRecord.filePath)) {
      fs.unlinkSync(videoRecord.filePath);
      await videoModel.deleteOne({ _id: videoRecord._id });
    }

    res.status(500).json({ error: error.message });
  }
});

// Background processing with Sightengine API
async function processVideoWithSightengine(videoId, videoPath) {
  try {
    console.log("Starting Sightengine analysis for video:", videoId);

    // Prepare form data
    const formData = new FormData();
    formData.append("media", fs.createReadStream(videoPath));
    formData.append("models", "nudity,wad,offensive,gore,text");
    formData.append("api_user", SIGHTENGINE_API_USER);
    formData.append("api_secret", SIGHTENGINE_API_SECRET);

    // Call Sightengine API
    const response = await axios.post(
      "https://api.sightengine.com/1.0/video/check-sync.json",
      formData,
      {
        headers: {
          ...formData.getHeaders(),
        },
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
        timeout: 300000, // 5 minutes timeout
      },
    );

    console.log("✓ Sightengine API response received");

    const result = response.data;

    // Analyze results
    let isSafe = true;
    let issues = [];
    let totalFrames = 0;
    let maxScore = 0;

    if (result.data && result.data.frames) {
      totalFrames = result.data.frames.length;

      result.data.frames.forEach((frame) => {
        // Check for nudity
        if (frame.nudity && frame.nudity.raw > 0.6) {
          isSafe = false;
          issues.push({
            type: "nudity",
            confidence: frame.nudity.raw,
            timestamp: frame.time,
          });
          maxScore = Math.max(maxScore, frame.nudity.raw);
        }

        // Check for weapons
        if (frame.weapon > 0.6) {
          isSafe = false;
          issues.push({
            type: "weapons",
            confidence: frame.weapon,
            timestamp: frame.time,
          });
          maxScore = Math.max(maxScore, frame.weapon);
        }

        // Check for drugs
        if (frame.drugs > 0.6) {
          isSafe = false;
          issues.push({
            type: "drugs",
            confidence: frame.drugs,
            timestamp: frame.time,
          });
          maxScore = Math.max(maxScore, frame.drugs);
        }

        // Check for alcohol
        if (frame.alcohol > 0.6) {
          isSafe = false;
          issues.push({
            type: "alcohol",
            confidence: frame.alcohol,
            timestamp: frame.time,
          });
          maxScore = Math.max(maxScore, frame.alcohol);
        }

        // Check for offensive content
        if (frame.offensive && frame.offensive.prob > 0.6) {
          isSafe = false;
          issues.push({
            type: "offensive",
            confidence: frame.offensive.prob,
            timestamp: frame.time,
          });
          maxScore = Math.max(maxScore, frame.offensive.prob);
        }

        // Check for gore/violence
        if (frame.gore && frame.gore.prob > 0.6) {
          isSafe = false;
          issues.push({
            type: "gore",
            confidence: frame.gore.prob,
            timestamp: frame.time,
          });
          maxScore = Math.max(maxScore, frame.gore.prob);
        }
      });
    }

    // Calculate moderation score (inverse of max issue score)
    const moderationScore = isSafe ? 0.95 : Math.max(0.1, 1 - maxScore);

    // Update database
    await videoModel.findByIdAndUpdate(videoId, {
      status: isSafe ? "safe" : "flagged",
      moderationScore: moderationScore,
      framesAnalyzed: totalFrames,
      issues: issues,
      processedDate: new Date(),
    });

    console.log(
      `✓ Video ${videoId} processed: ${isSafe ? "SAFE" : "FLAGGED"} (${issues.length} issues)`,
    );
  } catch (error) {
    console.error(
      "Sightengine processing error:",
      error.response?.data || error.message,
    );

    // Mark as flagged if processing fails
    await videoModel.findByIdAndUpdate(videoId, {
      status: "flagged",
      moderationScore: 0,
      framesAnalyzed: 0,
      issues: [
        {
          type: "processing_error",
          confidence: 1.0,
          timestamp: 0,
          message: error.message,
        },
      ],
      processedDate: new Date(),
    });
  }
}

// GET video processing status, Poll this endpoint
router.get("/video-status/:videoId", async (req, res) => {
  try {
    let token = req.cookies.token;
    if (!token) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    let decoded = jwt.verify(token, JWT_SECRET);

    const video = await videoModel.findOne({
      _id: req.params.videoId,
      tenant: decoded.tenant,
    });

    if (!video) {
      return res.status(404).json({ error: "Video not found" });
    }

    res.json({
      videoId: video._id,
      status: video.status,
      originalName: video.originalName,
      moderationScore: video.moderationScore,
      framesAnalyzed: video.framesAnalyzed,
      issues: video.issues,
      uploadDate: video.uploadDate,
      processedDate: video.processedDate,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET all videos for user with filter
router.get("/my-videos", async (req, res) => {
  try {
    let token = req.cookies.token;
    if (!token) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    let decoded = jwt.verify(token, JWT_SECRET);

    const filter = req.query.filter; // all,safe,flagged,processing

    let query = {
      tenant: decoded.tenant,
      uploadedBy: decoded.email,
    };

    if (filter && filter !== "all") {
      query.status = filter;
    }

    const videos = await videoModel.find(query).sort({ uploadDate: -1 });

    res.json({
      videos: videos.map((v) => ({
        id: v._id,
        originalName: v.originalName,
        fileName: v.fileName,
        status: v.status,
        moderationScore: v.moderationScore,
        framesAnalyzed: v.framesAnalyzed,
        fileSize: v.fileSize,
        uploadDate: v.uploadDate,
        processedDate: v.processedDate,
        issuesCount: v.issues.length,
      })),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET stream video with HTTP range requests
router.get("/stream-video/:videoId", async (req, res) => {
  try {
    let token = req.cookies.token;
    if (!token) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    let decoded = jwt.verify(token, JWT_SECRET);

    const video = await videoModel.findOne({
      _id: req.params.videoId,
      tenant: decoded.tenant,
    });

    if (!video) {
      return res.status(404).json({ error: "Video not found" });
    }

    const videoPath = video.filePath;

    if (!fs.existsSync(videoPath)) {
      return res.status(404).json({ error: "Video file not found on server" });
    }

    const stat = fs.statSync(videoPath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
      // Handle range request (streaming)
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = end - start + 1;
      const file = fs.createReadStream(videoPath, { start, end });
      const head = {
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Accept-Ranges": "bytes",
        "Content-Length": chunksize,
        "Content-Type": "video/mp4",
      };
      res.writeHead(206, head);
      file.pipe(res);
    } else {
      // No range, send entire file
      const head = {
        "Content-Length": fileSize,
        "Content-Type": "video/mp4",
      };
      res.writeHead(200, head);
      fs.createReadStream(videoPath).pipe(res);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE video
router.delete("/delete-video/:videoId", async (req, res) => {
  try {
    let token = req.cookies.token;
    if (!token) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    let decoded = jwt.verify(token, JWT_SECRET);

    const video = await videoModel.findOne({
      _id: req.params.videoId,
      tenant: decoded.tenant,
      uploadedBy: decoded.email,
    });

    if (!video) {
      return res.status(404).json({ error: "Video not found" });
    }

    // Delete file from disk
    if (fs.existsSync(video.filePath)) {
      fs.unlinkSync(video.filePath);
    }

    // Delete from database
    await videoModel.deleteOne({ _id: video._id });

    res.json({ message: "Video deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET logout
router.get("/logout", (req, res) => {
  res.clearCookie("token");
  res.redirect("/");
});

// Helper functions
function generateSecurePassword(length) {
  const characters =
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz~!@-#$";
  const randomBytes = crypto.randomBytes(length);
  let password = "";
  for (let i = 0; i < length; i++) {
    password += characters[randomBytes[i] % characters.length];
  }
  return password;
}

async function sendCredentialsEmail(userEmail, tenant, password) {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
    auth: {
      user: EMAIL_USER,
      pass: EMAIL_APP_PASSWORD,
    },
  });

  await transporter.sendMail({
    from: EMAIL_USER,
    to: userEmail,
    subject: "Your Account Credentials - " + tenant,
    html: `
      <h2>Welcome to ${tenant}!</h2>
      <p>Your account has been created successfully. Here are your login credentials:</p>
      <div style="background: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0;">
        <p><strong>Tenant:</strong> ${tenant}</p>
        <p><strong>Email:</strong> ${userEmail}</p>
        <p><strong>Password:</strong> ${password}</p>
      </div>
      <p style="color: #999; font-size: 12px;">Please keep these credentials secure.</p>
    `,
  });
}

// admin
// Admin-specific routes to add to your index.js file

// GET all users in admin's tenant
router.get("/admin/all-users", async (req, res) => {
  try {
    let token = req.cookies.token;
    if (!token) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    let decoded = jwt.verify(token, JWT_SECRET);

    // Verify user is admin
    if (decoded.role !== "Admin") {
      return res.status(403).json({ error: "Only admins can view all users" });
    }

    // Find all users in the admin's tenant
    const users = await userModel
      .find({ tenant: decoded.tenant })
      .sort({ createdAt: -1 })
      .select("-password");

    res.json({
      users: users.map((u) => ({
        id: u._id,
        email: u.email,
        role: u.role,
        createdAt: u.createdAt,
      })),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE user by admin
router.delete("/admin/delete-user/:userId", async (req, res) => {
  try {
    let token = req.cookies.token;
    if (!token) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    let decoded = jwt.verify(token, JWT_SECRET);

    // Verify user is admin
    if (decoded.role !== "Admin") {
      return res.status(403).json({ error: "Only admins can delete users" });
    }

    // Find the user to delete
    const userToDelete = await userModel.findOne({
      _id: req.params.userId,
      tenant: decoded.tenant,
    });

    if (!userToDelete) {
      return res.status(404).json({ error: "User not found" });
    }

    // Prevent admin from deleting themselves
    if (userToDelete.email === decoded.email) {
      return res.status(400).json({ error: "Cannot delete your own account" });
    }

    // Prevent deleting other admins
    if (userToDelete.role === "Admin") {
      return res.status(400).json({ error: "Cannot delete admin users" });
    }

    // Delete user
    await userModel.deleteOne({ _id: userToDelete._id });

    // Optional: Also delete all videos uploaded by this user
    const deletedVideos = await videoModel.find({
      tenant: decoded.tenant,
      uploadedBy: userToDelete.email,
    });

    // Delete video files from disk
    for (const video of deletedVideos) {
      if (fs.existsSync(video.filePath)) {
        fs.unlinkSync(video.filePath);
      }
    }

    // Delete video records from database
    await videoModel.deleteMany({
      tenant: decoded.tenant,
      uploadedBy: userToDelete.email,
    });

    res.json({
      message: "User deleted successfully",
      videosDeleted: deletedVideos.length,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET all videos in admin's tenant
router.get("/admin/all-videos", async (req, res) => {
  try {
    let token = req.cookies.token;
    if (!token) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    let decoded = jwt.verify(token, JWT_SECRET);

    // Verify user is admin
    if (decoded.role !== "Admin") {
      return res.status(403).json({ error: "Only admins can view all videos" });
    }

    const filter = req.query.filter; // all, safe, flagged, processing

    let query = {
      tenant: decoded.tenant,
    };

    if (filter && filter !== "all") {
      query.status = filter;
    }

    const videos = await videoModel.find(query).sort({ uploadDate: -1 });

    // Calculate stats
    const allVideos = await videoModel.find({ tenant: decoded.tenant });
    const stats = {
      total: allVideos.length,
      safe: allVideos.filter((v) => v.status === "safe").length,
      flagged: allVideos.filter((v) => v.status === "flagged").length,
      processing: allVideos.filter((v) => v.status === "processing").length,
    };

    res.json({
      stats: stats,
      videos: videos.map((v) => ({
        id: v._id,
        originalName: v.originalName,
        fileName: v.fileName,
        uploadedBy: v.uploadedBy,
        status: v.status,
        moderationScore: v.moderationScore,
        framesAnalyzed: v.framesAnalyzed,
        fileSize: v.fileSize,
        uploadDate: v.uploadDate,
        processedDate: v.processedDate,
        issuesCount: v.issues.length,
      })),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE video by admin
router.delete("/admin/delete-video/:videoId", async (req, res) => {
  try {
    let token = req.cookies.token;
    if (!token) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    let decoded = jwt.verify(token, JWT_SECRET);

    // Verify user is admin
    if (decoded.role !== "Admin") {
      return res.status(403).json({ error: "Only admins can delete videos" });
    }

    const video = await videoModel.findOne({
      _id: req.params.videoId,
      tenant: decoded.tenant,
    });

    if (!video) {
      return res.status(404).json({ error: "Video not found" });
    }

    // Delete file from disk
    if (fs.existsSync(video.filePath)) {
      fs.unlinkSync(video.filePath);
    }

    // Delete from database
    await videoModel.deleteOne({ _id: video._id });

    res.json({ message: "Video deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
