/**
 * EventLoader - Lädt Events + Templates über mandatory manifest.json
 * aus config/events/ (inkl. Subfolders).
 * Templates werden separat für EventGenerator bereitgestellt (Issue #94).
 */
export class EventLoader {
  static async loadEvents(basePath = './config/') {
    const eventsDir = `${basePath}events/`;
    const manifestPath = `${eventsDir}manifest.json`;

    try {
      const manifestRes = await fetch(manifestPath);
      if (!manifestRes.ok) {
        console.error(`EventLoader: Manifest nicht gefunden unter ${manifestPath}. Manifest ist jetzt verpflichtend.`);
        return { entries: [], templates: [] };
      }

      const manifest = await manifestRes.json();
      const events = await this._loadFilesFromList(manifest.files || [], eventsDir);
      const templates = await this._loadTemplates(manifest.templates || [], eventsDir);

      return { entries: events.entries, templates: templates };
    } catch (e) {
      console.error('EventLoader: Fehler beim Laden des Manifests:', e);
      return { entries: [], templates: [] };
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

  static async _loadTemplates(templateList, eventsDir) {
    const allTemplates = [];
    for (const relativePath of templateList) {
      try {
        const res = await fetch(`${eventsDir}${relativePath}`);
        if (!res.ok) continue;
        const content = await res.json();
        if (content.templates && Array.isArray(content.templates)) {
          allTemplates.push(...content.templates);
        }
      } catch (e) {
        console.error(`EventLoader: Template-Fehler ${relativePath}:`, e);
      }
    }
    return allTemplates;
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
