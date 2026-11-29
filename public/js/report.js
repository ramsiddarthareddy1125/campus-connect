
/**
 * Report Item Form Logic
 * Campus Connect
 */

document.addEventListener('DOMContentLoaded', () => {
  const token = getAuthToken();
  const user = getCurrentUser();

  // Require student login
  if (!token || !user) {
    window.location.href = 'login.html';
    return;
  }

  if (user.role === 'admin') {
    window.location.href = 'admin-dashboard.html';
    return;
  }

  const form = document.getElementById('reportItemForm');
  const submitBtn = document.getElementById('submitBtn');

  const imageInput = document.getElementById('image');
  const previewContainer = document.getElementById('imagePreviewContainer');
  const previewImg = document.getElementById('imagePreview');

  const dateInput = document.getElementById('dateReported');

  if (!form || !submitBtn) {
    console.error('Report form elements could not be found.');
    return;
  }

  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/webp'
  ];

  const maxFileSize = 5 * 1024 * 1024;

  let isSubmitting = false;
  let previewRequestNumber = 0;

  const originalButtonHTML = submitBtn.innerHTML;

  // -----------------------------------------
  // 1. Set today's local date
  // -----------------------------------------

  function getLocalDate() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  if (dateInput) {
    const today = getLocalDate();

    dateInput.max = today;

    if (!dateInput.value) {
      dateInput.value = today;
    }
  }

  // -----------------------------------------
  // 2. Display safe alert messages
  // -----------------------------------------

  function setReportAlert(message, type = 'danger') {
    const alertContainer = document.getElementById('reportAlert');

    if (!alertContainer) return;

    alertContainer.replaceChildren();

    const allowedTypes = ['success', 'danger'];

    const safeType = allowedTypes.includes(type)
      ? type
      : 'danger';

    const alert = document.createElement('div');

    alert.className = `alert alert-${safeType}`;
    alert.setAttribute('role', safeType === 'danger' ? 'alert' : 'status');

    alert.textContent = message;

    alertContainer.appendChild(alert);
  }

  function clearReportAlert() {
    const alertContainer = document.getElementById('reportAlert');

    if (alertContainer) {
      alertContainer.replaceChildren();
    }
  }

  // -----------------------------------------
  // 3. Set initial Lost / Found selection
  // -----------------------------------------

  const urlParams = new URLSearchParams(window.location.search);
  const typeParam = urlParams.get('type');

  const initialType = typeParam === 'found' ? 'found' : 'lost';

  const initialRadio = document.getElementById(
    initialType === 'found' ? 'typeFound' : 'typeLost'
  );

  if (initialRadio) {
    initialRadio.checked = true;
  }

  updateTypeStyling(initialType);

  // -----------------------------------------
  // 4. Lost / Found radio button listeners
  // -----------------------------------------

  const typeRadios = document.querySelectorAll(
    'input[name="type"]'
  );

  typeRadios.forEach(radio => {
    radio.addEventListener('change', event => {
      if (event.target.checked) {
        updateTypeStyling(event.target.value);
        clearReportAlert();
      }
    });
  });

  // -----------------------------------------
  // 5. Image preview and validation
  // -----------------------------------------

  function clearImagePreview() {
    previewRequestNumber++;

    if (imageInput) {
      imageInput.value = '';
    }

    if (previewContainer) {
      previewContainer.style.display = 'none';
    }

    if (previewImg) {
      previewImg.removeAttribute('src');
    }
  }

  function validateImage(file) {
    if (!file) {
      return {
        valid: true
      };
    }

    if (!allowedTypes.includes(file.type)) {
      return {
        valid: false,
        message: 'Invalid image format. Please upload JPG, PNG or WebP.'
      };
    }

    if (file.size > maxFileSize) {
      return {
        valid: false,
        message: 'Image size must not exceed 5 MB.'
      };
    }

    if (file.size === 0) {
      return {
        valid: false,
        message: 'The selected image is empty. Please choose another image.'
      };
    }

    return {
      valid: true
    };
  }

  if (imageInput && previewContainer && previewImg) {
    imageInput.addEventListener('change', () => {
      clearReportAlert();

      const file = imageInput.files[0];

      if (!file) {
        clearImagePreview();
        return;
      }

      const validation = validateImage(file);

      if (!validation.valid) {
        clearImagePreview();
        setReportAlert(validation.message, 'danger');
        return;
      }

      const requestNumber = ++previewRequestNumber;
      const reader = new FileReader();

      reader.onload = event => {
        // Ignore an outdated preview request.
        if (requestNumber !== previewRequestNumber) {
          return;
        }

        if (!imageInput.files[0] || imageInput.files[0] !== file) {
          return;
        }

        previewImg.src = event.target.result;
        previewContainer.style.display = 'block';
      };

      reader.onerror = () => {
        if (requestNumber !== previewRequestNumber) {
          return;
        }

        clearImagePreview();

        setReportAlert(
          'Unable to preview this image. Please try another file.',
          'danger'
        );
      };

      reader.readAsDataURL(file);
    });
  }

  // -----------------------------------------
  // 6. Validate report date
  // -----------------------------------------

  function validateReportDate() {
    if (!dateInput || !dateInput.value) {
      return {
        valid: false,
        message: 'Please select the date the item was lost or found.'
      };
    }

    const today = getLocalDate();

    if (dateInput.value > today) {
      return {
        valid: false,
        message: 'The report date cannot be in the future.'
      };
    }

    return {
      valid: true
    };
  }

  // -----------------------------------------
  // 7. Submit item report
  // -----------------------------------------

  form.addEventListener('submit', async event => {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    clearReportAlert();

    // Validate selected type.
    const selectedType = form.querySelector(
      'input[name="type"]:checked'
    );

    if (!selectedType) {
      setReportAlert(
        'Please select whether you lost or found an item.',
        'danger'
      );
      return;
    }

    // Validate date.
    const dateValidation = validateReportDate();

    if (!dateValidation.valid) {
      setReportAlert(dateValidation.message, 'danger');
      return;
    }

    // Validate image again before uploading.
    if (imageInput && imageInput.files.length > 0) {
      const imageValidation = validateImage(imageInput.files[0]);

      if (!imageValidation.valid) {
        clearImagePreview();
        setReportAlert(imageValidation.message, 'danger');
        return;
      }
    }

    // Prevent duplicate submissions.
    isSubmitting = true;
    submitBtn.disabled = true;

    submitBtn.replaceChildren();

    const spinner = document.createElement('i');
    spinner.className = 'fa-solid fa-spinner fa-spin';

    submitBtn.append(
      spinner,
      document.createTextNode(' Submitting Report...')
    );

    const formData = new FormData(form);

    try {
      const response = await fetch('/api/items', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      // Handle unexpected or invalid JSON responses.
      let data;

      try {
        data = await response.json();
      } catch {
        throw new Error(
          'The server returned an invalid response. Please try again.'
        );
      }

      if (response.status === 401) {
        setReportAlert(
          'Your session has expired. Please log in again.',
          'danger'
        );

        setTimeout(() => {
          if (typeof logout === 'function') {
            logout();
          } else {
            window.location.href = 'login.html';
          }
        }, 1200);

        return;
      }

      if (!response.ok || !data.success) {
        setReportAlert(
          data.message || 'Failed to submit report. Please try again.',
          'danger'
        );

        return;
      }

      // Successful submission.
      setReportAlert(
        'Your report has been submitted successfully! It is now pending administrative verification.',
        'success'
      );

      // Reset form.
      form.reset();

      clearImagePreview();

      // Restore Lost as the default selection.
      const lostRadio = document.getElementById('typeLost');

      if (lostRadio) {
        lostRadio.checked = true;
      }

      updateTypeStyling('lost');

      // Restore today's date.
      if (dateInput) {
        dateInput.value = getLocalDate();
      }

      // Redirect to My Reports.
      setTimeout(() => {
        window.location.href = 'my-reports.html';
      }, 1500);

    } catch (error) {
      console.error('Report submission error:', error);

      setReportAlert(
        error.message ||
        'Unable to connect to the server. Please check your connection and try again.',
        'danger'
      );

    } finally {
      isSubmitting = false;
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalButtonHTML;
    }
  });
});


// =========================================
// 8. Update Lost / Found visual styling
// =========================================

function updateTypeStyling(type) {
  const labelLost = document.getElementById('labelTypeLost');
  const labelFound = document.getElementById('labelTypeFound');

  const formHeading = document.getElementById('formHeading');
  const dateLabel = document.getElementById('dateLabel');
  const locationLabel = document.getElementById('locationLabel');

  const lostRadio = document.getElementById('typeLost');
  const foundRadio = document.getElementById('typeFound');

  if (type === 'found') {
    if (foundRadio) {
      foundRadio.checked = true;
    }

    if (labelFound) {
      labelFound.classList.add('selected');
    }

    if (labelLost) {
      labelLost.classList.remove('selected');
    }

    if (formHeading) {
      formHeading.textContent = 'Report a Found Belonging';
    }

    if (dateLabel) {
      dateLabel.textContent = 'Date Found';
    }

    if (locationLabel) {
      locationLabel.textContent = 'Where was it found?';
    }

  } else {
    if (lostRadio) {
      lostRadio.checked = true;
    }

    if (labelLost) {
      labelLost.classList.add('selected');
    }

    if (labelFound) {
      labelFound.classList.remove('selected');
    }

    if (formHeading) {
      formHeading.textContent = 'Report a Lost Belonging';
    }

    if (dateLabel) {
      dateLabel.textContent = 'Date Lost';
    }

    if (locationLabel) {
      locationLabel.textContent = 'Where was it lost?';
    }
  }
}
