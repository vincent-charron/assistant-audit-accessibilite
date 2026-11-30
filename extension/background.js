/*
 * Ouvre le panneau au clic sur l'icône de l'extension.
 *  - Chrome / Edge : API sidePanel
 *  - Firefox       : API sidebarAction
 * Fichier universel ; build.mjs retire de chaque paquet le bloc de l'autre navigateur.
 */
// <chrome>
if (globalThis.chrome?.sidePanel?.setPanelBehavior) {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((err) => console.error(err));
}
// </chrome>
// <firefox>
if (globalThis.browser?.sidebarAction) {
  browser.action.onClicked.addListener(() => browser.sidebarAction.toggle());
}
// </firefox>
