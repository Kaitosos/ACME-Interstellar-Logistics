/**
 * EventLoader - Lädt Events ausschließlich über das mandatory manifest.json
 * aus config/events/ (inkl. Subfolders).
 * Jede Datei kann sein: einzelnes Event-Objekt, Array oder { entries: [...] }.
 * Kein Fallback mehr auf die alte config/events.json (Manifest ist jetzt Pflicht).
 */
export class EventLoader {
  static async loadEvents(basePath = './config/') {
    const eventsDir = `${basePath}events/`;
    const manifestPath = `${eventsDir}manifest.json`;

    try {
      const manifestRes = await fetch(manifestPath);
      if (!manifestRes.ok) {
        console.error(`EventLoader: Manifest nicht gefunden unter ${manifestPath}. Manifest ist jetzt verpflichtend.`);
        return { entries: [] };
      }

      const manifest = await manifestRes.json();
      if (!manifest.files || !Array.isArray(manifest.files)) {
        console.error('EventLoader: manifest.json hat kein gültiges "files"-Array.');
        return { entries: [] };
      }

      return await this._loadFilesFromList(manifest.files, eventsDir);
    } catch (e) {
      console.error('EventLoader: Fehler beim Laden des Manifests:', e);
      return { entries: [] };
    }
  }

  static async _loadFilesFromList(fileList, eventsDir) {
    const allEntries = [];

    for (const relativePath of fileList) {
      try {
        const res = await fetch(`${eventsDir}${relativePath}`);
        if (!res.ok) {
          console.warn(`EventLoader: Datei nicht ladbar: ${relativePath} (HTTP ${res.status})`);
          continue;
        }

        const content = await res.json();
        const normalized = this._normalizeToEntries(content);
        allEntries.push(...normalized.entries);
      } catch (e) {
        console.error(`EventLoader: Fehler beim Parsen von ${relativePath}:`, e);
      }
    }

    return { entries: allEntries };
  }

  static _normalizeToEntries(content) {
    if (Array.isArray(content)) {
      return { entries: content };
    }
    if (content && Array.isArray(content.entries)) {
      return { entries: content.entries };
    }
    if (content && typeof content === 'object' && content.id && content.title) {
      return { entries: [content] };
    }
    return { entries: [] };
  }
}
