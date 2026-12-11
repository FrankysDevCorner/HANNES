// Internal identity only; names remain the user-facing labels.
export function newLibraryIdentity() {
    const now = new Date().toISOString();
    return { libraryId: (globalThis.crypto.randomUUID?.() ?? Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (v, i) => `${[4, 6, 8, 10].includes(i) ? '-' : ''}${v.toString(16).padStart(2, '0')}`).join('')), revision: 1, createdAt: now, updatedAt: now };
}
export function reviseLibraryEntry(previous, next) {
    const changed = JSON.stringify([previous.name, previous.description, previous.groups, previous.appearance, previous.defaultInsertionMode, previous.category, previous.visible]) !== JSON.stringify([next.name, next.description, next.groups, next.appearance, next.defaultInsertionMode, next.category, next.visible]);
    return { ...next, libraryId: previous.libraryId, createdAt: previous.createdAt, revision: previous.revision + Number(changed), updatedAt: changed ? new Date().toISOString() : previous.updatedAt };
}
export function validLibraryIdentity(entry) {
    return typeof entry.libraryId === 'string' && /^[0-9a-f-]{36}$/i.test(entry.libraryId) && Number.isSafeInteger(entry.revision) && entry.revision > 0 && Number.isFinite(Date.parse(entry.createdAt)) && Number.isFinite(Date.parse(entry.updatedAt));
}
