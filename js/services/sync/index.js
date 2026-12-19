// Swap point for the sync/backend layer.
// Now: Google Sheets (Apps Script). Later: write supabase.js with the same
// methods and change this one line.
export { createSheetsSync as createSync } from './sheets.js';
