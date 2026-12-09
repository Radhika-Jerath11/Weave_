/* ==========================================================================
   Weave — Storage Layer
   ========================================================================== */

const SESSION_KEY = 'weaveSession';

export const Storage = {
  getSession() {
    try {
      return JSON.parse(sessionStorage.getItem(SESSION_KEY));
    } catch {
      return null;
    }
  },
  setSession(user) {
    if (!user) return;
    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ name: user.name, email: user.email })
    );
  },
  clearSession() {
    sessionStorage.removeItem(SESSION_KEY);
  },
  loadActivities(user) {
    if (!user) return [];
    try {
      return (
        JSON.parse(
          localStorage.getItem(`taskflow_activities_${user.email}`)
        ) || []
      );
    } catch {
      return [];
    }
  },
  saveActivities(user, activities) {
    if (!user) return;
    localStorage.setItem(
      `taskflow_activities_${user.email}`,
      JSON.stringify(activities)
    );
  },
};
