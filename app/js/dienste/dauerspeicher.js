// Den Browser bitten, den Speicher dieser Seite nicht von selbst zu leeren. Ohne eigene Oberfläche; eine Ablehnung und
// Browser ohne diese Funktion bleiben folgenlos.
let gefragt = false;

/** Nach dem Einplanen aufrufen: Erst ab dann gibt es etwas zu verlieren. Fragt höchstens einmal je Start. */
export async function bitteUmDauerspeicher() {
  if (gefragt) return;
  gefragt = true;
  try {
    const { storage } = navigator;
    if (!storage?.persist || await storage.persisted?.()) return;
    await storage.persist();
  } catch { /* dann eben nicht */ }
}
