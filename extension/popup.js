// Configuration
const API_BASE_URL = "https://hryg5l3sfrpdebacqpyqf4bggu0frxfs.lambda-url.us-east-1.on.aws"; // Live AWS Lambda backend endpoint
const API_KEY = "my-secret-token";            // Secret token to authenticate with your API

// Local configuration for dynamic fields based on ticket type name
const TICKET_FIELDS = {
  "Unlock Doc": [
    { name: "caller_name", label: "Name", required: true }
  ],
  "Unlock a Document": [
    { name: "name", label: "Name", required: true }
  ],
  "Dosespot Setup": [
    { name: "caller_name", label: "Caller Name", required: true },
    { name: "caller_phone_number", label: "Caller Phone Number", required: true },
    { name: "dosespot_user_name", label: "Dosespot Username", required: true }
  ],
  "Setup Vital Monitor": [
    { name: "Name", label: "Name", required: true },
    { name: "VM_type", label: "VM Type", required: true }
  ],
  "Ticket Name": [
    { name: "name", label: "Name", required: true }
  ]
};

// Global variables
let allTickets = [];
let selectedTicket = null;
let currentUserEmail = "";

// DOM Elements
const ticketTypeSelect = document.getElementById("ticket-type");
const additionalFieldsContainer = document.getElementById("additional-fields-container");
const submitBtn = document.getElementById("submit-btn");

// Settings Panel DOM Elements
const settingsBtn = document.getElementById("settings-btn");
const settingsPanel = document.getElementById("settings-panel");
const closeSettingsBtn = document.getElementById("close-settings");
const userEmailInput = document.getElementById("user-email");
const saveEmailBtn = document.getElementById("save-email-btn");

// Initialize on load
document.addEventListener("DOMContentLoaded", async () => {
  setupSettingsListeners();
  
  // Try to load configured email
  currentUserEmail = await detectUserEmail();
  
  if (currentUserEmail) {
    userEmailInput.value = currentUserEmail;
    await loadTickets(currentUserEmail);
  } else {
    // Show settings automatically if no email detected
    toggleSettingsPanel(true);
    additionalFieldsContainer.innerHTML = `
      <div class="placeholder-text" style="color: #38bdf8;">
        Please configure and save your email address in the Settings panel (⚙️) to load your tickets.
      </div>
    `;
  }
});

// Helper to detect user email (checks Storage first, then Chrome Identity profile)
async function detectUserEmail() {
  // 1. Check storage
  const storedEmail = await new Promise((resolve) => {
    chrome.storage.local.get(["userEmail"], (res) => resolve(res.userEmail || ""));
  });
  if (storedEmail) return storedEmail;

  // 2. Check Chrome Identity profile (if signed in)
  const chromeEmail = await new Promise((resolve) => {
    try {
      chrome.identity.getProfileUserInfo({ accountStatus: 'ANY' }, (userInfo) => {
        resolve(userInfo && userInfo.email ? userInfo.email : "");
      });
    } catch (e) {
      // Fallback for older signatures
      chrome.identity.getProfileUserInfo((userInfo) => {
        resolve(userInfo ? userInfo.email : "");
      });
    }
  });
  return chromeEmail;
}

// Setup listeners for settings panel
function setupSettingsListeners() {
  settingsBtn.addEventListener("click", () => toggleSettingsPanel(true));
  closeSettingsBtn.addEventListener("click", () => toggleSettingsPanel(false));
  
  saveEmailBtn.addEventListener("click", async () => {
    const email = userEmailInput.value.trim().toLowerCase();
    if (!email) {
      alert("Please enter a valid email address.");
      return;
    }
    
    // Save to storage
    await new Promise((resolve) => {
      chrome.storage.local.set({ userEmail: email }, resolve);
    });
    
    currentUserEmail = email;
    toggleSettingsPanel(false);
    
    // Reload tickets for this user
    await loadTickets(currentUserEmail);
  });
}

function toggleSettingsPanel(show) {
  if (show) {
    settingsPanel.classList.remove("hidden");
  } else {
    settingsPanel.classList.add("hidden");
  }
}

// Fetch tickets from API and populate select
async function loadTickets(email) {
  try {
    const response = await fetch(`${API_BASE_URL}/tickets`, {
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": API_KEY,
        "X-User-Email": email
      }
    });

    if (response.status === 403) {
      const errorData = await response.json();
      allTickets = [];
      ticketTypeSelect.innerHTML = '<option value="" disabled selected>Unauthorized...</option>';
      additionalFieldsContainer.innerHTML = `
        <div class="placeholder-text" style="color: #ef4444; font-weight: 500;">
          Access Denied:<br>
          Your email <strong>${email}</strong> is not whitelisted.<br><br>
          Please contact <a href="mailto:supportbyjbit@gmail.com" style="color: #38bdf8;">supportbyjbit@gmail.com</a> to request access.
        </div>
      `;
      return;
    }

    if (!response.ok) throw new Error("API response error");
    
    allTickets = await response.json();
    
    // Clear and populate dropdown
    ticketTypeSelect.innerHTML = '<option value="" disabled selected>Select a ticket type...</option>';
    allTickets.forEach(ticket => {
      const option = document.createElement("option");
      option.value = ticket.id;
      option.textContent = ticket.ticket_name;
      ticketTypeSelect.appendChild(option);
    });

    // Reset fields container to default message
    additionalFieldsContainer.innerHTML = `
      <div class="placeholder-text">Select a ticket type to see additional fields</div>
    `;
    selectedTicket = null;
    validateForm();
  } catch (error) {
    console.error("Failed to load tickets:", error);
    additionalFieldsContainer.innerHTML = `
      <div class="placeholder-text" style="color: #ef4444;">
        Failed to connect to API.<br>
        Make sure the backend server is running and your internet connection is active.
      </div>
    `;
  }
}

// Handle Ticket Type Selection
ticketTypeSelect.addEventListener("change", () => {
  const selectedId = parseInt(ticketTypeSelect.value, 10);
  selectedTicket = allTickets.find(t => t.id === selectedId);
  
  if (!selectedTicket) return;
  
  renderAdditionalFields(selectedTicket.ticket_name);
  validateForm();
});

// Render dynamic inputs in the Additional Fields Box
function renderAdditionalFields(ticketName) {
  additionalFieldsContainer.innerHTML = "";
  
  const fields = TICKET_FIELDS[ticketName] || [];
  
  if (fields.length === 0) {
    additionalFieldsContainer.innerHTML = `
      <div class="placeholder-text">No additional fields required. Ready to submit!</div>
    `;
    return;
  }
  
  fields.forEach(field => {
    const group = document.createElement("div");
    group.className = "dynamic-input-group";
    
    const input = document.createElement("input");
    input.type = "text";
    input.id = `field-${field.name}`;
    input.placeholder = " "; // Critical for CSS label float logic
    input.required = field.required;
    
    const label = document.createElement("label");
    label.htmlFor = input.id;
    label.textContent = field.label;
    
    group.appendChild(input);
    group.appendChild(label);
    additionalFieldsContainer.appendChild(group);
    
    // Add event listener for inputs
    input.addEventListener("input", validateForm);
  });
}

// Form Validation: Checks required dynamic fields
function validateForm() {
  if (!selectedTicket) {
    submitBtn.disabled = true;
    return;
  }
  
  const fields = TICKET_FIELDS[selectedTicket.ticket_name] || [];
  let allValid = true;
  
  fields.forEach(field => {
    if (field.required) {
      const inputEl = document.getElementById(`field-${field.name}`);
      if (!inputEl || !inputEl.value.trim()) {
        allValid = false;
      }
    }
  });
  
  submitBtn.disabled = !allValid;
}

// Handle Form Submission
submitBtn.addEventListener("click", async () => {
  if (submitBtn.disabled || !selectedTicket) return;
  
  submitBtn.disabled = true;
  submitBtn.textContent = "Submitting...";
  
  const fields = TICKET_FIELDS[selectedTicket.ticket_name] || [];
  const collectedInputs = {};
  
  fields.forEach(field => {
    const inputEl = document.getElementById(`field-${field.name}`);
    if (inputEl) {
      collectedInputs[field.name] = inputEl.value.trim();
    }
  });
  
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab) {
      throw new Error("No active browser tab found.");
    }
    
    // Check if the tab is on a HubSpot page
    if (!tab.url || !tab.url.includes("hubspot.com")) {
      alert("Please open the HubSpot page where you want to create the ticket.");
      resetSubmitButton();
      return;
    }
    
    // Send form data to the content script
    await chrome.tabs.sendMessage(tab.id, {
      action: "AUTO_FILL_TICKET",
      ticket: selectedTicket,
      inputs: collectedInputs
    });
    
    // Show success feedback
    submitBtn.textContent = "Done!";
    setTimeout(() => {
      resetSubmitButton();
    }, 2000);
    
  } catch (error) {
    console.error("Submission failed:", error);
    alert("Could not communicate with the page. Make sure you are on HubSpot and the page is fully loaded.");
    resetSubmitButton();
  }
});

function resetSubmitButton() {
  submitBtn.textContent = "Submit";
  validateForm();
}
