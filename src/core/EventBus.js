/**
 * EventBus - Lose Kopplung zwischen allen Modulen.
 * Kein Modul importiert ein anderes direkt. Alles über Events.
 * Unterstützt sync und async emit.
 */
export class EventBus {
  constructor() {
    this.listeners = new Map(); // eventName -> Set of {id, callback}
    this.nextId = 1;
  }

  on(eventName, callback) {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, new Set());
    }
    const id = `listener_${this.nextId++}`;
    this.listeners.get(eventName).add({ id, callback });
    return id;
  }

  off(listenerId) {
    for (const [eventName, set] of this.listeners) {
      for (const listener of set) {
        if (listener.id === listenerId) {
          set.delete(listener);
          if (set.size === 0) this.listeners.delete(eventName);
          return true;
        }
      }
    }
    return false;
  }

  emit(eventName, data = {}) {
    const set = this.listeners.get(eventName);
    if (!set) return;
    for (const { callback } of set) {
      try {
        callback(data);
      } catch (e) {
        console.error(`EventBus error in listener for ${eventName}:`, e);
      }
    }
  }

  async emitAsync(eventName, data = {}) {
    const set = this.listeners.get(eventName);
    if (!set) return [];
    const results = [];
    for (const { callback } of set) {
      try {
        const res = await Promise.resolve(callback(data));
        results.push(res);
      } catch (e) {
        console.error(`EventBus async error in ${eventName}:`, e);
        results.push(null);
      }
    }
    return results;
  }
}