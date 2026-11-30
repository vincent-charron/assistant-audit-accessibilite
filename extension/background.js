/*
 * Ouvre le panneau au clic sur l'icône de l'extension.
 *  - Chrome / Edge : API sidePanel
 *  - Firefox       : API sidebarAction
 */
if (globalThis.chrome?.sidePanel?.setPanelBehavior) {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((err) => console.error(err));
} else if (globalThis.browser?.sidebarAction) {
  browser.action.onClicked.addListener(() => browser.sidebarAction.toggle());
}
