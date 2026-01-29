const tabBtns = document.querySelectorAll(".tab-btn");
const tabContents = document.querySelectorAll(".tab-content");

tabBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const tabName = btn.getAttribute("data-tab");

    // Remove active class from all tabs
    tabBtns.forEach((b) => b.classList.remove("active"));
    tabContents.forEach((content) => content.classList.remove("active"));

    // Add active class to clicked tab
    btn.classList.add("active");
    document.getElementById(tabName).classList.add("active");

    // Load data when switching tabs
    if (tabName === "manage-users") {
      loadUsers();
    } else if (tabName === "view-videos") {
      loadVideos();
    }
  });
});

const form = document.getElementById("createUserForm");
const messageDiv = document.getElementById("message");
const userInfoDiv = document.getElementById("userInfo");
const submitBtn = document.getElementById("submitBtn");

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("email").value;

  messageDiv.style.display = "none";
  messageDiv.className = "message";
  userInfoDiv.style.display = "none";
  submitBtn.disabled = true;
  submitBtn.textContent = "Creating User...";

  try {
    const response = await fetch("/createTenantUser", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: email,
      }),
    });

    const data = await response.json();

    if (response.ok) {
      messageDiv.textContent = data.message;
      messageDiv.className = "message success";
      messageDiv.style.display = "block";

      document.getElementById("displayTenant").textContent = data.user.tenant;
      document.getElementById("displayEmail").textContent = data.user.email;
      document.getElementById("displayRole").textContent = data.user.role;
      userInfoDiv.style.display = "block";

      form.reset();
      submitBtn.disabled = false;
      submitBtn.textContent = "Create User & Send Credentials";
    } else {
      messageDiv.textContent = data.error || "Something went wrong";
      messageDiv.className = "message error";
      messageDiv.style.display = "block";
      submitBtn.disabled = false;
      submitBtn.textContent = "Create User & Send Credentials";
    }
  } catch (error) {
    messageDiv.textContent = "Network error: " + error.message;
    messageDiv.className = "message error";
    messageDiv.style.display = "block";
    submitBtn.disabled = false;
    submitBtn.textContent = "Create User & Send Credentials";
  }
});

const usersTableBody = document.getElementById("usersTableBody");
const usersMessage = document.getElementById("usersMessage");
const totalUsersSpan = document.getElementById("totalUsers");
const refreshUsersBtn = document.getElementById("refreshUsers");

refreshUsersBtn.addEventListener("click", loadUsers);

async function loadUsers() {
  usersMessage.style.display = "none";
  usersTableBody.innerHTML =
    '<tr><td colspan="4" class="loading">Loading users...</td></tr>';

  try {
    const response = await fetch("/admin/all-users");
    const data = await response.json();

    if (response.ok) {
      totalUsersSpan.textContent = data.users.length;
      renderUsersTable(data.users);
    } else {
      usersMessage.textContent = data.error || "Failed to load users";
      usersMessage.className = "message error";
      usersMessage.style.display = "block";
      usersTableBody.innerHTML =
        '<tr><td colspan="4" class="no-data">Failed to load users</td></tr>';
    }
  } catch (error) {
    usersMessage.textContent = "Network error: " + error.message;
    usersMessage.className = "message error";
    usersMessage.style.display = "block";
    usersTableBody.innerHTML =
      '<tr><td colspan="4" class="no-data">Error loading users</td></tr>';
  }
}

function renderUsersTable(users) {
  if (users.length === 0) {
    usersTableBody.innerHTML =
      '<tr><td colspan="4" class="no-data">No users found</td></tr>';
    return;
  }

  usersTableBody.innerHTML = users
    .map(
      (user) => `
    <tr>
      <td>${user.email}</td>
      <td><span class="role-badge role-${user.role.toLowerCase()}">${user.role}</span></td>
      <td>${formatDate(user.createdAt)}</td>
      <td>
        ${
          user.role === "User"
            ? `<button class="btn-delete" onclick="confirmDeleteUser('${user.id}', '${user.email}')">Delete</button>`
            : '<span class="admin-text">Admin (Cannot Delete)</span>'
        }
      </td>
    </tr>
  `,
    )
    .join("");
}

const videosTableBody = document.getElementById("videosTableBody");
const videosMessage = document.getElementById("videosMessage");
const videoFilter = document.getElementById("videoFilter");
const totalVideosSpan = document.getElementById("totalVideos");
const safeVideosSpan = document.getElementById("safeVideos");
const flaggedVideosSpan = document.getElementById("flaggedVideos");
const processingVideosSpan = document.getElementById("processingVideos");
const refreshVideosBtn = document.getElementById("refreshVideos");

videoFilter.addEventListener("change", loadVideos);
refreshVideosBtn.addEventListener("click", loadVideos);

async function loadVideos() {
  videosMessage.style.display = "none";
  videosTableBody.innerHTML =
    '<tr><td colspan="7" class="loading">Loading videos...</td></tr>';

  const filter = videoFilter.value;

  try {
    const response = await fetch(`/admin/all-videos?filter=${filter}`);
    const data = await response.json();

    if (response.ok) {
      updateVideoStats(data.stats);
      renderVideosTable(data.videos);
    } else {
      videosMessage.textContent = data.error || "Failed to load videos";
      videosMessage.className = "message error";
      videosMessage.style.display = "block";
      videosTableBody.innerHTML =
        '<tr><td colspan="7" class="no-data">Failed to load videos</td></tr>';
    }
  } catch (error) {
    videosMessage.textContent = "Network error: " + error.message;
    videosMessage.className = "message error";
    videosMessage.style.display = "block";
    videosTableBody.innerHTML =
      '<tr><td colspan="7" class="no-data">Error loading videos</td></tr>';
  }
}

function updateVideoStats(stats) {
  totalVideosSpan.textContent = stats.total;
  safeVideosSpan.textContent = stats.safe;
  flaggedVideosSpan.textContent = stats.flagged;
  processingVideosSpan.textContent = stats.processing;
}

function renderVideosTable(videos) {
  if (videos.length === 0) {
    videosTableBody.innerHTML =
      '<tr><td colspan="7" class="no-data">No videos found</td></tr>';
    return;
  }

  videosTableBody.innerHTML = videos
    .map(
      (video) => `
    <tr>
      <td title="${video.originalName}">${truncateText(video.originalName, 30)}</td>
      <td>${video.uploadedBy}</td>
      <td><span class="status-badge status-${video.status}">${video.status}</span></td>
      <td>${video.moderationScore.toFixed(2)}</td>
      <td>${formatFileSize(video.fileSize)}</td>
      <td>${formatDate(video.uploadDate)}</td>
      <td>
        ${video.status !== "processing" ? `<button class="btn-view" onclick="viewVideo('${video.id}')">View</button>` : ""}
        <button class="btn-delete" onclick="confirmDeleteVideo('${video.id}', '${video.originalName}')">Delete</button>
      </td>
    </tr>
  `,
    )
    .join("");
}

const deleteModal = document.getElementById("deleteModal");
const deleteModalMessage = document.getElementById("deleteModalMessage");
const confirmDeleteBtn = document.getElementById("confirmDelete");
const cancelDeleteBtn = document.getElementById("cancelDelete");

let deleteAction = null;

function confirmDeleteUser(userId, userEmail) {
  deleteModalMessage.textContent = `Are you sure you want to delete user: ${userEmail}?`;
  deleteModal.style.display = "flex";
  deleteAction = () => deleteUser(userId);
}

function confirmDeleteVideo(videoId, videoName) {
  deleteModalMessage.textContent = `Are you sure you want to delete video: ${videoName}?`;
  deleteModal.style.display = "flex";
  deleteAction = () => deleteVideo(videoId);
}

confirmDeleteBtn.addEventListener("click", async () => {
  if (deleteAction) {
    await deleteAction();
    deleteModal.style.display = "none";
    deleteAction = null;
  }
});

cancelDeleteBtn.addEventListener("click", () => {
  deleteModal.style.display = "none";
  deleteAction = null;
});

window.addEventListener("click", (e) => {
  if (e.target === deleteModal) {
    deleteModal.style.display = "none";
    deleteAction = null;
  }
});

async function deleteUser(userId) {
  try {
    const response = await fetch(`/admin/delete-user/${userId}`, {
      method: "DELETE",
    });

    const data = await response.json();

    if (response.ok) {
      usersMessage.textContent = data.message;
      usersMessage.className = "message success";
      usersMessage.style.display = "block";
      loadUsers();

      setTimeout(() => {
        usersMessage.style.display = "none";
      }, 3000);
    } else {
      usersMessage.textContent = data.error || "Failed to delete user";
      usersMessage.className = "message error";
      usersMessage.style.display = "block";
    }
  } catch (error) {
    usersMessage.textContent = "Network error: " + error.message;
    usersMessage.className = "message error";
    usersMessage.style.display = "block";
  }
}

async function deleteVideo(videoId) {
  try {
    const response = await fetch(`/admin/delete-video/${videoId}`, {
      method: "DELETE",
    });

    const data = await response.json();

    if (response.ok) {
      videosMessage.textContent = data.message;
      videosMessage.className = "message success";
      videosMessage.style.display = "block";
      loadVideos();

      setTimeout(() => {
        videosMessage.style.display = "none";
      }, 3000);
    } else {
      videosMessage.textContent = data.error || "Failed to delete video";
      videosMessage.className = "message error";
      videosMessage.style.display = "block";
    }
  } catch (error) {
    videosMessage.textContent = "Network error: " + error.message;
    videosMessage.className = "message error";
    videosMessage.style.display = "block";
  }
}

function viewVideo(videoId) {
  window.open(`/stream-video/${videoId}`, "_blank");
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatFileSize(bytes) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}

function truncateText(text, maxLength) {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + "...";
}
