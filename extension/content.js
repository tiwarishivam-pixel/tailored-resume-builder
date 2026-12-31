function setValue(element, value) {
  if (!element || !value) return;
  const proto = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  setter?.call(element, value);
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

function findField(labels) {
  const nodes = [...document.querySelectorAll("input, textarea")];
  return nodes.find((node) => {
    const hay = `${node.getAttribute("name") ?? ""} ${node.getAttribute("id") ?? ""} ${node.getAttribute("placeholder") ?? ""} ${node.getAttribute("aria-label") ?? ""} ${node.labels?.[0]?.textContent ?? ""}`.toLowerCase();
    return labels.some((label) => hay.includes(label));
  });
}

function fillForm(payload) {
  const contact = payload.profile?.contact ?? {};
  const tailored = payload.resume?.tailored ?? {};
  const summary = tailored.summary || payload.profile?.summary || "";
  setValue(findField(["full name", "name", "first name"]), contact.fullName);
  setValue(findField(["email"]), contact.email);
  setValue(findField(["phone", "mobile"]), contact.phone);
  setValue(findField(["location", "city"]), contact.location);
  setValue(findField(["linkedin"]), contact.linkedin);
  setValue(findField(["github"]), contact.github);
  setValue(findField(["portfolio", "website"]), contact.portfolio || contact.website);
  setValue(findField(["cover", "letter", "additional"]), payload.resume?.coverLetter || summary);
  const first = (contact.fullName || "").split(" ")[0] || "";
  const last = (contact.fullName || "").split(" ").slice(1).join(" ");
  setValue(findField(["first"]), first);
  setValue(findField(["last"]), last);
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "ONESHEET_FILL") {
    fillForm(message.payload ?? {});
    sendResponse({ ok: true, submitted: false });
  }
  return true;
});
