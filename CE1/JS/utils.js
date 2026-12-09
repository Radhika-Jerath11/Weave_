/* ==========================================================================
   Weave — Utilities
   Small shared helpers. escapeHTML() must be used on any user-supplied text
   (task titles, descriptions, names, emails) before it is placed into an
   innerHTML template, otherwise input like <img onerror=...> would execute.
   ========================================================================== */

const Utils = (function () {
  const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function escapeHTML(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/[&<>"']/g, ch => MAP[ch]);
  }

  return { escapeHTML };
})();
