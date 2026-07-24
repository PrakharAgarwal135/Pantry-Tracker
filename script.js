import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";

import {
  getDatabase,
  ref,
  onValue,
  push,
  update,
  remove,
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyAd5FsLXSiJo4MTO9kun5a5_HadPR46xz8",
  authDomain: "pantry-tracker-79e3d.firebaseapp.com",
  databaseURL:
    "https://pantry-tracker-79e3d-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "pantry-tracker-79e3d",
  storageBucket: "pantry-tracker-79e3d.firebasestorage.app",
  messagingSenderId: "416431502069",
  appId: "1:416431502069:web:c1cb5981fcc243af794bbc",
  measurementId: "G-06V8DQCPNG",
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const inventoryRef = ref(db, "inventory");

let groceryList = [];
let currentCategory = "All"; // filter used inside Inventory view
let currentView = "dashboard";

// Edit this to whatever you want shown in the header subtitle
const APP_LOCATION = "Bhul na Jana";
document.getElementById("locationLabel").textContent = APP_LOCATION;

const CATEGORY_ORDER = ["Vegetables", "Pantry", "Spices", "Dairy", "Other"];
const CATEGORY_ICONS = {
  Vegetables: "🥕",
  Pantry: "🍚",
  Spices: "🌶️",
  Dairy: "🥛",
  Other: "📦",
};
const CATEGORY_LABELS = {
  Vegetables: "Vegetables",
  Pantry: "Pantry / Staples",
  Spices: "Spices",
  Dairy: "Dairy",
  Other: "Other",
};

const ITEM_ICON_KEYWORDS = {
  tomato: "🍅",
  onion: "🧅",
  potato: "🥔",
  garlic: "🧄",
  carrot: "🥕",
  chili: "🌶️",
  chilli: "🌶️",
  pepper: "🫑",
  cucumber: "🥒",
  spinach: "🥬",
  cabbage: "🥬",
  lemon: "🍋",
  ginger: "🫚",
  tea: "🍵",
  coffee: "☕",
  sugar: "🍬",
  salt: "🧂",
  rice: "🍚",
  flour: "🌾",
  atta: "🌾",
  oil: "🫒",
  ghee: "🧈",
  butter: "🧈",
  milk: "🥛",
  cheese: "🧀",
  curd: "🥣",
  yogurt: "🥣",
  paneer: "🧀",
  egg: "🥚",
  bread: "🍞",
  biscuit: "🍪",
};

// DOM Elements
const categorySelect = document.getElementById("categorySelect");
const unitSelect = document.getElementById("unitSelect");
const qtyInput = document.getElementById("itemQtyInput");
const nameInput = document.getElementById("itemNameInput");
const btnAdd = document.getElementById("btnAdd");
// const btnToggleAdd = document.getElementById("btnToggleAdd");
const addForm = document.getElementById("addForm");
const topTabs = document.getElementById("topTabs");
const connStatus = document.getElementById("connStatus");
const clockEl = document.getElementById("clock");

// Realtime Listener
let hasConnected = false;
onValue(inventoryRef, (snapshot) => {
  const data = snapshot.val();
  groceryList = [];
  if (data) {
    Object.keys(data).forEach((id) => {
      groceryList.push({ id, ...data[id] });
    });
  }
  hasConnected = true;
  updateConnectionStatus();
  renderAll();
});

// ---------- Helpers ----------

function getItemIcon(item) {
  const n = item.name.toLowerCase();
  for (const key in ITEM_ICON_KEYWORDS) {
    if (n.includes(key)) return ITEM_ICON_KEYWORDS[key];
  }
  return CATEGORY_ICONS[item.category] || "📦";
}

function isLowStock(item) {
  if (item.quantity === 0) return false;
  if (item.unit === "pcs") return item.quantity <= 3;
  if (item.unit === "g") return item.quantity <= 250;
  if (item.unit === "kg" || item.unit === "L") return item.quantity <= 0.5;
  return item.quantity <= 1;
}

function isOutOfStock(item) {
  return item.quantity <= 0;
}

function fullReference(unit) {
  if (unit === "pcs") return 10;
  if (unit === "g") return 1000;
  if (unit === "kg" || unit === "L") return 2;
  return 5;
}

function stockPercent(item) {
  const full = fullReference(item.unit);
  const pct = (item.quantity / full) * 100;
  return Math.max(item.quantity > 0 ? 4 : 0, Math.min(100, pct));
}

function escapeHtml(str) {
  return str.replace(
    /[&<>"']/g,
    (m) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[m],
  );
}

function autoSelectUnit() {
  const category = categorySelect.value;
  if (category === "Vegetables") {
    unitSelect.value = "pcs";
    qtyInput.value = "1";
  } else if (category === "Pantry" || category === "Spices") {
    unitSelect.value = "g";
    qtyInput.value = "500";
  }
}

// ---------- Firebase actions ----------

async function addItem() {
  const rawName = nameInput.value.trim();
  let quantity = parseFloat(qtyInput.value) || 0;
  const unit = unitSelect.value;
  const category = categorySelect.value;

  if (!rawName) return;
  if (unit === "pcs") quantity = Math.floor(quantity);

  const name = rawName.charAt(0).toUpperCase() + rawName.slice(1);

  const existingItem = groceryList.find(
    (item) =>
      item.name.toLowerCase() === name.toLowerCase() && item.unit === unit,
  );

  if (existingItem) {
    const newQty = Math.round((existingItem.quantity + quantity) * 100) / 100;
    await update(ref(db, `inventory/${existingItem.id}`), { quantity: newQty });
  } else {
    await push(inventoryRef, { name, quantity, unit, category });
  }

  nameInput.value = "";
  autoSelectUnit();
}

async function changeQuantity(id, amount) {
  const item = groceryList.find((i) => i.id === id);
  if (!item) return;
  let newQty = Math.round((item.quantity + amount) * 100) / 100;
  if (newQty < 0) newQty = 0;
  await update(ref(db, `inventory/${id}`), { quantity: newQty });
}

async function deleteItem(id) {
  await remove(ref(db, `inventory/${id}`));
}

async function restockAllShoppingItems() {
  const shoppingItems = groceryList.filter(
    (item) => isOutOfStock(item) || isLowStock(item),
  );

  for (const item of shoppingItems) {
    let addQty = 1;
    if (item.unit === "pcs") addQty = 5;
    else if (item.unit === "g") addQty = 500;
    else if (item.unit === "kg" || item.unit === "L") addQty = 1;

    await update(ref(db, `inventory/${item.id}`), {
      quantity: item.quantity + addQty,
    });
  }
}

// ---------- View switching ----------

function setView(view) {
  currentView = view;
  document.querySelectorAll(".top-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-view") === view);
  });
  document.querySelectorAll(".view").forEach((section) => {
    section.hidden = section.id !== `view-${view}`;
  });
}

topTabs.addEventListener("click", (e) => {
  const btn = e.target.closest(".top-tab");
  if (!btn) return;
  setView(btn.getAttribute("data-view"));
});

// btnToggleAdd.addEventListener("click", () => {
//   addForm.hidden = !addForm.hidden;
//   btnToggleAdd.textContent = addForm.hidden ? "+ Add Item" : "− Close";
// });

// ---------- Rendering ----------

function renderAll() {
  renderStatGrid();
  renderSidebarCategories();
  renderCategoryGrid();
  renderInventoryList();
  renderShoppingLists();
}

function renderStatGrid() {
  const statGrid = document.getElementById("statGrid");
  const low = groceryList.filter(isLowStock).length;
  const out = groceryList.filter(isOutOfStock).length;
  const categoriesUsed = new Set(groceryList.map((i) => i.category)).size;

  statGrid.innerHTML = `
    <div class="stat-card">
      <div class="stat-value">${groceryList.length}</div>
      <div class="stat-label">Total Items</div>
    </div>
    <div class="stat-card">
      <div class="stat-value">${categoriesUsed}</div>
      <div class="stat-label">Categories in Use</div>
    </div>
    <div class="stat-card warn">
      <div class="stat-value">${low}</div>
      <div class="stat-label">Low Stock</div>
    </div>
    <div class="stat-card danger">
      <div class="stat-value">${out}</div>
      <div class="stat-label">Out of Stock</div>
    </div>
  `;

  const preview = document.getElementById("dashShoppingPreview");
  const shoppingItems = groceryList
    .filter((item) => isOutOfStock(item) || isLowStock(item))
    .slice(0, 4);

  if (shoppingItems.length === 0) {
    preview.innerHTML = '<p class="empty-state">🎉 All stocked up!</p>';
  } else {
    preview.innerHTML = shoppingItems.map(shoppingItemHtml).join("");
  }
}

function renderSidebarCategories() {
  const container = document.getElementById("sidebarCategories");
  const counts = {};
  groceryList.forEach(
    (i) => (counts[i.category] = (counts[i.category] || 0) + 1),
  );

  let html = `<div class="sidebar-item ${currentCategory === "All" ? "active" : ""}" data-cat="All">
      <span>📋 All Items</span><span class="count">${groceryList.length}</span>
    </div>`;

  CATEGORY_ORDER.forEach((cat) => {
    const count = counts[cat] || 0;
    html += `<div class="sidebar-item ${currentCategory === cat ? "active" : ""}" data-cat="${cat}">
        <span>${CATEGORY_ICONS[cat]} ${CATEGORY_LABELS[cat]}</span><span class="count">${count}</span>
      </div>`;
  });

  container.innerHTML = html;

  container.querySelectorAll(".sidebar-item").forEach((el) => {
    el.addEventListener("click", () => {
      currentCategory = el.getAttribute("data-cat");
      renderSidebarCategories();
      renderInventoryList();
    });
  });
}

function renderCategoryGrid() {
  const grid = document.getElementById("categoryGrid");
  const counts = {};
  groceryList.forEach(
    (i) => (counts[i.category] = (counts[i.category] || 0) + 1),
  );

  grid.innerHTML = CATEGORY_ORDER.map(
    (cat) => `
    <div class="category-card" data-cat="${cat}">
      <div class="cat-icon">${CATEGORY_ICONS[cat]}</div>
      <div class="cat-name">${CATEGORY_LABELS[cat]}</div>
      <div class="cat-count">${counts[cat] || 0} items</div>
    </div>
  `,
  ).join("");

  grid.querySelectorAll(".category-card").forEach((el) => {
    el.addEventListener("click", () => {
      currentCategory = el.getAttribute("data-cat");
      setView("inventory");
      renderSidebarCategories();
      renderInventoryList();
    });
  });
}

function inventoryHeadingText() {
  const heading = document.getElementById("inventoryHeading");
  heading.textContent =
    currentCategory === "All" ? "Inventory" : CATEGORY_LABELS[currentCategory];
}

function itemCardHtml(item) {
  const outOfStock = isOutOfStock(item);
  const lowStock = isLowStock(item);
  const pct = stockPercent(item);

  let cardClass = "item-card";
  let alertBadgeHtml = "";
  let fillClass = "good";

  if (outOfStock) {
    cardClass += " out-of-stock";
    alertBadgeHtml = '<span class="alert-badge out">❌ Out</span>';
    fillClass = "out";
  } else if (lowStock) {
    cardClass += " low-stock";
    alertBadgeHtml = '<span class="alert-badge low">⚠️ Low</span>';
    fillClass = "low";
  }

  const step =
    item.unit === "g" ? 100 : item.unit === "kg" || item.unit === "L" ? 0.5 : 1;

  return `
    <div class="${cardClass}">
      <div class="item-main">
        <div class="item-icon">${getItemIcon(item)}</div>
        <div class="item-details">
          <div class="item-name-row">
            <span class="item-name">${escapeHtml(item.name)}</span>
            <span class="item-badge">${escapeHtml(item.category)}</span>
            ${alertBadgeHtml}
          </div>
          <span class="item-qty">${item.quantity} ${item.unit}</span>
          <div class="stock-meter"><div class="stock-meter-fill ${fillClass}" style="width:${pct}%"></div></div>
        </div>
      </div>
      <div class="controls">
        <button class="btn-action btn-minus" data-id="${item.id}" data-step="-${step}">−</button>
        <button class="btn-action btn-plus" data-id="${item.id}" data-step="${step}">+</button>
        <button class="btn-action btn-delete" data-id="${item.id}">🗑️</button>
      </div>
    </div>
  `;
}

function renderInventoryList() {
  inventoryHeadingText();
  const listContainer = document.getElementById("itemList");

  const filtered =
    currentCategory === "All"
      ? groceryList
      : groceryList.filter((item) => item.category === currentCategory);

  if (filtered.length === 0) {
    listContainer.innerHTML = `<p class="empty-state">No items found${currentCategory === "All" ? "" : ` in ${CATEGORY_LABELS[currentCategory]}`}.</p>`;
    return;
  }

  listContainer.innerHTML = filtered.map(itemCardHtml).join("");
}

function shoppingItemHtml(item) {
  const outOfStock = isOutOfStock(item);
  const badge = outOfStock
    ? '<span class="alert-badge out">Out of Stock</span>'
    : '<span class="alert-badge low">Low Stock</span>';

  return `
    <div class="shopping-item">
      <div class="item-icon">${getItemIcon(item)}</div>
      <div>
        <div class="shopping-item-name">${escapeHtml(item.name)}</div>
        <div class="shopping-item-sub">${item.quantity} ${item.unit} left</div>
      </div>
      ${badge}
    </div>
  `;
}

function renderShoppingLists() {
  const shoppingItems = groceryList.filter(
    (item) => isOutOfStock(item) || isLowStock(item),
  );

  //   document.getElementById("shopCount").textContent = shoppingItems.length;

  //   const panel = document.getElementById("shoppingList");
  const full = document.getElementById("shoppingListFull");

  if (shoppingItems.length === 0) {
    panel.innerHTML = '<p class="empty-state">🎉 All stocked up!</p>';
    full.innerHTML =
      '<p class="empty-state">🎉 All stocked up! No items on your shopping list.</p>';
    return;
  }

  const html = shoppingItems.map(shoppingItemHtml).join("");
  //   panel.innerHTML = html;
  full.innerHTML = html;
}

// ---------- Event Listeners ----------

categorySelect.addEventListener("change", autoSelectUnit);
btnAdd.addEventListener("click", addItem);

nameInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") addItem();
});

document.getElementById("itemList").addEventListener("click", (e) => {
  const target = e.target;
  if (
    target.classList.contains("btn-minus") ||
    target.classList.contains("btn-plus")
  ) {
    const id = target.getAttribute("data-id");
    const step = parseFloat(target.getAttribute("data-step"));
    changeQuantity(id, step);
  } else if (target.classList.contains("btn-delete")) {
    deleteItem(target.getAttribute("data-id"));
  }
});

document.getElementById("btnRestock");
//   .addEventListener("click", restockAllShoppingItems);
document
  .getElementById("btnRestockFull")
  .addEventListener("click", restockAllShoppingItems);

autoSelectUnit();

// ---------- Online / Offline + connection status ----------

const offlineBanner = document.getElementById("offlineBanner");

function updateConnectionStatus() {
  if (!navigator.onLine) {
    offlineBanner.style.display = "block";
    connStatus.textContent = "Offline";
    connStatus.classList.add("offline");
  } else {
    offlineBanner.style.display = "none";
    connStatus.textContent = hasConnected ? "Connected" : "Connecting…";
    connStatus.classList.remove("offline");
  }
}

window.addEventListener("online", updateConnectionStatus);
window.addEventListener("offline", updateConnectionStatus);
updateConnectionStatus();

// ---------- Clock (IST) ----------

function updateClock() {
  const time = new Date().toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
  clockEl.textContent = `${time} IST`;
}
updateClock();
setInterval(updateClock, 30000);
