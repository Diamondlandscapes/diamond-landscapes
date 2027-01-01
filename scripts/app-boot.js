/* Diamond Landscapes — app-boot
   Classic script, shared globals, no build step. Loaded from index.html. */
// Initialize Firebase — listeners attach automatically and push live data
gsLoad().then(function(ok) {
  if (!ok) console.warn('Firebase init failed — app running on local cache');
  if (typeof startAppUpdateChecks === 'function') startAppUpdateChecks();
  setTimeout(retryPendingPhotos, 6000); // re-send any photos that failed to upload earlier
});
document.title = 'Diamond Landscapes';
var tdEl2 = document.getElementById('topbar-date'); if(tdEl2) tdEl2.textContent = new Date().toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'});
var todayDay = new Date().toLocaleDateString('en-US',{weekday:'long'});
if (typeof DAYS_OF_WEEK !== 'undefined' && DAYS_OF_WEEK.indexOf(todayDay) !== -1) state.routeDay = todayDay;
renderDashboard();
