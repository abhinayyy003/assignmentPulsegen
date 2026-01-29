const form = document.getElementById("createAdminForm");
const messageDiv = document.getElementById("message");
const submitBtn = document.getElementById("submitBtn");

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const tenant = document.getElementById("tenant").value;
  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;

  messageDiv.style.display = "none";
  messageDiv.className = "message";
  submitBtn.disabled = true;
  submitBtn.textContent = "Creating...";

  try {
    const response = await fetch("/createTenantAdmin", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tenant: tenant,
        email: email,
        password: password,
      }),
    });

    const data = await response.json();

    if (response.ok) {
      messageDiv.textContent = data.message + " - Redirecting to dashboard...";
      messageDiv.className = "message success";
      messageDiv.style.display = "block";

      setTimeout(() => {
        window.location.href = data.redirect;
      }, 1500);
    } else {
      messageDiv.textContent = data.error || "Something went wrong";
      messageDiv.className = "message error";
      messageDiv.style.display = "block";
      submitBtn.disabled = false;
      submitBtn.textContent = "Create Admin Account";
    }
  } catch (error) {
    messageDiv.textContent = "Network error: " + error.message;
    messageDiv.className = "message error";
    messageDiv.style.display = "block";
    submitBtn.disabled = false;
    submitBtn.textContent = "Create Admin Account";
  }
});
