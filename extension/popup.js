const originInput = document.getElementById("origin");
const tokenInput = document.getElementById("token");
const status = document.getElementById("status");

chrome.storage.local.get(["origin", "token"], (stored) => {
  originInput.value = stored.origin || "http://localhost:3000";
  tokenInput.value = stored.token || "";
});

document.getElementById("save").addEventListener("click", () => {
  chrome.storage.local.set({ origin: originInput.value.trim(), token: tokenInput.value.trim() }, () => {
    status.textContent = "Saved.";
  });
});

async function ensureOriginPermission(origin) {
  const pattern = `${origin.replace(/\/$/, "")}/*`;
  const granted = await chrome.permissions.contains({ origins: [pattern] });
  if (granted) return true;
  return chrome.permissions.request({ origins: [pattern] });
}

document.getElementById("fill").addEventListener("click", async () => {
  const origin = originInput.value.trim().replace(/\/$/, "");
  const token = tokenInput.value.trim();
  status.textContent = "Loading profile";
  if (!(await ensureOriginPermission(origin))) {
    status.textContent = "Allow access to your OneSheet site to load the profile.";
    return;
  }
  const response = await fetch(`${origin}/api/extension/profile`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const payload = await response.json();
  if (!response.ok) {
    status.textContent = payload.error || "Could not load the profile.";
    return;
  }
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    status.textContent = "Open an application form first.";
    return;
  }
  await chrome.tabs.sendMessage(tab.id, { type: "ONESHEET_FILL", payload });
  status.textContent = "Form filled. Review it and submit yourself.";
});
