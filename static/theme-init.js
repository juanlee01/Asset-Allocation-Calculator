(() => {
  const STORAGE_KEY = "theme-preference";
  let saved = null;

  try {
    saved = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    saved = null;
  }

  // Matches fatigue.men main hub theme preference key for seamless cross-page sync.
  if (saved === "light" || saved === "dark") {
    document.documentElement.dataset.theme = saved;
  }
})();
