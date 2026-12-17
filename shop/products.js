const productApiBase = location.hostname === 'localhost' || location.hostname === '127.0.0.1'
  ? 'http://127.0.0.1:8787' : '';
const productList = document.getElementById('curated-products');
const productStatus = document.getElementById('products-status');

async function loadProductPicks() {
  try {
    const response = await fetch(`${productApiBase}/api/data/shop/products`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Request failed (HTTP ${response.status}).`);
    const data = await response.json();
    if (!Array.isArray(data.products)) throw new Error('The product list is invalid.');
    const categories = data.categories === undefined ? [
      { id: 'ingredient', name: 'Ingredients' },
      { id: 'supply', name: 'Kitchen supplies' },
      { id: 'uncategorized', name: 'Uncategorized' },
    ] : data.categories;
    if (!Array.isArray(categories) || categories.some((category) =>
      !category || typeof category.id !== 'string' || typeof category.name !== 'string') ||
      new Set(categories.map((category) => category.id)).size !== categories.length) {
      throw new Error('The product categories are invalid.');
    }
    const retailers = data.retailers === undefined ? [{
      id: 'amazon', label: 'Amazon', hosts: ['amazon.com', 'www.amazon.com', 'amzn.to'], wrapper: '', cart: true,
    }] : data.retailers;
    if (!Array.isArray(retailers) || retailers.some((retailer) => !retailer ||
        typeof retailer.id !== 'string' || typeof retailer.label !== 'string' ||
        typeof retailer.wrapper !== 'string' || !Array.isArray(retailer.hosts))) {
      throw new Error('The retailer list is invalid.');
    }
    const groups = retailers.map((retailer) => ({
      retailer,
      categories: categories.map((category) => ({ category: category.id, title: category.name, items: [] })),
    }));
    const availableProducts = data.products.map((product) => {
      if (!product || typeof product.name !== 'string' || typeof product.value !== 'string') {
        throw new Error('A product is invalid.');
      }
      const retailerId = product.retailer === undefined ? 'amazon' : product.retailer;
      const retailer = retailers.find((entry) => entry.id === retailerId);
      if (!retailer) throw new Error('A product retailer is invalid.');
      const retailerGroup = groups.find((entry) => entry.retailer.id === retailerId);
      const group = retailerGroup.categories.find((entry) => entry.category ===
        (product.category === undefined ? 'uncategorized' : product.category));
      if (!group) throw new Error('A product category is invalid.');
      const url = new URL(product.value);
      if (url.protocol !== 'https:' || url.username || url.password || url.port ||
          !retailer.hosts.includes(url.hostname)) {
        throw new Error('A product link is invalid.');
      }
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = retailer.wrapper ? retailer.wrapper.replace('{encoded}', encodeURIComponent(url.href)) : url.href;
      link.target = '_blank';
      link.rel = 'sponsored noopener';
      link.textContent = product.name;
      item.appendChild(link);
      group.items.push(item);
      return { name: product.name, value: url.href, category: group.category, retailer: retailer.id };
    });
    const sections = groups.filter((group) => group.categories.some((category) => category.items.length)).map((group) => {
      const section = document.createElement('details');
      section.className = 'product-retailer';
      section.open = true;
      const heading = document.createElement('summary');
      heading.textContent = group.retailer.label;
      section.append(heading);
      for (const category of group.categories.filter((entry) => entry.items.length)) {
        const categorySection = document.createElement('details');
        categorySection.className = 'product-category';
        categorySection.open = category.category === 'ingredient' || category.category === 'supply';
        const categoryHeading = document.createElement('summary');
        categoryHeading.textContent = category.title;
        const list = document.createElement('ul');
        list.append(...category.items);
        categorySection.append(categoryHeading);
        if (category.category === 'ingredient' || category.category === 'supply') {
          // Supply photo: https://www.pexels.com/photo/kitchen-tools-and-plate-6996301/
          const image = document.createElement('img');
          image.className = `shop-category-image shop-category-image--${category.category}`;
          image.src = category.category === 'ingredient'
            ? '/images/shop-cookie-ingredients-ai.jpg'
            : '/images/shop-baking-tools.jpg';
          image.alt = '';
          image.width = category.category === 'ingredient' ? 1200 : 800;
          image.height = category.category === 'ingredient' ? 800 : 1198;
          image.loading = 'lazy';
          categorySection.append(image);
        }
        categorySection.append(list);
        section.append(categorySection);
      }
      return section;
    });
    productList.replaceChildren(...sections);
    productStatus.textContent = sections.length ? '' : 'No product picks are available yet.';
    document.dispatchEvent(new CustomEvent('shop-retailers-loaded', { detail: retailers }));
    document.dispatchEvent(new CustomEvent('shop-products-loaded', { detail: availableProducts }));
  } catch (error) {
    console.error('Could not load product picks:', error);
    productStatus.textContent = `Could not load product picks: ${error.message}`;
    productStatus.setAttribute('aria-live', 'assertive');
    document.dispatchEvent(new CustomEvent('shop-products-error'));
  }
}

loadProductPicks();
