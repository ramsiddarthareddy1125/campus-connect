
/**
 * Campus Connect - Browse Found Items Page Logic
 */

document.addEventListener('DOMContentLoaded', () => {
  const filterForm = document.getElementById('filterForm');

  // Load approved found items when the page opens
  fetchApprovedItems();

  // Handle filter form submission
  if (filterForm) {
    filterForm.addEventListener('submit', (event) => {
      event.preventDefault();
      fetchApprovedItems();
    });
  }
});

// Prevent older requests from replacing newer search results
let browseRequestNumber = 0;

async function fetchApprovedItems() {
  const grid = document.getElementById('browseItemsGrid');

  if (!grid) return;

  const searchInput = document.getElementById('searchInput');
  const categoryFilter = document.getElementById('categoryFilter');
  const locationFilter = document.getElementById('locationFilter');

  const search = searchInput ? searchInput.value.trim() : '';
  const category = categoryFilter ? categoryFilter.value : 'All';
  const location = locationFilter ? locationFilter.value.trim() : '';

  const params = new URLSearchParams({
    type: 'found',
    search,
    category,
    location
  });

  const currentRequest = ++browseRequestNumber;

  // Show loading state
  renderBrowseMessage(
    grid,
    'fa-spinner fa-spin',
    'Loading catalog items...',
    ''
  );

  try {
    const response = await fetch(
      `/api/items/browse?${params.toString()}`
    );

    if (!response.ok) {
      throw new Error(`Server returned status ${response.status}`);
    }

    const data = await response.json();

    // Ignore outdated responses
    if (currentRequest !== browseRequestNumber) return;

    if (!data.success) {
      throw new Error(data.message || 'Unable to load items.');
    }

    if (!Array.isArray(data.items) || data.items.length === 0) {
      renderBrowseMessage(
        grid,
        'fa-magnifying-glass',
        'No matching items found',
        'Try adjusting your keywords, selecting "All Categories", or checking back soon.'
      );

      return;
    }

    renderBrowseItems(grid, data.items);

  } catch (error) {

    // Ignore errors from outdated requests
    if (currentRequest !== browseRequestNumber) return;

    console.error('Failed to browse items:', error);

    renderBrowseMessage(
      grid,
      'fa-triangle-exclamation',
      'Unable to load catalog',
      'Please check your server connection and try again.',
      true
    );
  }
}

// Create an empty, loading, or error state safely
function renderBrowseMessage(grid, iconClass, title, description, showRetry = false) {
  const container = document.createElement('div');
  container.className = 'empty-state browse-empty-state';

  const icon = document.createElement('i');
  icon.className = `fa-solid ${iconClass} empty-state-icon`;
  icon.setAttribute('aria-hidden', 'true');

  container.appendChild(icon);

  if (title) {
    const heading = document.createElement('div');
    heading.className = 'empty-state-title';
    heading.textContent = title;
    container.appendChild(heading);
  }

  if (description) {
    const paragraph = document.createElement('p');
    paragraph.className = 'empty-state-text';
    paragraph.textContent = description;
    container.appendChild(paragraph);
  }

  if (showRetry) {
    const retryButton = document.createElement('button');
    retryButton.type = 'button';
    retryButton.className = 'btn btn-primary btn-sm browse-retry-button';
    retryButton.textContent = 'Try Again';

    retryButton.addEventListener('click', () => {
      fetchApprovedItems();
    });

    container.appendChild(retryButton);
  }

  grid.replaceChildren(container);
}

// Render found item cards safely
function renderBrowseItems(grid, items) {
  const fragment = document.createDocumentFragment();

  items.forEach(item => {
    const card = document.createElement('article');
    card.className = 'item-card';

    // Item image
    if (item.image) {
      const image = document.createElement('img');
      image.className = 'item-card-image';
      image.alt = item.itemName || 'Found item';
      image.loading = 'lazy';

      image.addEventListener('error', () => {
        const fallback = document.createElement('div');
        fallback.className = 'item-card-image';

        const icon = document.createElement('i');
        icon.className = 'fa-solid fa-box';
        icon.setAttribute('aria-hidden', 'true');

        fallback.appendChild(icon);
        image.replaceWith(fallback);
      }, { once: true });

      image.src = item.image;
      card.appendChild(image);

    } else {
      const imagePlaceholder = document.createElement('div');
      imagePlaceholder.className = 'item-card-image';

      const icon = document.createElement('i');
      icon.className = 'fa-solid fa-box';
      icon.setAttribute('aria-hidden', 'true');

      imagePlaceholder.appendChild(icon);
      card.appendChild(imagePlaceholder);
    }

    // Card body
    const body = document.createElement('div');
    body.className = 'item-card-body';

    const meta = document.createElement('div');
    meta.className = 'item-card-meta';

    const badge = document.createElement('span');
    badge.className = 'badge badge-type-found';
    badge.textContent = 'Found';

    const category = document.createElement('span');
    category.className = 'browse-item-category';
    category.textContent = item.category || 'Other';

    meta.append(badge, category);

    const title = document.createElement('h3');
    title.className = 'item-card-title';
    title.textContent = item.itemName || 'Unnamed item';

    const description = document.createElement('p');
    description.className = 'item-card-desc';
    description.textContent = item.description || 'No description provided.';

    body.append(meta, title, description);

    // Card footer
    const footer = document.createElement('div');
    footer.className = 'item-card-footer';

    const location = document.createElement('span');

    const locationIcon = document.createElement('i');
    locationIcon.className = 'fa-solid fa-location-dot';
    locationIcon.setAttribute('aria-hidden', 'true');

    location.appendChild(locationIcon);
    location.appendChild(
      document.createTextNode(` ${item.location || 'Location not specified'}`)
    );

    const detailsLink = document.createElement('a');
    detailsLink.className = 'btn btn-primary btn-sm';
    detailsLink.textContent = 'View & Claim →';

    const itemId = item._id ? String(item._id) : '';

    if (itemId) {
      detailsLink.href = `item-details.html?id=${encodeURIComponent(itemId)}`;
    } else {
      detailsLink.href = '#';
      detailsLink.setAttribute('aria-disabled', 'true');

      detailsLink.addEventListener('click', event => {
        event.preventDefault();
      });
    }

    footer.append(location, detailsLink);

    card.append(body, footer);
    fragment.appendChild(card);
  });

  grid.replaceChildren(fragment);
}