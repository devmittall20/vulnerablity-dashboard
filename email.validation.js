const isValidEmail = value => {
  if (typeof value !== 'string' || value.length > 254 || value.trim() !== value || /\\s/.test(value)) return false;
  const at = value.indexOf('@');
  if (at <= 0 || at !== value.lastIndexOf('@') || at === value.length - 1) return false;
  const domain = value.slice(at + 1);
  const dot = domain.lastIndexOf('.');
  return dot > 0 && dot < domain.length - 1 && !domain.includes('..') && !value.slice(0, at).includes('..');
};
module.exports = { isValidEmail };
