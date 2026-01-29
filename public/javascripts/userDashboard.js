const lenis = new Lenis({
  duration: 1.2,
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  smoothWheel: true,
});

function raf(time) {
  lenis.raf(time);
  requestAnimationFrame(raf);
}
requestAnimationFrame(raf);

let currentFilter = "all";
let processingVideoId = null;
let pollInterval = null;

document.getElementById("videoFile").addEventListener("change", function (e) {
  const file = e.target.files[0];
  const fileNameDisplay = document.getElementById("fileName");
  const uploadBtn = document.getElementById("uploadBtn");

  if (file) {
    const fileSize = (file.size / (1024 * 1024)).toFixed(2);
    fileNameDisplay.textContent = `${file.name} (${fileSize} MB)`;
    fileNameDisplay.style.display = "block";
    uploadBtn.style.display = "inline-block";
  }
});

document
  .getElementById("uploadBtn")
  .addEventListener("click", async function () {
    const fileInput = document.getElementById("videoFile");
    const file = fileInput.files[0];

    if (!file) {
      alert("Please select a video file");
      return;
    }

    if (file.size > 100 * 1024 * 1024) {
      alert("File too large. Maximum size is 100MB");
      return;
    }

    const formData = new FormData();
    formData.append("video", file);

    const uploadBtn = document.getElementById("uploadBtn");
    const progressContainer = document.getElementById("progressContainer");
    const progressFill = document.getElementById("progressFill");
    const progressText = document.getElementById("progressText");
    const processingStatus = document.getElementById("processingStatus");
    const fileLabel = document.querySelector(".file-label");

    uploadBtn.disabled = true;
    uploadBtn.textContent = "Uploading...";
    progressContainer.style.display = "block";
    fileLabel.style.pointerEvents = "none";
    fileLabel.style.opacity = "0.5";

    try {
      let progress = 0;
      const progressInterval = setInterval(() => {
        progress += 5;
        if (progress <= 90) {
          progressFill.style.width = progress + "%";
          progressText.textContent = `Uploading... ${progress}%`;
        }
      }, 150);

      const response = await fetch("/upload-video", {
        method: "POST",
        body: formData,
      });

      clearInterval(progressInterval);
      progressFill.style.width = "100%";
      progressText.textContent = "Upload complete";

      const data = await response.json();

      if (response.ok) {
        setTimeout(() => {
          progressContainer.style.display = "none";
          processingStatus.style.display = "block";
        }, 1000);

        processingVideoId = data.videoId;
        startPolling();

        fileInput.value = "";
        document.getElementById("fileName").style.display = "none";
        uploadBtn.style.display = "none";
        fileLabel.style.pointerEvents = "auto";
        fileLabel.style.opacity = "1";
      } else {
        alert(data.error || "Upload failed");
        uploadBtn.disabled = false;
        uploadBtn.textContent = "Upload & Analyze";
        progressContainer.style.display = "none";
        fileLabel.style.pointerEvents = "auto";
        fileLabel.style.opacity = "1";
      }
    } catch (error) {
      alert("Network error: " + error.message);
      uploadBtn.disabled = false;
      uploadBtn.textContent = "Upload & Analyze";
      progressContainer.style.display = "none";
      fileLabel.style.pointerEvents = "auto";
      fileLabel.style.opacity = "1";
    }
  });

function startPolling() {
  if (pollInterval) clearInterval(pollInterval);

  pollInterval = setInterval(async () => {
    try {
      const response = await fetch(`/video-status/${processingVideoId}`);
      const data = await response.json();

      if (data.status !== "processing") {
        clearInterval(pollInterval);
        document.getElementById("processingStatus").style.display = "none";
        document.getElementById("uploadBtn").disabled = false;
        document.getElementById("uploadBtn").textContent = "Upload & Analyze";

        showNotification(
          `Video ${data.status.toUpperCase()}`,
          data.status === "safe" ? "success" : "error",
        );

        loadVideos(currentFilter);
      }
    } catch (error) {
      console.error("Polling error:", error);
    }
  }, 2000);
}

function showNotification(message, type = "success") {
  const notification = document.createElement("div");
  notification.style.cssText = `
          position: fixed;
          top: 20px;
          right: 20px;
          background: ${type === "success" ? "var(--accent-green)" : "var(--accent-red)"};
          color: ${type === "success" ? "var(--base-300)" : "var(--base-100)"};
          padding: 1rem 1.5rem;
          border-radius: 0.5rem;
          box-shadow: 0 4px 15px rgba(0,0,0,0.3);
          z-index: 10000;
          font-family: "Barlow Condensed", sans-serif;
          font-weight: 700;
          font-size: 1.125rem;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        `;
  notification.textContent = message;
  document.body.appendChild(notification);
  setTimeout(() => notification.remove(), 3000);
}

document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", function () {
    document
      .querySelectorAll(".filter-btn")
      .forEach((b) => b.classList.remove("active"));
    this.classList.add("active");
    currentFilter = this.dataset.filter;
    loadVideos(currentFilter);
  });
});

async function loadVideos(filter = "all") {
  try {
    const response = await fetch(`/my-videos?filter=${filter}`);
    const data = await response.json();

    const videosGrid = document.getElementById("videosGrid");
    const emptyState = document.getElementById("emptyState");
    const videoCount = document.getElementById("videoCount");

    videoCount.textContent = `${data.videos.length} video${data.videos.length !== 1 ? "s" : ""}`;

    if (data.videos.length === 0) {
      videosGrid.innerHTML = "";
      emptyState.style.display = "block";
    } else {
      emptyState.style.display = "none";
      videosGrid.innerHTML = data.videos
        .map(
          (video) => `
            <div class="video-card">
              <div class="video-thumbnail" onclick="openVideo('${video.id}')">
                <div class="play-icon">▶</div>
              </div>
              <div class="video-info">
                <div class="video-title" title="${video.originalName}">${video.originalName}</div>
                <div class="video-meta">
                  <span>${formatFileSize(video.fileSize)}</span>
                  <span class="status-badge status-${video.status}">${video.status}</span>
                </div>
                <div class="video-details">
                  ${
                    video.status === "safe"
                      ? `<div>Safety Score: ${(video.moderationScore * 100).toFixed(0)}%</div>
                    <div>Frames Analyzed: ${video.framesAnalyzed}</div>`
                      : ""
                  }
                  ${
                    video.status === "flagged"
                      ? `<div>Issues: ${video.issuesCount}</div>
                    <div>Frames Analyzed: ${video.framesAnalyzed}</div>`
                      : ""
                  }
                  ${video.status === "processing" ? `<div>Processing in progress</div>` : ""}
                  <div style="margin-top: 0.5rem;">${formatDate(video.uploadDate)}</div>
                </div>
                <div class="video-actions">
                  <button class="action-btn btn-watch" onclick="openVideo('${video.id}')" ${video.status === "processing" ? "disabled" : ""}>
                    ${video.status === "processing" ? "Processing" : "Watch"}
                  </button>
                  <button class="action-btn btn-delete" onclick="deleteVideo('${video.id}')">Delete</button>
                </div>
              </div>
            </div>
          `,
        )
        .join("");
    }
  } catch (error) {
    console.error("Error loading videos:", error);
    alert("Error loading videos. Please refresh the page.");
  }
}

async function openVideo(videoId) {
  try {
    const response = await fetch(`/video-status/${videoId}`);
    const data = await response.json();

    if (data.status === "processing") {
      alert("Video is still being processed. Please wait.");
      return;
    }

    const modal = document.getElementById("videoModal");
    const modalVideo = document.getElementById("modalVideo");
    const modalInfo = document.getElementById("modalInfo");

    modalVideo.src = `/stream-video/${videoId}`;
    modalVideo.load();

    modalInfo.innerHTML = `
      <h3>${data.originalName}</h3>
      <div class="info-grid">
        <div class="info-item">
          <div class="info-label">Status</div>
          <div class="info-value">
            <span class="status-badge status-${data.status}">${data.status}</span>
          </div>
        </div>
        <div class="info-item">
          <div class="info-label">Safety Score</div>
          <div class="info-value">${(data.moderationScore * 100).toFixed(1)}%</div>
        </div>
        <div class="info-item">
          <div class="info-label">Frames Analyzed</div>
          <div class="info-value">${data.framesAnalyzed}</div>
        </div>
        <div class="info-item">
          <div class="info-label">Upload Date</div>
          <div class="info-value">${formatDate(data.uploadDate)}</div>
        </div>
      </div>
      ${
        data.issues && data.issues.length > 0
          ? `
        <div class="issues-section">
          <h4>Detected Issues</h4>
          ${data.issues
            .map(
              (issue) => `
            <div class="issue-item">
              <div>
                <strong>${issue.type.toUpperCase()}</strong> 
                <span style="color: rgba(20,20,20,0.7);">at ${issue.timestamp.toFixed(1)}s</span>
              </div>
              <span style="color: var(--accent-red); font-weight: 700;">
                ${(issue.confidence * 100).toFixed(0)}%
              </span>
            </div>
          `,
            )
            .join("")}
        </div>
      `
          : data.status === "safe"
            ? `
        <div style="background: rgba(74,222,128,0.2); padding: 1.5rem; border-radius: 1rem; text-align: center; border: 2px solid var(--accent-green); margin-top: 2rem;">
          <h4 style="font-size: 1.5rem; font-weight: 700; text-transform: uppercase; margin: 0;">No Issues Detected</h4>
          <p style="margin-top: 0.75rem; margin-bottom: 0; font-size: 1.125rem; font-weight: 500;">This video passed all safety checks</p>
        </div>
      `
            : ""
      }
    `;

    modal.style.display = "block";

    // STOP Lenis and destroy it temporarily
    lenis.destroy();
    document.body.style.overflow = "hidden";
  } catch (error) {
    alert("Error loading video: " + error.message);
  }
}

document
  .getElementById("closeModal")
  .addEventListener("click", closeVideoModal);

function closeVideoModal() {
  const modal = document.getElementById("videoModal");
  const modalVideo = document.getElementById("modalVideo");
  modalVideo.pause();
  modalVideo.src = "";
  modal.style.display = "none";
  document.body.style.overflow = "";
  isModalOpen = false; // Re-enable Lenis
}

window.addEventListener("click", function (event) {
  const modal = document.getElementById("videoModal");
  if (event.target === modal) {
    closeVideoModal();
  }
});

async function deleteVideo(videoId) {
  if (!confirm("Are you sure you want to delete this video?")) {
    return;
  }

  try {
    const response = await fetch(`/delete-video/${videoId}`, {
      method: "DELETE",
    });

    const data = await response.json();

    if (response.ok) {
      showNotification("Video deleted successfully", "success");
      loadVideos(currentFilter);
    } else {
      alert(data.error || "Delete failed");
    }
  } catch (error) {
    alert("Error deleting video: " + error.message);
  }
}

function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function formatDate(dateString) {
  const date = new Date(dateString);
  const options = {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  };
  return date.toLocaleDateString("en-US", options);
}

loadVideos("all");

setInterval(() => {
  const processingCards = document.querySelectorAll(".status-processing");
  if (processingCards.length > 0) {
    loadVideos(currentFilter);
  }
}, 30000);
