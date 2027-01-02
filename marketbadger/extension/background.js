// Chrome does not add a plugin to pages that were already open. Do it once, after installing or updating.
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  const [{ matches, js }] = chrome.runtime.getManifest().content_scripts;
  for (const tab of await chrome.tabs.query({ url: matches })) {
    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: js }).catch(() => { /* a sleeping or closing tab */ });
  }
  if (reason === 'install') chrome.tabs.create({ url: 'tracked.html' });
});

// The toolbar button: on Amazon it opens the comparison, anywhere else the plugin's own page.
chrome.action.onClicked.addListener(async (tab) => {
  try { await chrome.tabs.sendMessage(tab.id, 'open'); } catch { chrome.tabs.create({ url: 'tracked.html' }); }
});
