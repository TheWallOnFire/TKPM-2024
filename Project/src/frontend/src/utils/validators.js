export function validateEmail(email) {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
}

export function validatePassword(password) {
  if (password.length < 6) return 'Mật khẩu phải có ít nhất 6 ký tự';
  return null;
}

export function validateRequired(value, fieldName) {
  if (!value || (typeof value === 'string' && !value.trim())) {
    return `${fieldName} không được để trống`;
  }
  return null;
}

export function validatePhone(phone) {
  const re = /^(0[3|5|7|8|9])+([0-9]{8})$/;
  if (!phone) return null;
  if (!re.test(phone)) return 'Số điện thoại không hợp lệ';
  return null;
}

export function validateQuantity(qty, min = 1, max = 10) {
  if (qty < min) return `Số lượng tối thiểu là ${min}`;
  if (qty > max) return `Số lượng tối đa là ${max}`;
  return null;
}

export function validateForm(rules) {
  const errors = {};
  let isValid = true;

  for (const [field, validators] of Object.entries(rules)) {
    for (const validator of validators) {
      const error = validator();
      if (error) {
        errors[field] = error;
        isValid = false;
        break;
      }
    }
  }

  return { isValid, errors };
}
