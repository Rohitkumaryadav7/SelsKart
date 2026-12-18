document.addEventListener('DOMContentLoaded', () => {
  // Mobile navigation toggle
  const navToggle = document.getElementById('navToggle');
  const navMenu = document.getElementById('navMenu');
  if (navToggle && navMenu) {
    navToggle.addEventListener('click', () => {
      const isOpen = navMenu.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(isOpen));
    });
  }

  // Flash alert dismiss & auto-hide
  document.querySelectorAll('.alert').forEach((alertEl) => {
    const closeBtn = alertEl.querySelector('.alert-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => alertEl.remove());
    }
    setTimeout(() => {
      if (alertEl.isConnected) {
        alertEl.remove();
      }
    }, 6000);
  });

  // Quantity controls on product details page (buttons with type="button")
  document.querySelectorAll('.qty-control').forEach((control) => {
    const input = control.querySelector('.qty-input');
    const max = parseInt(control.dataset.max, 10) || 99;
    control.querySelectorAll('.qty-btn[type="button"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const current = parseInt(input.value, 10) || 1;
        if (btn.dataset.action === 'inc') {
          input.value = Math.min(max, current + 1);
        } else {
          input.value = Math.max(1, current - 1);
        }
      });
    });
  });

  // Confirm delete on admin products
  document.querySelectorAll('.js-confirm-delete').forEach((form) => {
    form.addEventListener('submit', (e) => {
      if (!window.confirm('Are you sure you want to delete this product?')) {
        e.preventDefault();
      }
    });
  });

  // Lightweight client-side form validation
  document.querySelectorAll('.js-validate-form').forEach((form) => {
    form.addEventListener('submit', (e) => {
      form.querySelectorAll('.field-error').forEach((el) => el.remove());
      form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));

      let valid = true;
      const showError = (field, msg) => {
        valid = false;
        field.classList.add('is-invalid');
        const err = document.createElement('span');
        err.className = 'field-error';
        err.textContent = msg;
        field.insertAdjacentElement('afterend', err);
      };

      form.querySelectorAll('[required]').forEach((field) => {
        const val = field.value.trim();
        if (!val) {
          showError(field, 'This field is required.');
          return;
        }
        if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
          showError(field, 'Please enter a valid email address.');
          return;
        }
        const minLen = field.getAttribute('minlength');
        if (minLen && val.length < parseInt(minLen, 10)) {
          showError(field, `Must be at least ${minLen} characters.`);
        }
      });

      if (form.hasAttribute('data-register-form')) {
        const pw = form.querySelector('input[name="password"]');
        const confirmPw = form.querySelector('input[name="confirmPassword"]');
        if (pw && confirmPw && confirmPw.value && pw.value !== confirmPw.value) {
          showError(confirmPw, 'Passwords do not match.');
        }
      }

      if (!valid) {
        e.preventDefault();
      }
    });
  });

  // Progressive-enhancement AJAX Add to Cart
  const showToast = (message) => {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  };

  document.querySelectorAll('.js-add-cart-form').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      try {
        const body = new URLSearchParams(new FormData(form));
        const res = await fetch(form.action, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body
        });

        if (res.redirected) {
          window.location.href = res.url;
          return;
        }

        const data = await res.json();
        if (data.success) {
          const badge = document.getElementById('navCartCount');
          if (badge) badge.textContent = String(data.cartCount);
          showToast(data.message || 'Added to cart.');
        } else {
          showToast(data.message || 'Could not add item to cart.');
        }
      } catch (err) {
        form.submit();
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  });
});
