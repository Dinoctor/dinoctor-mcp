# Dinoctor for Claude

Direct animated videos in [Dinoctor](https://dinoctor.com), a free video app for Mac, Windows and Linux. You say what you want in plain words, for example "make a 30 second documentary intro about ancient Rome", and Claude builds it in the open Dinoctor window while you watch: script, scenes, shots, places, characters, actions, camera moves, lighting, on-screen text, voice, music and the final MP4. You stay the director: every change is one undo step in Dinoctor.

![Dinoctor](./icon.png)

## What this plugin adds

- **The Dinoctor MCP server** (`dinoctor-mcp`, open source, MIT): 63 tools to read and change the open Dinoctor project, look at a shot as a picture, and render the video.
- **A directing skill** (`dinoctor-director`): how to plan a hook, pick a style, write the script, give every shot a place, cast, camera move and light, check each shot, and render.

## Install

In Claude Code 2.1.275 or newer:

```
/plugin install dinoctor --marketplace Dinoctor/dinoctor-mcp
```

## What you need

1. **Dinoctor**, free: download it from [dinoctor.com](https://dinoctor.com). Keep it open while you use the plugin.
2. **Node.js 18 or newer**. The plugin starts the server with `npx -y dinoctor-mcp@1.0.1` (a pinned version from npm).

This plugin runs on your own computer, so it works in Claude Code and in Cowork sessions on your computer.

## Try it

Big prompts work best. Dinoctor is built for directed films, so tell Claude the story, the format and the feel:

- **A documentary opening:** "Make a 60-second Documentary-style opening about how the Titanic sank, in 16:9. Start with a cold-open hook: one shocking number on a counter card ('1,517 people') before any title. Then 5 scenes: the departure on a map with the route drawing in, the ship's size against a city skyline, the iceberg warning ignored, the sinking hour by hour, and the final silence. Use the Dark room world, a different camera move in every shot, never two transitions the same in a row, and end on a slow push-in with one line of text. Add a calm, deep narrator voice."
- **A vertical hook reel:** "Make a 30-second vertical reel with the Documentary hook pieces: 'Casinos have no clocks and no windows, and it's not an accident.' The first 2 seconds must stop the scroll with a big bold question. Then 4 fast scenes, each with one fact and its own picture: the missing clocks, the maze-like carpet, the free drinks, the exit you can never find. Keep captions clear of the app buttons, punch in on each key word, and finish with a twist line instead of a summary."
- **A history explainer with your own photos:** "Make a 45-second explainer about the first Moon landing, in 16:9. I'll give you 4 photos: use each one full-frame with its own slow camera move (a gentle push-in or drift, never the same twice). Between the photos, add a map from Florida to the Moon with the path drawing in, and a counter card counting the 8 days of the mission. the Warm studio world, a gentle narrator, and a new layout in every scene."

Smaller asks work too: "Make shot 3 darker with a slow push-in, then show me the shot", "Turn this script into scenes, one shot per line", "Add a voiceover and render the video."

## Free and Pro styles

The plugin and the Dinoctor app are free, and so are many styles. Some styles are Pro: the first whole video in each Pro style is free on your computer, and after that the export asks for Dinoctor Pro (a one-time purchase at [dinoctor.com/pro](https://dinoctor.com/pro)). Exporting through Claude follows the same rules as exporting in the app.

## How it works

The server runs on your computer and talks only to the Dinoctor app on your computer, through a local connection (localhost). It does not call any Dinoctor server. It finds the app in its usual install place; set `DINOCTOR_APP` only if you installed it somewhere else.

Most tools change only your open project. A few do more, and each says so:

- **Paid tools** (`generate_picture`, `remove_background`, `relight`, `speak`) use **your own** Higgsfield or ElevenLabs account, connected inside Dinoctor. Dinoctor shows you the price and waits for your Allow before anything is spent.
- **Deleting for good** (`delete_style`, deleting a template) also waits for your Allow in Dinoctor.
- **Files**: `upload`, `own_voice`, `music` and `fill_spot` read a file you name on your computer; `save_project` and `render` write a file on your computer.
- **Your own styles** (`style_job`): builds or fixes an art style with Claude Code running inside Dinoctor on your computer, only when you ask.

## Privacy Policy

Full policy: [dinoctor.com/privacy](https://dinoctor.com/privacy) (section "Connecting an AI app").

- **What is collected:** nothing by this plugin. The server has no analytics and sends nothing to Dinoctor or FERILAB. The Dinoctor app itself counts, anonymously, when Claude is connected and whether an export was started by Claude; what you ask Claude and what Claude writes are never sent (see the policy).
- **How data is used and stored:** Claude reads your open project (script, shot settings, file names, pictures of your shots) through the tools so it can help you. Your projects stay on your computer.
- **Third parties:** what Claude reads is sent by Claude to Anthropic under Anthropic's privacy policy. Paid tools send the text or picture they need to Higgsfield or ElevenLabs with your own account, under their policies, only after your Allow. `npx` downloads the server from npm, so npm sees your internet address.
- **Retention:** the plugin keeps nothing. Your projects, pictures and videos stay in your files until you delete them.
- **Contact:** admin@dinoctor.com. Bugs: [GitHub issues](https://github.com/Dinoctor/dinoctor-mcp/issues).

## Support

Email admin@dinoctor.com or open an issue at [github.com/Dinoctor/dinoctor-mcp](https://github.com/Dinoctor/dinoctor-mcp/issues). Setup help: [dinoctor.com/claude](https://dinoctor.com/claude).

## License

MIT. Dinoctor is a product of FERILAB LLC. Dinoctor is independent and not affiliated with Anthropic.
