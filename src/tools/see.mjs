// SEE tools: the styles and their libraries, the project format explained, a picture of a shot, rendering, and project
// files. Most run inside the open Dinoctor window.

import { z } from "zod";
import path from "node:path";
import { IN_BOX } from "../box.mjs";
import { DIRECTING, LOOK_RULE } from "../directing.mjs";
import { api, askPerson, page } from "../connect.mjs";
import { LOCAL, READ, REPLACE } from "./hints.mjs";
import { SHOT_ARGS, shotIdOf, withoutShot } from "./shot.mjs";

// A file that is already there is written over only after the person's Allow in Dinoctor's own window (the engine
// refuses the step without it: scripts/agent-bridge.mjs needsAllow). Before, replace: true was enough, and an AI could
// write over any video or another project without anyone being asked (deep check A23, 2026-12-22). Answers the
// arguments to send, with the Allow's token when one was needed.
const allowedOver = async (args, tool, file, withWhat) => {
  if (!args.replace || typeof file !== "string" || !file) return args;
  const there = await api("GET", `/api/render/exists?path=${encodeURIComponent(file)}`).catch(() => ({ exists: false }));
  if (!there.exists) return args;
  const approval = await askPerson({ calls: [{ route: `page:${tool}`, body: args }], what: `Replace the file "${path.basename(file).slice(0, 80)}" with ${withWhat}. The file that is there now goes to the Trash or is kept as a backup.`, service: "This computer", count: "1 file", price: "Free. The old file can be put back." });
  return { ...args, approval };
};

// Keep it short: an AI reads it once before editing.
const HOW_TO = `# Dinoctor project format (for edit_project and the other edit tools)

Project { style, format: "horizontal" (16:9, 960x540 preview) | "vertical" (9:16) | "square" (1:1) | "p45" (4:5) | "p34" (3:4) | "p58" (5:8) | "w21" (2:1) | "w219" (21:9), scenes: Scene[], sound?, script?, media? }
- style: one id from list_styles. Every id below (characters, places, lights, cameras...) must come from library for this style.
Scene { id, name, shots: Shot[], footage?: true (never plays, only used inside other shots), trying?: true (a sample on trial), markers? }
- Every scene needs at least one shot. The film = scenes without footage/trying, in order.

Shot (paths look like /scenes/0/shots/1/transition; get_shot shows a real one, copy its shape; seconds and speed change only through set_length):
- seconds: length in seconds (30 frames a second). Transitions and outros add frames on top (see below).
- place: { id, name, sky, horizon, floor (colours), dark, stars, clouds, orb: "none"|"sun"|"moon", walls, items: PlaceItem[], ground? (-3..3) }.
  Pick a place from library "places" and copy its id/name; the page fills the colours. items: { id, kind (an object id), x, z, size }.
- lighting: { preset (a light id from library "lights"), ambient (#hex), level (0..1 how much of the ambient), lights: [{ id, color, x (-14..14), y (0.2..12 height), z (-12..12), intensity, flicker }] }.
- cast: Member[] { id, name, source: "character"|"object", ref (an id from library characters/objects), x (-12..12 left/right; leave it out to auto-space), z (near/far: 0 is the front line, NEGATIVE is farther, about -25..5), y (height above ground, -3..10), size (1 normal, 0.3..4), spin (deg, like a wheel), turn (deg, like on a stage), facing: "left"|"right", tint?, glow?: {color, strength, pulse}, blend?: {opacity 0..100, mode} }.
- camera: a move id from library "cameras". strength: 0..100 (how big the move is). wiggle: handheld shake, 0 = locked off (1 is normal).
- On a shot with a speed (2x, 0.5x), the times kept inside it count the shot's content, not the screen: in what get_shot's value shows and edit_project writes, keyframe and cameraKeys "at" and an element's enter/leave are CONTENT SECONDS (on-screen seconds x speed: on a 2x shot, 1 s on screen is at 2). The tools set_keyframes, set_camera and set_element are the other way: they TAKE on-screen seconds and work the content time out themselves, so never multiply for them. kit.cutFrom and kit.freezeAt are CONTENT FRAMES at 30 a second (on a 2x shot, 1 s on screen is frame 60). Sound inside a film placed in a shot (a nested film: voices, a video's own sound) is muted when that shot plays at any speed but 1x, in the preview and the export.
- cameraKeys?: CameraBeat[] { at (seconds), x, y, z (where it looks), distance (2..40), height (0.3..30), angle (deg around, -360..360), roll (tilt of the frame, kept here in RADIANS, -3.2..3.2; set_camera takes and answers DEGREES), ease? } — directs the camera moment by moment and wins over camera.
- actions: SceneAction[] { id, type (an action id from library "actions"), actor (a cast member id), target? (another member id, for actions marked needsTarget), when: "start"|"middle"|"end", at? (% 0..100 through the shot, exact), speed?, amount? }.
- emotions: { id, member, emotion (an emotion id), at (% through the shot) }[]. talks: { id, member, from, to (%) }[]. looks?: { id, member, target, from, to (%) }[].
- texts: SceneText[] { id, words, preset (library "text_presets"), x, y (% of the frame, centre of the text: 50,50 is the middle), size (1 normal, 0.3..3), action (library "text_animations"), when: "start"|"middle"|"end", at?, until? (% through the shot it appears/leaves), font?, color?, lineWords?, sweep: {on, loop, when}, glow: {on, color, pulse} }.
- transition: how it changes into the NEXT shot: a transition id from library "transitions" ("cut" = none). transitionSeconds? overrides its length. transitionColor?, transitionWord?, transitionAt? [0..1, 0..1] for the ones that use them.
- outro: { camera?: outro camera id, effect?: outro effect id, character?: { move, ref, size } } — plays at the end of the shot, before the transition.
- adjust?: whole-picture looks, see library "looks": { grain|noise|vignette|hold|curve|warp|paper|duotone: { on: true, ...settings } }. Set them with set_look.
- elements?: the Effects menu, moving elements and pieces placed by hand (styles that have them): see library "elements". Add and change them with set_element. Samples, Presets (hooks, labels, cards): add_preset. Documentary worlds: set_world. Each sound's volume, fades, trims, effect and ending: sound_fx.
- mask?, lens? { target: member id|"lead"|"manual", distance, blur, range, show }, paths? (members walk along points [x, z] over timing % ranges), notes?, voice?, sound?.
- thumb: a picture the page takes by itself. Never write it.

Timing units: shot.seconds and keyframe "at" are SECONDS; actions/emotions/talks/looks/texts at/from/to/until are PERCENT (0..100) of the shot.

Keyframes (shot.keys): { "<track>": [{ at (seconds into the shot), values: { name: number }, hold?: { name: string|boolean }, ease?: "smooth"|"even"|"fast-start"|"slow-start"|"punch"|"bounce"|"custom", bez? [x1,y1,x2,y2] }] }, keys sorted by at.
Tracks and what they can animate:
- "cast:<member id>": x, y, z, size, spin, turn
- "item:<place item id>": x, z, size
- "cast:<member id>" also: opacity
- "text:<text id>": x, y, size, opacity, rot, fxBlur, fxBright, fxContrast, fxColor, fxGray, depth
- "light:<light id>": x, y, z, intensity (hold: color)
- "scene:light": level (hold: ambient)
- "mask:shot": x, y, w, h, turn, feather (hold: shape, invert)
- "element:<element id>": amount, size, x, y, rot
- "dof:shot": focus (Documentary, after set_camera focus). "backdrop:shot": scale, x, y, rot of the background picture
- "adjust:<group>": that look's number settings, like "adjust:grain": amount, size
A value with no key uses the thing's own setting. Each key's ease is how it travels on to the next key. Put a key at 0 with the start values when you animate something.

Ids: new things need unique ids (like "member-claude-1", "text-claude-2"). edit_project is the last resort: a tool that sets the same thing checks more and converts times for you. ${LOOK_RULE}`;

// How the render started by render { action: "start" } is going.
const renderStatus = async () => {
  const s = await api("GET", "/api/render");
  if (!s || !s.stage) return { running: false, note: "No render has run since Dinoctor started (or its file was deleted)." };
  return { running: !!s.running, done: !!s.done && !s.cancelled && !s.error, stage: s.stage, progress: Math.round((s.progress ?? 0) * 100) / 100, frame: s.frame, total: s.total, seconds: s.seconds, file: s.done && !s.error && !s.cancelled ? s.file : undefined, error: s.error || undefined, cancelled: s.cancelled || undefined, note: s.note || undefined };
};

export const SEE = [
  {
    name: "list_styles",
    description:
      "Read-only: every built-in Dinoctor style with its id, name, what it's for and its depth (2D, 2.5D or real 3D), with the project's current style marked. Use an id with library (what it offers), new_project or set_style. The person's own styles are listed by my_styles.",
    schema: {},
    annotations: READ,
    run: () => page("list_styles"),
  },
  {
    name: "library",
    description:
      "Read-only: the ids a style offers, by category (characters, objects, places, cameras, actions, emotions, text_presets, text_animations, transitions and outro moves, lights, looks, elements, samples, presets, worlds, sound_effects, style_settings), with names and short notes. With no category and no search it returns counts only; pass category and/or search to keep answers small. Every id you pass to set_cast, direct_cast, set_text, set_camera, set_light, set_place or set_transition must come from here. For ready-made shot recipes to add, use samples.",
    schema: {
      style: z.string().optional().describe("A style id from list_styles. Default: the project's style."),
      category: z.string().optional().describe("One of: characters, objects, places, cameras, actions, emotions, text_presets, text_animations, transitions, lights, looks, elements (moving and placed effects), samples, presets (Samples, Presets), worlds (Documentary), sound_effects (voice effects and endings), style_settings (the ids a style's own settings take, Anime: colour worlds, camera moves, arrivals, blinks, effects, body effects; it also says how to direct in that style)."),
      search: z.string().optional().describe("Words to look for in id, name, group and note, like 'zoom' or 'sad'."),
      limit: z.number().int().optional().describe("Most items per category (default 150)."),
    },
    output: { style: z.string().optional(), categories: z.record(z.string(), z.any()).optional(), note: z.string().optional(), found: z.string().optional() },
    annotations: READ,
    run: (a) => page("library", a),
  },
  {
    name: "how_to",
    description:
      "Read-only reference text: the project format (Project > Scene > Shot fields), units (seconds vs percent), x/z ranges and keyframe tracks. Read it once before using edit_project. It doesn't need the app open. For the drawing format of draw, use draw with action describe.",
    schema: {},
    annotations: READ,
    run: () => HOW_TO,
  },
  {
    name: "directing_guide",
    description:
      "Read-only: how Dinoctor's own editor directs a video, her rules for framing, camera, timing to the script, backgrounds, light, worlds, effects, transitions and people. Read it BEFORE you make or change a video, every time someone asks for one, even with no details: follow it unless the person asks otherwise. It doesn't need the app open.",
    schema: {},
    annotations: READ,
    // In the Claude box the guide is already in the brief: a second copy is about 7,500 tokens read again on every step.
    run: () => (IN_BOX ? "The directing guide is already in your instructions, in full. There is nothing more to read here: go on with the work." : DIRECTING),
  },
  {
    name: "look_at_shot",
    description:
      `See a shot: returns a picture (about 960 px wide) of a shot at a moment, or of several moments in one call (moments: each comes back as its own full picture with its own info, the same as separate calls), plus its info (including light: brightness, darkest, brightest and colour of the frame, 0 to 255; and problems: mistakes found in the shot itself, like sample pictures left in a card or a cut-out used as the background, which must all be fixed), so you can check what you made and fix it. ${LOOK_RULE} Give a shot (shot_id, or scene and shot index; default the shot on screen) and seconds into it or moments, or film: true with seconds into the whole film. A moment past the shot's end shows its last frame, and the info says so. It shows that shot in the editor and pauses it; the project isn't changed. In Blank 3D it waits until the 3D space, its models and its videos have been read; the grey grid on the floor is only the editor's guide and is never in the exported video, so don't try to fix or remove it. Doesn't work while a render runs. For the shot's settings as data use get_shot; for a video file use render.`,
    schema: {
      ...SHOT_ARGS,
      seconds: z.number().optional().describe("One moment: seconds into the shot (or the film with film: true). Default 0."),
      moments: z
        .array(z.union([z.number().min(0), z.enum(["start", "middle", "end"])]))
        .min(1)
        .max(6)
        .optional()
        .describe('Several moments of the one shot in one call, 1 to 6: seconds into the shot, or "start", "middle", "end". The usual check is ["start", "middle", "end"]. A problem that shows at every moment is written once, at the first. Not with film.'),
      film: z.boolean().optional().describe("true: seconds counts from the start of the whole film."),
      width: z.number().int().optional().describe("Picture width in pixels, 240 to 1920. Default 960."),
      format: z.enum(["jpeg", "png"]).optional().describe("jpeg (default, smaller) or png."),
    },
    annotations: READ,
    run: async (a) => {
      const id = a.film ? undefined : await shotIdOf(a, ["id"]);
      const out = await page("look", { ...withoutShot(a, ["id"]), ...(id ? { id } : {}) });
      // One moment, or each moment's picture followed by its own info.
      return { content: (out.looks ?? [out]).flatMap((one) => [{ type: "image", data: one.image, mimeType: one.mimeType }, { type: "text", text: JSON.stringify(one.info) }]) };
    },
  },
  {
    name: "render",
    description:
      "Make a video file of the film, one scene or one shot, and follow or stop it. It is the same file the Export button makes: things hidden with the eye in the editor stay out, a file the video needs that is missing is named before it starts, the film's captions are in the picture (srt saves them as a file too), and one scene or one shot never uses the one free clean export of a Pro style. action start (default): starts the render and returns at once; it gives no file yet. action status (read-only): stage, progress (0 to 1), frames and seconds so far; when done, the file path; or the error. Call it every 10 to 30 seconds while running. action cancel: stops the running render (no file is made; safe when nothing runs). Only one render runs at a time, and look_at_shot doesn't work while it runs. The video is always the full one, at 1080p (size picks 2k or 4k), with no corner mark; it takes a while, so render one shot to check a change and the film when it is ready. make wav or mp3 exports only the sound. Without save_to it goes to Dinoctor's renders folder.",
    schema: {
      action: z.enum(["start", "status", "cancel"]).optional().describe("start (default) a render, status of the render, or cancel it."),
      what: z.enum(["film", "scene", "shot"]).optional().describe("start: what to render. Default film (shot when shot_id is given)."),
      shot_id: z.string().optional().describe("start: a shot id to render that shot."),
      id: z.string().optional().describe("start: a scene id (what: scene) or shot id (what: shot)."),
      scene: z.number().int().min(0).optional().describe("start: scene index from 0 (what: scene or shot)."),
      shot: z.union([z.number().int().min(0), z.string()]).optional().describe("start: shot index from 0 in that scene (what: shot)."),
      size: z.enum(["1080", "2k", "4k"]).optional().describe("start, video: picture size. Default 1080."),
      fps: z.number().int().optional().describe("start, video: 24, 30 or 60. Default 30."),
      blur: z.boolean().optional().describe("start, video: real motion blur (about 3 times slower; not at 4k or 60 fps). Default off."),
      make: z.enum(["video", "wav", "mp3"]).optional().describe("Default video."),
      save_to: z.string().optional().describe("Full path of the file to make, ending in .mp4 (or .wav/.mp3). Ask the person where if they care."),
      replace: z.boolean().optional().describe("Write over save_to if a file is already there. Dinoctor then asks the person to Allow it in its own window first; the old file goes to the Trash."),
      srt: z.boolean().optional().describe("start, video with auto captions: also save an .srt file of them next to the video. Left out: as the person set it in Captions."),
    },
    annotations: LOCAL,
    run: async (a) => {
      const { action = "start", shot_id, ...rest } = a;
      if (action === "status") return renderStatus();
      if (action === "cancel") return page("cancel_render");
      const shotId = shot_id ?? (typeof a.shot === "string" ? a.shot : undefined);
      const args = shotId ? { ...rest, shot: undefined, scene: undefined, what: a.what ?? "shot", id: shotId } : rest;
      return page("render", await allowedOver(args, "render", args.save_to, "a new export"));
    },
  },
  {
    name: "list_projects",
    description:
      "Read-only: the person's recent project files (path, name, style, when opened, whether the file still exists), and which file is open now and whether it has unsaved changes. Use a path with open_project.",
    schema: {},
    annotations: READ,
    run: async () => {
      const [{ recent }, open] = await Promise.all([api("GET", "/api/projects/recent"), page("project_file").catch(() => null)]);
      return { open, recent: (recent ?? []).map((r) => ({ path: r.path, name: r.name, style: r.style, opened: r.opened ? new Date(r.opened).toISOString() : undefined, exists: r.exists })) };
    },
  },
  {
    name: "open_project",
    description:
      "Open a project file (.dino) in Dinoctor, the same as File > Open, in place of the open project. Refuses if the open project has unsaved changes, unless discard: true (ask the person first, or save_project before). Also refused while the Claude box inside Dinoctor is working in the project: wait until it's done. Returns the opened project's summary. For a new empty project use new_project; for a template use templates.",
    schema: { path: z.string().describe("The project file's full path (see list_projects)."), discard: z.boolean().optional().describe("true: drop unsaved changes in the open project. Only after the person agreed.") },
    annotations: REPLACE,
    run: (a) => page("open_project", a),
  },
  {
    name: "save_project",
    description:
      "Save the open project to a .dino file, the same as File > Save. With path: Save As to that file. With name: a new file with that name in the person's projects folder. A project never saved before gets a file in the projects folder. Saving over ANOTHER project's file needs replace: true, and Dinoctor then asks the person to Allow it in its own window first (the old file is kept as a backup or goes to the Trash). Returns the file path. To save it as a reusable starting point, use templates with save.",
    schema: { path: z.string().optional().describe("Full path ending in .dino."), name: z.string().optional().describe("A name for a new file in the projects folder."), replace: z.boolean().optional().describe("With path: true only when the person said to write over the project already at that path.") },
    annotations: LOCAL,
    run: async (a) => {
      // The open project's own file is a plain Save: replace means nothing there, so it is left out and nobody is asked.
      const open = a.path && a.replace ? await page("project_file").catch(() => null) : null;
      const same = (x) => String(x ?? "").replace(/\\/g, "/").toLowerCase();
      if (open?.file && same(open.file) === same(a.path)) return page("save_project", { ...a, replace: undefined });
      return page("save_project", await allowedOver(a, "save_project", a.path, "this project"));
    },
  },
];
