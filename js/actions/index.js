// All the actions in one lookup, for the event listeners.
import { sheetHandlers } from "./sheet.js";
import { sessionHandlers } from "./session.js";

// Every button on the page has data-act="<name>"; this maps each name to its action
export const handlers = Object.assign({}, sheetHandlers, sessionHandlers);
