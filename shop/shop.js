const handoffKey = 'recipe-shopping-list';
const list = document.getElementById('shoppingList');
const status = document.getElementById('status');
const retailer = document.getElementById('retailer');
const addAllLink = document.getElementById('addAllLink');
const amazonTag = 'shelldesignz-20';

let amazonProducts = null;
let amazonProductsFailed = false;

function setStatus(message, isError = false) {
  status.textContent = message;
  status.setAttribute('aria-live', isError ? 'assertive' : 'polite');
}

function ingredientWords(value) {
  return (value.toLowerCase().match(/[a-z0-9]+/g) || []).map((word) =>
    word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word);
}

function matchingAmazonProducts(value) {
  const words = ingredientWords(value);
  const candidates = amazonProducts.filter((product) => {
    if (product.category === 'supply') return false;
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
  } else if (retailer.value === 'amazon') {
    if (amazonProductsFailed) {
      message = 'Products unavailable';
    } else if (amazonProducts === null) {
      message = 'Checking for a product...';
    } else {
      const matches = matchingAmazonProducts(value);
      if (matches.length === 1) {
        url = matches[0].value;
        label = `View ${matches[0].name} on Amazon`;
        message = `View ${matches[0].name} on Amazon`;
        sponsored = true;
      } else {
        message = matches.length ? 'Multiple matches - open product picks below' : '';
      }
    }
  } else {
    const searchUrl = new URL('https://www.walmart.com/search');
    searchUrl.searchParams.set('q', value);
    url = searchUrl.href;
    label = `Search Walmart for ${value}`;
    message = 'Search Walmart';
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
}

function asinFromUrl(url) {
  const match = url.match(/\/(?:dp|gp\/aw\/d)\/([A-Z0-9]{10})(?=[/?#]|$)/);
  return match ? match[1] : null;
}

function updateAddAll() {
  if (retailer.value !== 'amazon') {
    addAllLink.hidden = true;
    return;
  }
  addAllLink.hidden = false;
  if (!amazonProducts) {
    setAddAll('Add to Amazon cart', null);
    return;
  }
  const asins = [];
  list.querySelectorAll('.shopping-item').forEach((row) => {
    const value = row.dataset.ingredient.trim();
    if (!value) return;
    const matches = matchingAmazonProducts(value);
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
document.addEventListener('shop-products-loaded', (event) => {
  amazonProducts = event.detail;
  amazonProductsFailed = false;
  updateLinks();
});
document.addEventListener('shop-products-error', () => {
  amazonProducts = null;
  amazonProductsFailed = true;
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
