// MCP tool annotations: hints for the AI app about what a tool does to the world. They change no behavior.
// Every change Claude makes to the project is one undo step for the person, so edits are not "destructive";
// tools that remove things for good, or replace work, are.

const hint = (readOnlyHint, destructiveHint, idempotentHint, openWorldHint) => ({ readOnlyHint, destructiveHint, idempotentHint, openWorldHint });

export const READ = hint(true, false, true, false); // only reads the project or the app
export const CHANGE = hint(false, false, false, false); // changes the project, undoable
export const SET = hint(false, false, true, false); // sets a value, undoable; the same call twice gives the same result
export const REPLACE = hint(false, true, false, false); // replaces or deletes work (a delete for good waits for the person's Allow in Dinoctor)
export const PAID = hint(false, false, false, true); // reaches an outside paid service (waits for the person's Allow in Dinoctor)
export const LOCAL = hint(false, false, false, false); // acts on the app or files on this computer
export const READ_OUTSIDE = hint(true, false, true, true); // only reads, but asks an outside service (the person's own accounts)
export const SET_OUTSIDE = hint(false, false, true, true); // reads the person's outside account, may set a value, undoable
export const PAID_REPLACE = hint(false, true, false, true); // outside paid service that changes a saved picture (asks first)
