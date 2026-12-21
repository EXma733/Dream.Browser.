const api = window.menuAPI;
const panel = document.getElementById("accountMenu");

// Slide/fade in. The animation starts two frames after the content is set, so it is already on screen when it plays.
// When only the contents change (a switch was toggled), the panel stays put and does not animate again.
api.onRender(({ html, bodyClass, anchorRight, kind, noAnim }) => {
  document.body.className = bodyClass || "";
  panel.classList.toggle("ext", kind === "ext");
  panel.style.right = (typeof anchorRight === "number" ? anchorRight : 10) + "px";
  panel.innerHTML = html;
  if (noAnim && panel.classList.contains("open")) return;
  panel.style.animation = "none";
  panel.classList.remove("open");
  requestAnimationFrame(() => requestAnimationFrame(() => {
    panel.classList.add("open");
    panel.style.animation = "menuIn 0.22s cubic-bezier(0.2, 0.8, 0.2, 1) both";
  }));
});

// Fade out just before the layer is removed.
api.onOut(() => {
  panel.style.animation = "menuOut 0.14s ease both";
});

panel.addEventListener("click", (e) => {
  const row = e.target.closest("[data-menu-action], #menuSignInRow, #menuProfilesRow");
  if (!row) return;
  const action = row.id === "menuSignInRow" ? "signin" : row.id === "menuProfilesRow" ? "profiles" : row.getAttribute("data-menu-action");
  api.action(action);
});

// Clicking anywhere outside the panel (or pressing Esc) closes it.
document.addEventListener("mousedown", (e) => { if (!panel.contains(e.target)) api.close(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") api.close(); });
