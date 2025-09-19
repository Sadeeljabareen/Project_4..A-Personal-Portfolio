// Paths for JSON data and fallback images
const PATHS = {
  about: "data/aboutMeData.json",
  projects: "data/projectsData.json",
  img: {
    cardPlaceholder: "images/card_placeholder_bg.webp",
    spotlightPlaceholder: "images/spotlight_placeholder_bg.webp",
  },
};

// Quick fix for "../" in image paths
function normalizeImagePath(url) {
  if (typeof url !== "string" || !url.trim()) return "";
  return url.replace(/^\.\.\//, "");
}

// Desktop breakpoint (same as CSS)
const MQ_DESKTOP = window.matchMedia("(min-width: 1024px)");

// Utility: create element with optional props
function el(tag, opts = {}) {
  const node = document.createElement(tag);
  if (opts.className) node.className = opts.className;
  if (Array.isArray(opts.classes)) node.classList.add(...opts.classes);
  if (typeof opts.text === "string") node.textContent = opts.text;
  if (opts.attrs) {
    for (const [k, v] of Object.entries(opts.attrs)) {
      node.setAttribute(k, v);
    }
  }
  if (opts.dataset) {
    for (const [k, v] of Object.entries(opts.dataset)) {
      node.dataset[k] = v;
    }
  }
  return node;
}

// Fallback helpers
function safeText(v, fallback = "") {
  if (!v || String(v).trim() === "") return fallback;
  return String(v);
}

function safeURL(v, fallback = "#") {
  return typeof v === "string" && v.trim() ? v : fallback;
}

function applyBgImage(node, url, placeholder) {
  const normalized = normalizeImagePath(url);
  const finalUrl = safeURL(normalized, placeholder);
  node.style.backgroundImage = `url("${finalUrl}")`;
  node.style.backgroundSize = "cover";
  node.style.backgroundPosition = "center";
}

// Data + state
let ABOUT = null;
let PROJECTS = [];
let currentSpotlightId = null;

const $ = {
  aboutMe: null,
  projectList: null,
  projectSpotlight: null,
  spotlightTitles: null,
  navArrows: null,
  spotH3: null,
  spotP: null,
  spotA: null,
  form: null,
  emailInput: null,
  messageInput: null,
  emailError: null,
  messageError: null,
  charCount: null,
};

// Regex for validation
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REGEX_EMAIL_ILLEGAL = /[^a-zA-Z0-9@._-]/;
const REGEX_MESSAGE_ILLEGAL = /[^\u0600-\u06FFa-zA-Z0-9@._\-\s,!?'"():;.\n]/;

// Fetch helpers
async function fetchJSON(path) {
  const resp = await fetch(path);
  if (!resp.ok) throw new Error(`Failed to fetch ${path}`);
  return resp.json();
}

async function loadData() {
  const [about, projects] = await Promise.all([
    fetchJSON(PATHS.about),
    fetchJSON(PATHS.projects),
  ]);
  ABOUT = about;
  PROJECTS = Array.isArray(projects) ? projects : [];
}

// About section
function buildAboutSection() {
  if (!$.aboutMe) return;

  const frag = document.createDocumentFragment();
  const p = el("p", {
    text: safeText(ABOUT?.aboutMe, "Portfolio coming soon..."),
  });

  const headshotContainer = el("div", { className: "headshotContainer" });
  const img = el("img", { attrs: { alt: "Headshot", loading: "lazy" } });
  const normalizedHead = normalizeImagePath(ABOUT?.headshot);
  img.src = safeURL(normalizedHead, PATHS.img.cardPlaceholder);
  headshotContainer.appendChild(img);

  frag.appendChild(p);
  frag.appendChild(headshotContainer);

  $.aboutMe.textContent = "";
  $.aboutMe.appendChild(frag);
}

// Project cards
function makeProjectCard(proj) {
  const card = el("div", {
    className: "projectCard",
    attrs: {
      id: safeText(proj.project_id, ""),
      tabindex: "0",
      role: "button",
    },
  });

  applyBgImage(card, proj.card_image, PATHS.img.cardPlaceholder);

  const h4 = el("h4", { text: safeText(proj.project_name, "Untitled") });
  const p = el("p", {
    text: safeText(proj.short_description, "No description"),
  });
  card.appendChild(h4);
  card.appendChild(p);

  const activate = () => updateSpotlight(proj.project_id);
  card.addEventListener("click", activate);
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      activate();
    }
  });

  return card;
}

function buildProjectsList() {
  if (!$.projectList) return;
  const frag = document.createDocumentFragment();
  PROJECTS.forEach((p) => frag.appendChild(makeProjectCard(p)));
  $.projectList.textContent = "";
  $.projectList.appendChild(frag);

  if (PROJECTS.length) {
    updateSpotlight(PROJECTS[0].project_id);
  } else {
    applyBgImage($.projectSpotlight, "", PATHS.img.spotlightPlaceholder);
    $.spotH3.textContent = "No Projects";
    $.spotP.textContent = "Check back later.";
    $.spotA.textContent = "No link";
    $.spotA.setAttribute("href", "#");
  }
}

// Spotlight
function ensureSpotlightChildren() {
  if (!$.spotH3) {
    $.spotH3 = el("h3");
    $.spotlightTitles.appendChild($.spotH3);
  }
  if (!$.spotP) {
    $.spotP = el("p");
    $.spotlightTitles.appendChild($.spotP);
  }
  if (!$.spotA) {
    $.spotA = el("a", { text: "See more..." });
    $.spotA.setAttribute("target", "_blank");
    $.spotlightTitles.appendChild($.spotA);
  }
}

function updateSpotlight(projectId) {
  const proj = PROJECTS.find((p) => String(p.project_id) === String(projectId));
  if (!proj) return;
  currentSpotlightId = projectId;

  ensureSpotlightChildren();
  applyBgImage(
    $.projectSpotlight,
    proj.spotlight_image,
    PATHS.img.spotlightPlaceholder
  );

  $.spotH3.textContent = safeText(proj.project_name, "Untitled");
  $.spotP.textContent = safeText(proj.long_description, "No description");
  $.spotA.textContent = "See more...";
  $.spotA.setAttribute("href", safeURL(proj.url, "#"));
}

// Scrolling arrows
let scrollInterval = null;
const SCROLL_AMOUNT = 240;
const SCROLL_CONTINUOUS_MS = 28;

function getAxis() {
  return MQ_DESKTOP.matches ? "y" : "x";
}

function doScrollOnce(dir) {
  if (!$.projectList) return;
  const axis = getAxis();
  const sign = dir === "prev" || dir === "up" || dir === "left" ? -1 : 1;
  const delta = sign * SCROLL_AMOUNT;
  if (axis === "x") $.projectList.scrollBy({ left: delta, behavior: "smooth" });
  else $.projectList.scrollBy({ top: delta, behavior: "smooth" });
}

function startContinuous(dir) {
  stopContinuous();
  scrollInterval = setInterval(() => {
    if (!$.projectList) return;
    const axis = getAxis();
    const step = dir === "prev" || dir === "up" || dir === "left" ? -12 : 12;
    if (axis === "x") $.projectList.scrollLeft += step;
    else $.projectList.scrollTop += step;
  }, SCROLL_CONTINUOUS_MS);
}

function stopContinuous() {
  if (scrollInterval) {
    clearInterval(scrollInterval);
    scrollInterval = null;
  }
}

function wireArrows() {
  if (!$.navArrows) return;
  const left = $.navArrows.querySelector(".arrow-left");
  const right = $.navArrows.querySelector(".arrow-right");

  function bind(node, isPrev) {
    if (!node) return;
    const dir = isPrev ? "prev" : "next";
    node.addEventListener("click", () => doScrollOnce(dir));
    node.addEventListener("mousedown", () => startContinuous(dir));
    window.addEventListener("mouseup", stopContinuous);
  }

  bind(left, true);
  bind(right, false);
}

// Form validation
const MAX_MSG = 300;

function setError(node, msg) {
  if (!node) return;
  node.textContent = msg;
  node.classList.add("error");
}

function clearError(node) {
  if (!node) return;
  node.textContent = "";
  node.classList.remove("error");
  node.style.color = "";
}

function updateCharCount() {
  if (!$.charCount || !$.messageInput) return;
  const len = $.messageInput.value.length;
  $.charCount.textContent = `Characters: ${len}/${MAX_MSG}`;
  if (len > MAX_MSG) {
    $.charCount.classList.add("error");
    $.charCount.style.color = "#ba1a1a";
  } else {
    $.charCount.classList.remove("error");
    $.charCount.style.color = "";
  }
}

function validateEmail(v) {
  if (!v.trim()) return "Email required";
  if (REGEX_EMAIL_ILLEGAL.test(v)) return "Invalid chars in email";
  if (!REGEX_EMAIL.test(v)) return "Invalid email format";
  return "";
}

function validateMessage(v) {
  if (!v.trim()) return "Message required";
  if (REGEX_MESSAGE_ILLEGAL.test(v)) return "Invalid chars in message";
  if (v.length > MAX_MSG) return `Max ${MAX_MSG} chars`;
  return "";
}

function handleFormSubmit(e) {
  e.preventDefault();
  const emailVal = $.emailInput?.value ?? "";
  const msgVal = $.messageInput?.value ?? "";

  const emailErr = validateEmail(emailVal);
  const msgErr = validateMessage(msgVal);

  clearError($.emailError);
  clearError($.messageError);

  let ok = true;
  if (emailErr) {
    setError($.emailError, emailErr);
    ok = false;
  }
  if (msgErr) {
    setError($.messageError, msgErr);
    ok = false;
  }

  if (ok) {
    alert("Form submitted!");
  }
}

// Mobile scaling
function applyMobileScale() {
  const w = window.innerWidth;
  let rootSize = "16px";
  if (w <= 420) rootSize = "15px";
  if (w <= 380) rootSize = "14.5px";
  if (w <= 360) rootSize = "14px";
  if (w <= 330) rootSize = "13.5px";
  document.documentElement.style.fontSize = rootSize;
}

// Init
function cacheDom() {
  $.aboutMe = document.getElementById("aboutMe");
  $.projectList = document.getElementById("projectList");
  $.projectSpotlight = document.getElementById("projectSpotlight");
  $.spotlightTitles = document.getElementById("spotlightTitles");
  $.navArrows = document.getElementById("projectNavArrows");

  $.spotH3 = $.spotlightTitles?.querySelector("h3") || null;
  $.spotP = $.spotlightTitles?.querySelector("p") || null;
  $.spotA = $.spotlightTitles?.querySelector("a") || null;

  $.form =
    document.getElementById("formSection") || document.querySelector("form");
  $.emailInput = document.getElementById("contactEmail");
  $.messageInput = document.getElementById("contactMessage");
  $.emailError = document.getElementById("emailError");
  $.messageError = document.getElementById("messageError");
  $.charCount = document.getElementById("charactersLeft");
}

function wireForm() {
  if (!$.form) return;
  $.form.addEventListener("submit", handleFormSubmit);
  if ($.messageInput) {
    $.messageInput.addEventListener("input", updateCharCount); 
    updateCharCount();
  }

}

async function main() {
  cacheDom();
  ensureSpotlightChildren();

  try {
    await loadData();
  } catch (err) {
    console.error(err);
    if ($.aboutMe) $.aboutMe.textContent = "Error loading About";
    if ($.projectList) $.projectList.textContent = "Error loading Projects";
  }


  if (ABOUT) buildAboutSection();
  if (PROJECTS.length) buildProjectsList();

  wireArrows();
  wireForm();
  applyMobileScale();

}

window.addEventListener("resize", applyMobileScale);
window.addEventListener("orientationchange", applyMobileScale);
document.addEventListener("DOMContentLoaded", main);
