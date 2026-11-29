
/**
 * Campus Connect - Shared Frontend Core Utilities
 */

// Storage keys
const TOKEN_KEY = 'campus_connect_token';
const USER_KEY = 'campus_connect_user';

// Auth State Helpers
function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function getCurrentUser() {
  const user = localStorage.getItem(USER_KEY);
  return user ? JSON.parse(user) : null;
}

function setAuth(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function logout() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  window.location.href = 'login.html';
}

// UI Alert Helper
function showAlert(containerId, message, type = 'danger') {
  const container = document.getElementById(containerId);
  if (!container) return;

  const icon = type === 'success'
    ? 'circle-check'
    : (type === 'info' ? 'circle-info' : 'triangle-exclamation');

  container.innerHTML = `
    <div class="alert alert-${type}">
      <i class="fa-solid fa-${icon}"></i>
      <div>${message}</div>
    </div>
  `;
}

// Date Formatter Helper
function formatDate(dateString) {
  if (!dateString) return 'N/A';

  const d = new Date(dateString);

  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

// Mobile Navbar Toggle & Header Auth Setup
document.addEventListener('DOMContentLoaded', () => {

  const menuToggle = document.getElementById('menuToggle');
  const navLinks = document.getElementById('navLinks');

  // Mobile Navigation
  if (menuToggle && navLinks) {
    menuToggle.addEventListener('click', () => {
      navLinks.classList.toggle('show');
    });
  }

  // Update navigation based on authentication status
  const user = getCurrentUser();
  const token = getAuthToken();
  const navAuthSection = document.getElementById('navAuthSection');

  // Toggle student-only navigation items
  const studentNavItems = document.querySelectorAll('.student-only');

  if (user && user.role === 'student') {
    studentNavItems.forEach(el => {
      el.style.display = 'block';
    });
  }

  if (navAuthSection) {

    if (token && user) {

      if (user.role === 'admin') {

        navAuthSection.innerHTML = `
          <div class="user-badge">
            <i class="fa-solid fa-user-shield"
               style="color: var(--primary-navy-light);"></i>
            <span></span>
          </div>

          <a href="admin-dashboard.html"
             class="btn btn-outline btn-sm">
             Admin Panel
          </a>

          <button type="button"
                  class="btn btn-outline btn-sm"
                  data-action="logout"
                  aria-label="Log Out">
            <i class="fa-solid fa-arrow-right-from-bracket"></i>
          </button>
        `;

      } else {

        navAuthSection.innerHTML = `
          <div class="user-badge">
            <i class="fa-solid fa-graduation-cap"
               style="color: var(--accent-teal);"></i>
            <span></span>
          </div>

          <button type="button"
                  class="btn btn-outline btn-sm"
                  data-action="logout"
                  title="Log Out">
            <i class="fa-solid fa-arrow-right-from-bracket"></i>
            Log Out
          </button>
        `;
      }

      // Safely insert the user's name
      const userName = navAuthSection.querySelector('.user-badge span');

      if (userName) {
        userName.textContent = user.name || 'User';
      }

      // Attach logout event listener
      const logoutButton = navAuthSection.querySelector('[data-action="logout"]');

      if (logoutButton) {
        logoutButton.addEventListener('click', logout);
      }
    }
  }

  // Homepage data
  if (
    window.location.pathname.endsWith('index.html') ||
    window.location.pathname === '/' ||
    window.location.pathname.endsWith('/')
  ) {
    loadHomepageData();
  }

});


// Escape database values before inserting them into homepage HTML.
function escapeHomepageHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

// Load Homepage Stats & Showcase
async function loadHomepageData() {

  try {

    const res = await fetch('/api/dashboard/stats');
    const data = await res.json();

    if (data.success) {

      if (document.getElementById('statReturned')) {
        document.getElementById('statReturned').textContent =
          data.stats.totalReturned;
      }

      if (document.getElementById('statFound')) {
        document.getElementById('statFound').textContent =
          data.stats.approvedFound;
      }

      if (document.getElementById('statLost')) {
        document.getElementById('statLost').textContent =
          data.stats.activeLost;
      }

      if (document.getElementById('statStudents')) {
        document.getElementById('statStudents').textContent =
          data.stats.totalStudents;
      }

      // Render recent items
      const recentContainer =
        document.getElementById('recentItemsContainer');

      if (recentContainer) {

        if (!data.recentItems || data.recentItems.length === 0) {

          recentContainer.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1;">
              <i class="fa-solid fa-box-open empty-state-icon"></i>
              <div class="empty-state-title">
                No items reported yet
              </div>
              <p class="empty-state-text">
                Recently found and verified items will appear right here.
              </p>
            </div>
          `;

          return;
        }

        const currentUser = getCurrentUser();
        const canManagePhotos = Boolean(
          getAuthToken() && currentUser && currentUser.role === 'admin'
        );

        recentContainer.innerHTML = data.recentItems.map(item => {
          const itemId = escapeHomepageHTML(item._id);
          const itemName = escapeHomepageHTML(item.itemName);
          const imageUrl = typeof item.image === 'string' ? item.image.trim() : '';

          return `
          <div class="item-card">

            <div class="item-photo-wrap" style="position:relative;">
              ${
                imageUrl
                  ? `<img src="${escapeHomepageHTML(imageUrl)}"
                          alt="${itemName}"
                          class="item-card-image">`
                  : `<div class="item-card-image">
                       <i class="fa-solid fa-box" aria-hidden="true"></i>
                     </div>`
              }
              ${canManagePhotos ? `
                <button type="button"
                        class="btn btn-primary btn-sm"
                        data-action="home-upload-photo"
                        data-id="${itemId}"
                        style="position:absolute;right:10px;bottom:10px;z-index:2;">
                  <i class="fa-solid fa-camera"></i> Add / Replace Photo
                </button>` : ''}
            </div>

            <div class="item-card-body">

              <div class="item-card-meta">

                <span class="badge ${
                  item.type === 'lost'
                    ? 'badge-type-lost'
                    : 'badge-type-found'
                }">
                  ${item.type}
                </span>

                <span style="font-size: 12px; color: var(--text-muted);">
                  ${item.category}
                </span>

              </div>

              <h3 class="item-card-title">
                ${item.itemName}
              </h3>

              <p class="item-card-desc">
                ${item.description}
              </p>

            </div>

            <div class="item-card-footer">

              <span>
                <i class="fa-solid fa-location-dot"></i>
                ${item.location}
              </span>

              <a href="item-details.html?id=${item._id}"
                 class="btn btn-primary btn-sm">
                Details &rarr;
              </a>

            </div>

          </div>
        `;
        }).join('');

        // Old /uploads paths may no longer exist after a Render deployment.
        // Show a placeholder until an administrator replaces the image with a Cloudinary upload.
        recentContainer.querySelectorAll('img.item-card-image').forEach(image => {
          image.addEventListener('error', () => {
            const placeholder = document.createElement('div');
            placeholder.className = 'item-card-image';

            const icon = document.createElement('i');
            icon.className = 'fa-solid fa-box';
            icon.setAttribute('aria-hidden', 'true');

            placeholder.appendChild(icon);
            image.replaceWith(placeholder);
          }, { once: true });
        });

        if (canManagePhotos && !recentContainer.dataset.photoUploadHandlerAttached) {
          recentContainer.dataset.photoUploadHandlerAttached = 'true';
          recentContainer.addEventListener('click', async (event) => {
            const button = event.target.closest('[data-action="home-upload-photo"]');
            if (!button) return;

            const input = document.createElement('input');
            input.type = 'file';
            input.accept = 'image/jpeg,image/png,image/webp';

            input.addEventListener('change', async () => {
              const file = input.files && input.files[0];
              if (!file) return;

              if (file.size > 5 * 1024 * 1024) {
                alert('Image size cannot exceed 5 MB.');
                return;
              }

              const formData = new FormData();
              formData.append('image', file);
              button.disabled = true;
              button.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Uploading...';

              try {
                const response = await fetch(
                  `/api/items/${encodeURIComponent(button.dataset.id)}/image`,
                  {
                    method: 'PUT',
                    headers: {
                      Authorization: `Bearer ${getAuthToken()}`
                    },
                    body: formData
                  }
                );
                const result = await response.json();

                if (!response.ok || !result.success) {
                  throw new Error(result.message || 'Photo upload failed.');
                }

                alert('Photo uploaded successfully. The homepage will refresh now.');
                await loadHomepageData();
              } catch (error) {
                console.error('Homepage photo upload failed:', error);
                alert(error.message || 'Unable to upload this photo.');
                button.disabled = false;
                button.innerHTML = '<i class="fa-solid fa-camera"></i> Add / Replace Photo';
              }
            }, { once: true });

            input.click();
          });
        }

      }
    }

  } catch (error) {

    console.error('Failed to load homepage data:', error);

  }
}