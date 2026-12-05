/**
 * Brigádníci – okamžitá synchronizace Google tabulky s webem.
 *
 * Po každé úpravě tabulky počká, až se 8 s nic nemění (aby se při psaní
 * nespouštěla synchronizace po každé buňce), a pak řekne serveru, ať si
 * tabulku hned načte. Otevřené stránky webu se do ~15 s samy obnoví.
 * Bez skriptu se tabulka i tak načítá každou minutu.
 *
 * Instalace (jednou):
 *   1. V Google tabulce: Rozšíření → Apps Script.
 *   2. Smažte obsah souboru Kód.gs, vložte celý tento soubor a uložte (Ctrl+S).
 *   3. Nahoře vyberte funkci „nainstalovat“ a klikněte na Spustit.
 *      Google se zeptá na oprávnění (úprava tabulky → spouštěč, připojení
 *      k externí službě → server aplikace). Povolte.
 *   Hotovo. Funkcí „otestovat“ si můžete synchronizaci spustit ručně.
 */

const SYNC_URL = "https://kgfszhhsrxsyccxywnpn.supabase.co/functions/v1/sync-google-sheets";
const QUIET_MS = 8000;

/** Spouštěč při změně tabulky (nastaví ho funkce nainstalovat). */
function priZmene() {
  const stamp = String(Date.now());
  const props = PropertiesService.getScriptProperties();
  props.setProperty("posledniUprava", stamp);
  Utilities.sleep(QUIET_MS);
  // Přišla mezitím novější úprava? Pak synchronizuje až ta poslední.
  if (props.getProperty("posledniUprava") !== stamp) return;
  synchronizovat_();
}

function synchronizovat_() {
  for (let pokus = 0; pokus < 4; pokus += 1) {
    const response = UrlFetchApp.fetch(SYNC_URL, {
      method: "post",
      contentType: "application/json",
      payload: "{}",
      headers: { "x-sync-source": "google-sheet" },
      muteHttpExceptions: true
    });
    let body = {};
    try { body = JSON.parse(response.getContentText()); } catch (error) { body = {}; }
    if (body.status !== "skipped") return body;
    // Server právě synchronizuje nebo synchronizoval před chvílí – zkusit znovu.
    Utilities.sleep(Math.min(20, Number(body.retryAfter) || 10) * 1000);
  }
  return null;
}

/** Spusťte jednou: nastaví spouštěč při změně tabulky. */
function nainstalovat() {
  ScriptApp.getProjectTriggers()
    .filter(trigger => trigger.getHandlerFunction() === "priZmene")
    .forEach(trigger => ScriptApp.deleteTrigger(trigger));
  ScriptApp.newTrigger("priZmene").forSpreadsheet(SpreadsheetApp.getActive()).onChange().create();
  Logger.log("Hotovo – úpravy tabulky se teď na webu objeví během pár sekund.");
}

/** Ruční vyzkoušení synchronizace. */
function otestovat() {
  Logger.log(JSON.stringify(synchronizovat_()));
}
