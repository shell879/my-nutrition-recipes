const handoffKey = 'recipe-shopping-list';
const list = document.getElementById('shoppingList');
const status = document.getElementById('status');
const retailer = document.getElementById('retailer');
const addAllLink = document.getElementById('addAllLink');
const buildLinksButton = document.getElementById('buildLinks');
const shopLinkApiBase = location.hostname === 'localhost' || location.hostname === '127.0.0.1'
  ? 'http://127.0.0.1:8787' : '';
const amazonTag = 'shelldesignz-20';
const defaultRetailers = [{ id: 'amazon', label: 'Amazon', hosts: [], wrapper: '', cart: true }];

let retailers = defaultRetailers;
let shopProducts = null;
let shopProductsFailed = false;
// Affiliate links built on demand; kept in memory only, never saved.
const builtLinks = new Map();

function selectedRetailer() {
  return retailers.find((entry) => entry.id === retailer.value) ?? retailers[0];
}

function linkKey(entry, url) {
  return `${entry.id}|${url}`;
}

function wrapProductUrl(entry, url) {
  return entry.wrapper ? entry.wrapper.replace('{encoded}', encodeURIComponent(url)) : url;
}

function renderRetailerOptions() {
  const selected = retailer.value;
  retailer.replaceChildren(...retailers.map(({ id, label }) => {
    const option = document.createElement('option');
    option.value = id;
    option.textContent = label;
    return option;
  }));
  retailer.value = retailers.some((entry) => entry.id === selected) ? selected : retailers[0].id;
}

function setStatus(message, isError = false) {
  status.textContent = message;
  status.setAttribute('aria-live', isError ? 'assertive' : 'polite');
}

function ingredientWords(value) {
  return (value.toLowerCase().match(/[a-z0-9]+/g) || []).map((word) =>
    word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word);
}

function matchingProducts(entry, value) {
  const words = ingredientWords(value);
  const candidates = shopProducts.filter((product) => {
    if ((product.retailer ?? 'amazon') !== entry.id || product.category === 'supply') return false;
    const name = ingredientWords(product.name);
    if (!name.length || name.length > words.length) return false;
    return words.some((_, index) =>
      name.every((word, offset) => words[index + offset] === word));
  });
  const longest = Math.max(0, ...candidates.map((product) => ingredientWords(product.name).length));
  return candidates.filter((product) => ingredientWords(product.name).length === longest);
}

function updateLink(row) {
  const value = row.dataset.ingredient.trim();
  const name = document.createElement('span');
  name.className = 'ingredient-name';
  name.textContent = row.dataset.ingredient;
  let message;
  let url;
  let label;
  let sponsored = false;
  if (!value) {
    message = 'No ingredient provided';
  } else if (shopProductsFailed) {
    message = 'Products unavailable';
  } else if (shopProducts === null) {
    message = 'Checking for a product...';
  } else {
    const entry = selectedRetailer();
    const matches = matchingProducts(entry, value);
    if (matches.length === 1) {
      url = builtLinks.get(linkKey(entry, matches[0].value)) ?? wrapProductUrl(entry, matches[0].value);
      label = `View ${matches[0].name} at ${entry.label}`;
      message = label;
      sponsored = true;
    } else {
      message = matches.length ? 'Multiple matches - open product picks below' : '';
    }
  }
  if (url) {
    const link = document.createElement('a');
    link.className = 'ingredient-name search-link';
    link.href = url;
    link.target = '_blank';
    link.rel = sponsored ? 'sponsored noopener' : 'noopener noreferrer';
    link.setAttribute('aria-label', `${row.dataset.ingredient}: ${label}`);
    link.textContent = row.dataset.ingredient;
    row.replaceChildren(link);
  } else {
    row.replaceChildren(name);
    if (message) {
      const note = document.createElement('span');
      note.className = 'match-note';
      note.textContent = message;
      row.appendChild(note);
    }
  }
}

function addItem(value) {
  const row = document.createElement('div');
  row.className = 'shopping-item';
  row.dataset.ingredient = value;
  updateLink(row);
  list.append(row);
}

function updateLinks() {
  list.querySelectorAll('.shopping-item').forEach(updateLink);
  updateAddAll();
  buildLinksButton.hidden = selectedRetailer().cart;
}

function singleMatchUrls(entry) {
  const urls = [];
  list.querySelectorAll('.shopping-item').forEach((row) => {
    const value = row.dataset.ingredient.trim();
    if (!value) return;
    const matches = matchingProducts(entry, value);
    if (matches.length === 1 && !urls.includes(matches[0].value)) urls.push(matches[0].value);
  });
  return urls;
}

async function buildLinks() {
  const entry = selectedRetailer();
  const urls = singleMatchUrls(entry).filter((url) => !builtLinks.has(linkKey(entry, url)));
  if (!urls.length) {
    setStatus(`No new ${entry.label} links to build.`);
    return;
  }
  buildLinksButton.disabled = true;
  setStatus(`Building ${entry.label} links...`);
  try {
    const response = await fetch(`${shopLinkApiBase}/api/data/shop/links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ retailer: entry.id, urls }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Request failed (HTTP ${response.status}).`);
    for (const url of urls) {
      const trackingUrl = data.links?.[url];
      if (typeof trackingUrl !== 'string' || !trackingUrl.startsWith('https://')) {
        throw new Error('A tracking link is missing from the response.');
      }
      builtLinks.set(linkKey(entry, url), trackingUrl);
    }
    updateLinks();
    setStatus(`Built ${urls.length} ${entry.label} link${urls.length === 1 ? '' : 's'}. They are not saved.`);
  } catch (error) {
    console.error('Could not build links:', error);
    setStatus(`Could not build links: ${error.message}`, true);
  } finally {
    buildLinksButton.disabled = false;
  }
}

function asinFromUrl(url) {
  const match = url.match(/\/(?:dp|gp\/aw\/d)\/([A-Z0-9]{10})(?=[/?#]|$)/);
  return match ? match[1] : null;
}

function updateAddAll() {
  const entry = selectedRetailer();
  if (!entry.cart) {
    addAllLink.hidden = true;
    return;
  }
  addAllLink.hidden = false;
  if (!shopProducts) {
    setAddAll('Add to Amazon cart', null);
    return;
  }
  const asins = [];
  list.querySelectorAll('.shopping-item').forEach((row) => {
    const value = row.dataset.ingredient.trim();
    if (!value) return;
    const matches = matchingProducts(entry, value);
    if (matches.length !== 1) return;
    const asin = asinFromUrl(matches[0].value);
    if (asin && !asins.includes(asin)) asins.push(asin);
  });
  if (!asins.length) {
    setAddAll('Add to Amazon cart (0 items)', null);
    return;
  }
  const cartUrl = new URL('https://www.amazon.com/gp/aws/cart/add.html');
  asins.forEach((asin, index) => {
    cartUrl.searchParams.set(`ASIN.${index + 1}`, asin);
    cartUrl.searchParams.set(`Quantity.${index + 1}`, '1');
  });
  cartUrl.searchParams.set('AssociateTag', amazonTag);
  setAddAll(`Add ${asins.length} to Amazon cart`, cartUrl.href);
}

function setAddAll(label, href) {
  addAllLink.textContent = label;
  addAllLink.classList.toggle('is-disabled', !href);
  addAllLink.setAttribute('aria-disabled', String(!href));
  if (href) {
    addAllLink.href = href;
  } else {
    addAllLink.removeAttribute('href');
  }
}

retailer.addEventListener('change', updateLinks);
buildLinksButton.addEventListener('click', buildLinks);
document.addEventListener('shop-retailers-loaded', (event) => {
  retailers = event.detail;
  renderRetailerOptions();
  updateLinks();
});
document.addEventListener('shop-products-loaded', (event) => {
  shopProducts = event.detail;
  shopProductsFailed = false;
  updateLinks();
});
document.addEventListener('shop-products-error', () => {
  shopProducts = null;
  shopProductsFailed = true;
  updateLinks();
});
try {
  const raw = sessionStorage.getItem(handoffKey);
  if (raw !== null) {
    sessionStorage.removeItem(handoffKey);
    const handoff = JSON.parse(raw);
    if (!handoff || handoff.version !== 1 || !Array.isArray(handoff.items) ||
        handoff.items.some((item) => typeof item !== 'string')) {
      throw new Error('The shopping list has an invalid format.');
    }
    handoff.items.forEach((item) => addItem(item));
    setStatus(handoff.items.length ? 'Review your ingredient suggestions below.' : 'No TOP ingredients were found. Browse the product picks below.');
  } else {
    setStatus('No recipe ingredients were provided. Browse the product picks below.');
  }
} catch (error) {
  console.error('Could not load shopping list:', error);
  setStatus(`Could not load the recipe ingredients: ${error.message} You can still browse the product picks below.`, true);
}
