// Who started this MCP: an AI app outside Dinoctor (Claude Desktop, Claude Code, Cursor...) or the Claude box inside
// Dinoctor (scripts/claude-director.mjs starts it with DINOCTOR_BOX=1). The box works in the person's open project
// while they watch, so a few steps are not its to take. Whole tools it may not use are its OFF_LIMITS list in
// claude-director.mjs; the steps here are single actions inside tools it may otherwise use.

import { LOOK_RULE } from "./directing.mjs";

export const IN_BOX = process.env.DINOCTOR_BOX === "1";

// The first words an AI reads about Dinoctor. An AI app outside Dinoctor is told to read the guide and open the app.
// The Claude box inside Dinoctor gets its own: its brief already holds the whole guide and the app is open, so the
// outside words sent it to read the guide a second time (about 7,500 tokens, read again on every later step) and to a
// tool it may not call (deep check A12, 2026-12-22).
const SHOTS = "Use library to see what each style offers before choosing ids. A style can have shot settings of its own (Anime): get_shot shows them as styleSettings, library category style_settings lists their ids and how to direct there, and set_look \"style\" sets them. Name a shot with shot_id, or scene and shot indexes (left out: the shot on screen, and the answer says which shot that was).";
const ALLOW = "Tools that spend the person's credits or Claude usage, delete for good, or write over a file that is already there show the person Dinoctor's own Allow / Don't allow box, with the price, and wait for their answer: just call them once (no confirm or quote needed). If the person says no, don't ask again unless they bring it up.";
export const INSTRUCTIONS = `Dinoctor is a video app where you direct animated videos: a project has scenes, a scene has shots, and a shot has a place, a cast of characters and objects, actions, text, a camera move, lighting and a transition. Before making or changing a video, read directing_guide: it is how Dinoctor's editor directs, and Dinoctor videos follow it unless the person asks otherwise. Start with open_dinoctor, then get_project. ${SHOTS} ${LOOK_RULE} ${ALLOW}`;
export const BOX_INSTRUCTIONS = `These are Dinoctor's tools, and you are in the Claude box inside Dinoctor: the app is open on the person's project, and your instructions already hold the whole directing guide, so there is nothing to open and no guide to fetch. Start with get_project. ${SHOTS} ${LOOK_RULE} ${ALLOW}`;

// Refuses a step in the box with a reason Claude can pass on. Outside the box it does nothing.
export const notInBox = (why) => {
  if (IN_BOX) throw new Error(why);
};

// Opening a template was refused in the box with "Claude is still working in this project", which Claude, being that
// Claude, could make no sense of (line-by-line check M3, 2026-12-22).
export const BOX_NO_TEMPLATE_OPEN = "Opening a template puts it in place of the whole project, so it isn't done from the Claude box. Tell the person to open it themselves in Templates and then ask again.";
// A script from a topic starts a second Claude on the person's usage for minutes (deep check A25). The box is already
// Claude: it writes the lines itself.
export const BOX_NO_TOPIC_SCRIPT = "Writing a script from a topic starts a second Claude, so it isn't done from the Claude box. Write the lines yourself and send them as lines.";
