/* Loads the data of one profile (a folder inside data/).
   The published website always uses the one named in data/main.js.
   On your computer, add ?profile=name to look at another one. */
(function () {
  "use strict";
  var local = location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var asked = new URLSearchParams(location.search).get("profile");
  var valid = function (n) { return /^[a-z0-9_-]+$/i.test(n || ""); };
  window.PROFILE_LOCAL = local;
  window.PROFILE_ID = local && valid(asked) ? asked : window.MAIN_PROFILE;
  ["settings", "profile", "skills", "experience", "projects"].forEach(function (f) {
    document.write('<script src="data/' + window.PROFILE_ID + "/" + f + '.js"><\/script>');
  });
  if (local) {
    document.write('<script src="data/profiles.local.js"><\/script>');
    // optional file with details that are never published (see README); fine if it does not exist
    document.write('<script src="data/' + window.PROFILE_ID + '/private.js"><\/script>');
  }
})();
