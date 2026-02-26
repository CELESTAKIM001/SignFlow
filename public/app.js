const canvas = document.getElementById("signatureCanvas");
const ctx = canvas.getContext("2d");
const previewCanvas = document.getElementById("previewSignatureCanvas");
const previewCtx = previewCanvas.getContext("2d");

let isDrawing = false;
let signatureImageData = null;

// Set up canvas for high DPI
function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width;
  canvas.height = rect.height;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#333";
}

resizeCanvas();
window.addEventListener("resize", resizeCanvas);

// Drawing functions
canvas.addEventListener("mousedown", (e) => {
  isDrawing = true;
  const rect = canvas.getBoundingClientRect();
  ctx.beginPath();
  ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
});

canvas.addEventListener("mousemove", (e) => {
  if (!isDrawing) return;
  const rect = canvas.getBoundingClientRect();
  ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
  ctx.stroke();
});

canvas.addEventListener("mouseup", () => {
  isDrawing = false;
});

canvas.addEventListener("mouseleave", () => {
  isDrawing = false;
});

// Touch support
canvas.addEventListener("touchstart", (e) => {
  e.preventDefault();
  isDrawing = true;
  const rect = canvas.getBoundingClientRect();
  const touch = e.touches[0];
  ctx.beginPath();
  ctx.moveTo(touch.clientX - rect.left, touch.clientY - rect.top);
});

canvas.addEventListener("touchmove", (e) => {
  e.preventDefault();
  if (!isDrawing) return;
  const rect = canvas.getBoundingClientRect();
  const touch = e.touches[0];
  ctx.lineTo(touch.clientX - rect.left, touch.clientY - rect.top);
  ctx.stroke();
});

canvas.addEventListener("touchend", () => {
  isDrawing = false;
});

// Clear button
document.getElementById("clearBtn").addEventListener("click", () => {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  signatureImageData = null;
});

// Preview button
document.getElementById("previewBtn").addEventListener("click", (e) => {
  e.preventDefault();

  const name = document.getElementById("nameInput").value.trim();
  const email = document.getElementById("emailInput").value.trim();

  if (!name || !email) {
    showError("Please fill in all fields");
    return;
  }

  if (canvas.toDataURL() === emptyCanvasData()) {
    showError("Please draw your signature");
    return;
  }

  // Show modal
  document.getElementById("previewName").textContent = name;
  document.getElementById("previewEmail").textContent = email;

  // Copy signature to preview canvas
  previewCtx.drawImage(canvas, 0, 0, previewCanvas.width, previewCanvas.height);
  signatureImageData = canvas.toDataURL("image/png");

  document.getElementById("previewModal").style.display = "block";
});

// Cancel modal
document.getElementById("cancelBtn").addEventListener("click", () => {
  document.getElementById("previewModal").style.display = "none";
});

// Submit button
document.getElementById("submitBtn").addEventListener("click", async () => {
  const name = document.getElementById("nameInput").value.trim();
  const email = document.getElementById("emailInput").value.trim();

  try {
    const response = await fetch("/api/save-signature", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        email,
        signatureData: signatureImageData,
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to save signature");
    }

    const data = await response.json();
    document.getElementById("previewModal").style.display = "none";

    // Reset form
    document.getElementById("signatureForm").reset();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    signatureImageData = null;

    showSuccess("Signature saved successfully!");
  } catch (error) {
    showError("Failed to save signature: " + error.message);
  }
});

// Close modal on outside click
window.addEventListener("click", (e) => {
  const modal = document.getElementById("previewModal");
  if (e.target === modal) {
    modal.style.display = "none";
  }
});

// Utility function to get empty canvas
function emptyCanvasData() {
  const emptyCanvas = document.createElement("canvas");
  emptyCanvas.width = canvas.width;
  emptyCanvas.height = canvas.height;
  return emptyCanvas.toDataURL();
}

// Show/hide messages
function showSuccess(message) {
  const successDiv = document.getElementById("successMessage");
  successDiv.textContent = message;
  successDiv.style.display = "block";
  setTimeout(() => {
    successDiv.style.display = "none";
  }, 4000);
}

function showError(message) {
  const errorDiv = document.getElementById("errorMessage");
  errorDiv.textContent = message;
  errorDiv.style.display = "block";
  setTimeout(() => {
    errorDiv.style.display = "none";
  }, 4000);
}
