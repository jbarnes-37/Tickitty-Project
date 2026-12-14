// Listen for messages from the extension popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "AUTO_FILL_TICKET") {
    const { ticket, inputs } = message;
    
    // Run the filling automation asynchronously to avoid blocking the popup thread
    (async () => {
      try {
        await runAutofill(ticket, inputs);
        sendResponse({ success: true });
      } catch (error) {
        console.error("Autofill error:", error);
        sendResponse({ success: false, error: error.message });
      }
    })();
    
    return true; // Keep the message channel open for async response
  }
});

// Main autofill orchestrator
async function runAutofill(ticket, inputs) {
  // 1. Open the "Create Ticket" slider/drawer on the parent page if not already open
  const openDrawerBtn = document.querySelector('button[data-test-id="build-object-button"]') || 
                        document.querySelector('button[data-selenium-test="build-object-button"]');
  
  if (openDrawerBtn) {
    openDrawerBtn.click();
    // Wait for the iframe to load and render in the DOM
    await new Promise(r => setTimeout(r, 2000));
  }

  // 2. Locate the iframe containing the form
  const iframe = document.querySelector("#object-builder-ui");
  if (!iframe) {
    throw new Error("Could not find the HubSpot form iframe (#object-builder-ui).");
  }

  const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
  const iframeWin = iframe.contentWindow;

  // 3. Process Ticket Name (Subject)
  // Target using label "Ticket name" or fallback to the direct input ID from user tests
  const nameInput = findInputByLabel(iframeDoc, "Ticket name") || iframeDoc.querySelector("#input-40");
  if (nameInput) {
    fillReactInput(iframeWin, nameInput, ticket.ticket_name);
  }
  
  // 4. Process Ticket Description (Prepend Name/Caller if provided & Replace placeholders)
  let descriptionText = ticket.ticket_description || "";
  
  // Replace placeholders like {caller_name}, {VM_type}, {caller_phone_number} etc.
  for (const [key, val] of Object.entries(inputs)) {
    const regex = new RegExp(`\\{\\s*${key}\\s*\\}`, 'gi');
    descriptionText = descriptionText.replace(regex, val);
  }
  
  if (inputs.caller_name && (!ticket.ticket_description || !ticket.ticket_description.toLowerCase().includes("{caller_name}"))) {
    // Only prepend caller_name if it wasn't already replaced as a placeholder in the description
    descriptionText = `${inputs.caller_name}\n\n${descriptionText}`;
  }
  
  const descInput = findInputByLabel(iframeDoc, "Description") || iframeDoc.querySelector("#input-43");
  if (descInput) {
    fillReactInput(iframeWin, descInput, descriptionText);
  }

  // 5. Process Dropdown: Pipeline
  if (ticket.ticket_pipeline) {
    await fillDropdownField(iframeDoc, iframeWin, "Pipeline", ticket.ticket_pipeline, "#input-41");
  }

  // 6. Process Dropdown: Category
  if (ticket.ticket_category) {
    await fillDropdownField(iframeDoc, iframeWin, "Ticket Category", ticket.ticket_category, "#input-44");
  }

  // 7. Process Dropdown: DSO Practice Ticket (always "No" as specified)
  await fillDropdownField(iframeDoc, iframeWin, "DSO Practice Ticket", "No", "#input-45");

  // 8. Automatically submit the form (inside the iframe)
  await submitHubSpotTicket(iframeDoc);
}

// React-compatible input setter working inside the iframe context
function fillReactInput(iframeWin, inputEl, value) {
  if (!inputEl) return;
  
  inputEl.focus();
  
  if (inputEl.contentEditable === 'true') {
    // For DraftJS or other rich text editors
    inputEl.innerHTML = value.replace(/\n/g, '<br>');
    inputEl.dispatchEvent(new iframeWin.Event('input', { bubbles: true }));
    inputEl.dispatchEvent(new iframeWin.Event('change', { bubbles: true }));
  } else {
    // Traverse prototype chain of the element to get the correct native setter
    let nativeInputValueSetter = null;
    let proto = Object.getPrototypeOf(inputEl);
    while (proto) {
      const desc = Object.getOwnPropertyDescriptor(proto, "value");
      if (desc && desc.set) {
        nativeInputValueSetter = desc.set;
        break;
      }
      proto = Object.getPrototypeOf(proto);
    }
    
    if (nativeInputValueSetter) {
      nativeInputValueSetter.call(inputEl, value);
      inputEl.dispatchEvent(new iframeWin.Event('input', { bubbles: true }));
      inputEl.dispatchEvent(new iframeWin.Event('change', { bubbles: true }));
    } else {
      inputEl.value = value;
      inputEl.dispatchEvent(new iframeWin.Event('input', { bubbles: true }));
      inputEl.dispatchEvent(new iframeWin.Event('change', { bubbles: true }));
    }
  }
  
  inputEl.blur();
}

// Helper: Fills native selects or simulates clicks on custom HubSpot dropdown wrappers inside the iframe
async function fillDropdownField(iframeDoc, iframeWin, labelText, optionText, selectorFallback) {
  let trigger = findDropdownTriggerByLabel(iframeDoc, labelText);
  if (!trigger && selectorFallback) {
    trigger = iframeDoc.querySelector(selectorFallback);
  }
  
  if (!trigger) {
    console.warn(`Could not locate dropdown trigger for "${labelText}".`);
    return;
  }

  if (trigger.tagName === 'SELECT') {
    fillReactInput(iframeWin, trigger, optionText);
    return;
  }

  // Simulate clicks for custom React dropdown components (like HubSpot's UI library)
  try {
    trigger.click();
    // Wait for dropdown animation and options to mount
    await new Promise(r => setTimeout(r, 600)); 
    
    // HubSpot dropdown options can be portal-rendered either inside the iframe's body or the parent window's body.
    // Query both contexts for maximum compatibility.
    const selectors = '[role="option"], li, button, .dropdown-item, [data-test-id="select-option"], span, a';
    const options = [
      ...Array.from(iframeDoc.querySelectorAll(selectors)),
      ...Array.from(document.querySelectorAll(selectors))
    ];
    
    console.log(`Dropdown "${labelText}" opened. Searching for target option: "${optionText}". Found ${options.length} elements:`);
    
    let match = null;
    
    // First Pass: Try exact match (case-insensitive) to get the specific option
    for (const opt of options) {
      const text = opt.textContent.trim();
      if (!text) continue;
      
      if (text.toLowerCase() === optionText.toLowerCase()) {
        match = opt;
        break;
      }
    }

    // Second Pass: Try partial match only as a fallback, guarding against parent wrappers
    if (!match) {
      for (const opt of options) {
        const text = opt.textContent.trim();
        if (!text) continue;
        
        if (text.toLowerCase().includes(optionText.toLowerCase())) {
          // Exclude parent wrapper elements that concatenate multiple option labels (like long lists)
          if (text.length < optionText.length + 15) {
            match = opt;
            break;
          }
        }
      }
    }

    if (match) {
      console.log(`  => Found matching option: "${match.textContent.trim()}".`);
      
      // Find the closest parent that represents the actual list item/option container
      const clickableElement = match.closest('[role="option"], li, button') || match;
      console.log(`  => Simulating physical click on <${clickableElement.tagName.toLowerCase()}> with text "${clickableElement.textContent.trim()}"`);
      
      clickableElement.focus();
      
      // Dispatch mousedown and mouseup events in the iframe window context (critical for React select lists)
      clickableElement.dispatchEvent(new iframeWin.MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
        view: iframeWin
      }));
      
      clickableElement.dispatchEvent(new iframeWin.MouseEvent('mouseup', {
        bubbles: true,
        cancelable: true,
        view: iframeWin
      }));
      
      clickableElement.click();
      
      // Wait to let select animation finish
      await new Promise(r => setTimeout(r, 450));
    } else {
      console.warn(`  => Could not find option matching "${optionText}" for dropdown "${labelText}". Closing dropdown.`);
      // Click trigger again to close dropdown if option not found
      trigger.click();
    }
  } catch (err) {
    console.warn(`Error navigating custom dropdown for ${labelText}:`, err);
  }
}

// Heuristic: Locate input elements inside the iframe Document using FormControl containers
function findInputByLabel(iframeDoc, labelText) {
  const selectors = '[data-test-id="FormControl"], .private-form__control, .UIFormControl';
  const formControls = Array.from(iframeDoc.querySelectorAll(selectors));
  
  // First Pass: look for exact label match (ignoring asterisks, question marks, and whitespace)
  for (const control of formControls) {
    const label = control.querySelector('label, .private-form__label, .UIFormLabel');
    if (label) {
      const labelTextClean = label.textContent.replace(/[\*\?]/g, '').trim().toLowerCase();
      if (labelTextClean === labelText.toLowerCase()) {
        const input = control.querySelector('input, textarea, [contenteditable="true"]');
        if (input) return input;
      }
    }
  }

  // Second Pass: Fallback to partial match in the control's text content
  for (const control of formControls) {
    const textContent = control.textContent.trim().toLowerCase();
    if (textContent.includes(labelText.toLowerCase())) {
      const input = control.querySelector('input, textarea, [contenteditable="true"]');
      if (input) return input;
    }
  }

  // Third Pass: Fallback to global label search in the document
  const labels = Array.from(iframeDoc.querySelectorAll('label, .private-form__label, .UIFormLabel'));
  for (const label of labels) {
    const labelTextClean = label.textContent.replace(/[\*\?]/g, '').trim().toLowerCase();
    if (labelTextClean.includes(labelText.toLowerCase())) {
      if (label.htmlFor) {
        const input = iframeDoc.getElementById(label.htmlFor);
        if (input) return input;
      }
      const parent = label.closest('div');
      if (parent) {
        const input = parent.querySelector('input, textarea, [contenteditable="true"]');
        if (input) return input;
      }
    }
  }
  return null;
}

// Heuristic: Locate dropdown trigger elements inside the iframe Document using FormControl containers
function findDropdownTriggerByLabel(iframeDoc, labelText) {
  const selectors = '[data-test-id="FormControl"], .private-form__control, .UIFormControl';
  const formControls = Array.from(iframeDoc.querySelectorAll(selectors));
  
  // First Pass: look for exact label match (ignoring asterisks, question marks, and whitespace)
  for (const control of formControls) {
    const label = control.querySelector('label, .private-form__label, .UIFormLabel');
    if (label) {
      const labelTextClean = label.textContent.replace(/[\*\?]/g, '').trim().toLowerCase();
      if (labelTextClean === labelText.toLowerCase()) {
        let btn = control.querySelector('button, [role="button"], [role="combobox"], [role="haspopup"]');
        if (!btn) {
          const spans = Array.from(control.querySelectorAll('span'));
          btn = spans.find(span => !span.closest('label'));
        }
        if (btn) return btn;
      }
    }
  }

  // Second Pass: Fallback to partial match in the control's text content
  for (const control of formControls) {
    const textContent = control.textContent.trim().toLowerCase();
    if (textContent.includes(labelText.toLowerCase())) {
      let btn = control.querySelector('button, [role="button"], [role="combobox"], [role="haspopup"]');
      if (!btn) {
        const spans = Array.from(control.querySelectorAll('span'));
        btn = spans.find(span => !span.closest('label'));
      }
      if (btn) return btn;
    }
  }

  // Third Pass: Fallback to global label search in the document
  const labels = Array.from(iframeDoc.querySelectorAll('label, .private-form__label, .UIFormLabel'));
  for (const label of labels) {
    const labelTextClean = label.textContent.replace(/[\*\?]/g, '').trim().toLowerCase();
    if (labelTextClean.includes(labelText.toLowerCase())) {
      const parent = label.closest('div');
      if (parent) {
        let btn = parent.querySelector('button, [role="button"], [role="combobox"], [role="haspopup"]');
        if (!btn) {
          const spans = Array.from(parent.querySelectorAll('span'));
          btn = spans.find(span => !span.closest('label'));
        }
        if (btn) return btn;
      }
    }
  }
  return null;
}

// Helper: Target and click the HubSpot submission button inside the iframe
async function submitHubSpotTicket(iframeDoc) {
  // Short delay to allow React state to synchronize
  await new Promise(r => setTimeout(r, 1000));

  const submitBtn = iframeDoc.querySelector('button[data-test-id="create-button"]') || 
                    iframeDoc.querySelector('button[data-test-id="submit-button"]') ||
                    iframeDoc.querySelector('button.PrivateButton__StyledButton-eRHhiA');
  
  if (submitBtn) {
    submitBtn.focus();
    submitBtn.click();
    console.log("HubSpot ticket form submitted successfully.");
  } else {
    console.warn("Could not find the submit button inside the iframe.");
  }
}
