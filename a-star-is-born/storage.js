/* Optional progress saving for the real domain (e.g. GitHub Pages).
   Feature-detected: if browser storage is unavailable, nothing is defined
   and the experience falls back to in-memory progress plus downloads. */
(function () {
  "use strict";
  try {
    var ls = window.localStorage;
    var probe = "__vhs_probe";
    ls.setItem(probe, "1");
    ls.removeItem(probe);
    window.VHS_STORE = {
      get: function (key) { try { var v = ls.getItem(key); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
      set: function (key, value) { try { ls.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } },
      remove: function (key) { try { ls.removeItem(key); } catch (e) { /* ignore */ } }
    };
  } catch (e) { /* storage unavailable: leave VHS_STORE undefined */ }
})();
