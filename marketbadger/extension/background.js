// Chrome does not add a plugin to pages that were already open. Do it once, after installing or updating.
chrome.runtime.onInstalled.addListener(async () => {
  const [{ matches, js }] = chrome.runtime.getManifest().content_scripts;
  for (const tab of await chrome.tabs.query({ url: matches })) {
    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: js }).catch(() => { /* a sleeping or closing tab */ });
  }
});
