export function isAdminRole(role) {
  return role === 'ADMIN' || role === 'ORGANIZER';
}

export function getUserDisplayName(user) {
  return user?.fullName || user?.name || user?.email || '';
}

export function normalizeUser(user) {
  if (!user) return user;
  const fullName = user.fullName || user.name || '';
  return {
    ...user,
    fullName,
    name: user.name || fullName,
  };
}
