```javascript
/**
 * Student Registration Handler
 * Campus Connect
 */

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('registerForm');
  const submitBtn = document.getElementById('submitBtn');

  if (!form || !submitBtn) return;

  const originalButtonContent =
    '<i class="fa-solid fa-user-plus"></i> Complete Registration';

  let isSubmitting = false;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Prevent multiple submissions
    if (isSubmitting) return;

    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const studentId = document.getElementById('studentId').value.trim();
    const department = document.getElementById('department').value;
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirmPassword').value;

    // Validate required fields
    if (!name || !email || !studentId || !department || !password || !confirmPassword) {
      showAlert(
        'registerAlert',
        'Please complete all required fields.',
        'danger'
      );
      return;
    }

    // Validate password length
    if (password.length < 6) {
      showAlert(
        'registerAlert',
        'Password must contain at least 6 characters.',
        'danger'
      );
      return;
    }

    // Validate password confirmation
    if (password !== confirmPassword) {
      showAlert(
        'registerAlert',
        'Passwords do not match. Please re-enter.',
        'danger'
      );

      document.getElementById('confirmPassword').focus();
      return;
    }

    isSubmitting = true;
    submitBtn.disabled = true;
    submitBtn.innerHTML =
      '<i class="fa-solid fa-spinner fa-spin"></i> Creating Account...';

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name,
          email,
          studentId,
          department,
          password,
          confirmPassword
        })
      });

      // Safely handle the server response
      let data;

      try {
        data = await response.json();
      } catch {
        throw new Error('Invalid response received from the server.');
      }

      // Handle registration failure
      if (!response.ok || !data.success) {
        showAlert(
          'registerAlert',
          data.message || 'Registration failed. Please try again.',
          'danger'
        );
        return;
      }

      // Verify auto-login information
      if (!data.token || !data.user) {
        throw new Error(
          'Registration completed, but login information was not received. Please sign in.'
        );
      }

      // Automatically log in the newly registered student
      setAuth(data.token, data.user);

      showAlert(
        'registerAlert',
        'Account registered successfully! Redirecting...',
        'success'
      );

      // Keep the button disabled while redirecting
      setTimeout(() => {
        window.location.href = 'student-dashboard.html';
      }, 1200);

    } catch (error) {
      console.error('Registration error:', error);

      showAlert(
        'registerAlert',
        error.message || 'Unable to complete registration. Please check your connection.',
        'danger'
      );

    } finally {
      // Re-enable the button only if registration did not succeed
      if (!dataRegistrationSucceeded()) {
        isSubmitting = false;
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalButtonContent;
      }
    }
  });

  // Tracks successful registration without relying on button text
  let registrationSucceeded = false;

  function dataRegistrationSucceeded() {
    return registrationSucceeded;
  }
});
```