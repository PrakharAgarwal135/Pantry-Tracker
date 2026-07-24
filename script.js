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

let currentFilter = "All";

// DOM Elements

const categorySelect = document.getElementById("categorySelect");

const unitSelect = document.getElementById("unitSelect");

const qtyInput = document.getElementById("itemQtyInput");

const nameInput = document.getElementById("itemNameInput");

const btnAdd = document.getElementById("btnAdd");

// const btnRestock = document.getElementById("btnRestock");

const filterTabs = document.getElementById("filterTabs");

// Realtime Listener

onValue(inventoryRef, (snapshot) => {
  const data = snapshot.val();

  groceryList = [];

  if (data) {
    Object.keys(data).forEach((id) => {
      groceryList.push({ id, ...data[id] });
    });
  }

  renderList();
});

// Auto Select Units based on category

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

// Add Item Function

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

// Change Item Quantity

async function changeQuantity(id, amount) {
  const item = groceryList.find((i) => i.id === id);

  if (!item) return;

  let newQty = Math.round((item.quantity + amount) * 100) / 100;

  if (newQty < 0) newQty = 0;

  await update(ref(db, `inventory/${id}`), { quantity: newQty });
}

// Delete Item

async function deleteItem(id) {
  await remove(ref(db, `inventory/${id}`));
}

// Filter Function

function setFilter(filter, element) {
  currentFilter = filter;

  document
    .querySelectorAll(".tab-btn")
    .forEach((btn) => btn.classList.remove("active"));

  element.classList.add("active");

  //   document.getElementById("shoppingHeader").style.display =
  //     filter === "Shopping" ? "block" : "none";

  renderList();
}

// Restock Shopping Items

async function restockAllShoppingItems() {
  const shoppingItems = groceryList.filter(
    (item) => isOutOfStock(item) || isLowStock(item),
  );

  for (const item of shoppingItems) {
    let addQty = 1;

    if (item.unit === "pcs") addQty = 5;
    else if (item.unit === "g") addQty = 500;
    else if (item.unit === "kg" || item.unit === "L") addQty = 1;
    else if (item.unit === "pack") addQty = 2;

    await update(ref(db, `inventory/${item.id}`), {
      quantity: item.quantity + addQty,
    });
  }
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

function renderList() {
  const listContainer = document.getElementById("itemList");

  listContainer.innerHTML = "";

  let filteredList = [];

  if (currentFilter === "All") {
    filteredList = groceryList;
  } else if (currentFilter === "Shopping") {
    filteredList = groceryList.filter(
      (item) => isOutOfStock(item) || isLowStock(item),
    );
  } else {
    filteredList = groceryList.filter(
      (item) => item.category === currentFilter,
    );
  }

  if (filteredList.length === 0) {
    if (currentFilter === "Shopping") {
      listContainer.innerHTML =
        '<p class="empty-state">🎉 All stocked up! No items on your shopping list.</p>';
    } else {
      listContainer.innerHTML = `<p class="empty-state">No items found in ${currentFilter}.</p>`;
    }

    return;
  }

  filteredList.forEach((item) => {
    const step =
      item.unit === "g"
        ? 100
        : item.unit === "kg" || item.unit === "L"
          ? 0.5
          : 1;

    const outOfStock = isOutOfStock(item);

    const lowStock = isLowStock(item);

    let cardClass = "item-card";

    let alertBadgeHtml = "";

    if (outOfStock) {
      cardClass += " out-of-stock";

      alertBadgeHtml = '<span class="alert-badge out">❌ Out of Stock</span>';
    } else if (lowStock) {
      cardClass += " low-stock";

      alertBadgeHtml = '<span class="alert-badge low">⚠️ Low Stock</span>';
    }

    const itemDiv = document.createElement("div");

    itemDiv.className = cardClass;

    itemDiv.innerHTML = `
<div class="item-details">
<div class="item-name-row">
<span class="item-name">${escapeHtml(item.name)}</span>
<span class="item-badge">${escapeHtml(item.category)}</span>

                    ${alertBadgeHtml}
</div>
<span class="item-qty">Available: <strong>${item.quantity} ${item.unit}</strong></span>
</div>
<div class="controls">
<button class="btn-action btn-minus" data-id="${item.id}" data-step="-${step}">−${step !== 1 ? step : ""}</button>
<button class="btn-action btn-plus" data-id="${item.id}" data-step="${step}">+${step !== 1 ? step : ""}</button>
<button class="btn-action btn-delete" data-id="${item.id}">🗑️</button>
</div>

        `;

    listContainer.appendChild(itemDiv);
  });
}

// Event Listeners

categorySelect.addEventListener("change", autoSelectUnit);

btnAdd.addEventListener("click", addItem);

// btnRestock.addEventListener("click", restockAllShoppingItems);

nameInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") addItem();
});

filterTabs.addEventListener("click", (e) => {
  if (e.target.classList.contains("tab-btn")) {
    const filter = e.target.getAttribute("data-filter");

    setFilter(filter, e.target);
  }
});

// Event Delegation for dynamically created buttons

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
    const id = target.getAttribute("data-id");

    deleteItem(id);
  }
});

autoSelectUnit();

// Detect Online / Offline Status

const offlineBanner = document.getElementById("offlineBanner");

function updateNetworkStatus() {
  if (navigator.onLine) {
    offlineBanner.style.display = "none";
  } else {
    offlineBanner.style.display = "block";
  }
}

// Listen for browser connection changes

window.addEventListener("online", updateNetworkStatus);

window.addEventListener("offline", updateNetworkStatus);

// Initial check on load

updateNetworkStatus();
