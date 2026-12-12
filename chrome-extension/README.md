# TAGP Avatar Runtime — P0
Chrome Manifest V3 / desktop ChatGPT / local Canvas 2D renderer.

## Install (developer mode)
1. Clone/check out `feat/tagp-avatar-p0`.
2. Open `chrome://extensions` and turn on Developer mode.
3. Load unpacked and choose the **repository root** (the directory containing manifest.json and stickers/).
4. Reload a desktop ChatGPT tab. The avatar is shown only when the last rendered assistant message leaves enough right-side space. Resize the window if necessary.

No background server, remote code, access token, or third-party dependency. Only the extension's packaged image files are loaded. Custom renderer definitions are stored in chrome.storage.local, not conversation text. Disable the extension to remove the viewport.

## TAGP/1 wire format
A response may end with exactly one standalone plain-text line:

`TAGP/1 {"show":{"renderer":"crt","symbol":"!","spin":false,"floatSpeed":0.25}}`

The payload is JSON (one line; no surrounding code fence); the prefix is literally TAGP/1 followed by one space. A complete, valid footer changes the state. Partial/invalid JSON is ignored, as are unsupported fields, IDs and out-of-range values. Earlier text is not a command. A reply without a footer leaves the last accepted state unchanged within that conversation. Switching conversation paths resets the displayed state; definitions remain in local storage. The footer is visually collapsed by default in v0.1.3+ when it is a validated standalone final paragraph.

### show
All fields except the direct renderer's required asset have defaults. Each show replaces the previous state; unspecified fields use these defaults.

| Field | Type / range | Default | Meaning |
|---|---|---|---|
| renderer | crt, emoji, sticker, or registered ID | crt | Renderer profile |
| emoji | string, <=12 Unicode code points | empty | Direct emoji or screen glyph |
| sticker | asset ID or empty | empty | Direct sticker or CRT screen texture |
| symbol | string, <=12 Unicode code points | empty | Floating symbol above model |
| symbolLoop | boolean | false | Repeat the pop effect every 4.8s |
| spin | boolean | false | Enable rotation |
| rotationSpeed | -180..180 | 45 | Degrees per second; yaw for voxels, planar angle for flat assets |
| floatSpeed | 0..2 | 0.25 | Floating cycles per second; 0 disables |
| floatAmplitude | 0..18 | 5 | Vertical amplitude in CSS pixels |
| yaw | -360..360 | 30 | Initial voxel yaw |
| pitch | 5..85 | 30 | Voxel camera elevation |
| emotion | neutral, angry | neutral | CRT screen and tint |

emoji and sticker are mutually exclusive. Direct emoji/sticker renderers require their matching nonempty field. Stickers: anon, anon2 (42x44 reaction quality), anon2-inline (24x25), tinyengi, jensenwtf. Animated WebPs are direct stickers only in P0; static textures can be projected onto a voxel screen.

Examples (copy the line inside each example as a plain final response line):
```text
TAGP/1 {"show":{"renderer":"crt","sticker":"anon2","symbol":"?","spin":false,"floatSpeed":0.25}}
TAGP/1 {"show":{"renderer":"crt","emotion":"angry","symbol":"!","symbolLoop":true}}
TAGP/1 {"show":{"renderer":"emoji","emoji":"👽","symbol":"？！","spin":true,"rotationSpeed":30,"floatSpeed":0.4}}
TAGP/1 {"show":{"renderer":"sticker","sticker":"tinyengi","spin":false}}
TAGP/1 {"show":{"renderer":"crt"}}
```

### register
P0 registers bounded declarative renderer profiles, **not executable JavaScript**. The built-in voxel engine turns cuboid data into exposed faces, applies camera projection and lighting, and optionally maps a texture to an exposed +Y screen plane. Profiles have immutable versioned IDs and may be referenced by later show commands in other conversations on the same browser profile. Register and show may be sent together; both are validated before mutation.

```text
TAGP/1 {"register":{"id":"cube@1","kind":"voxel","boxes":[[0,0,0,4,4,4,"#b8b19e"]],"screen":[0,4,0,4,4]},"show":{"renderer":"cube@1","emoji":"👽","spin":true,"rotationSpeed":25}}
TAGP/1 {"show":{"renderer":"cube@1","emoji":"💀","symbol":"!","spin":false}}
```

A box is [x,y,z,width,depth,height,"#rrggbb"]. Coordinates are integers -16..16, dimensions 1..16, exclusive upper endpoints <=17. Later boxes overwrite previous voxel colors. Screen [x,y,z,width,height] is an exposed rectangle in the +Y plane with its lower-left at x,y,z; all cells must be backed by exposed voxels. At most 24 boxes and 2048 generated voxels per profile, 32 custom profiles, 16 KiB command length. Only ASCII lowercase versioned IDs (e.g. cube@1). Use a new version to revise a renderer. Clear extension storage or remove/reinstall the extension to reset definitions. No eval, arbitrary URLs, HTML injection, page network interception, or page-world execution.

## Suggested custom instruction
When the TAGP Avatar Runtime is installed, end each assistant reply with exactly one plain-text TAGP/1 JSON footer selecting the appropriate avatar state. Prefer renderer crt with neutral emotion, sticker anon2 for confusion, angry and symbol ! for irritation; direct emoji or other indexed stickers may be selected when appropriate. Choose motion speed deliberately. Use a complete show state with omitted fields taking defaults. Never claim a renderer is registered unless its definition was actually sent and accepted; use register for a new bounded voxel profile when requested. Do not output commands in ordinary replies if the user has not enabled TAGP.

The extension cannot force GPT to emit a footer. The user must opt in through custom instructions or per-chat prompts.

## Validation
`node chrome-extension/test.cjs` runs pure protocol/mesh tests without dependencies.
Manual smoke test: load extension; send a prompt requesting the exact example footer; verify right gutter, neutral/angry, sticker/emoji, rotation, float, popup, registration, page reload, another conversation, and a narrow window. Invalid JSON, unknown renderer, invalid bounds, and oversized registrations must leave the previous state unchanged.

ChatGPT's rendered message markup is not a stable public API. The P0 DOM adapter uses the last rendered assistant message and an optional markdown child for layout, so client changes, history virtualization, streaming markup, narrow windows, or external CSP restrictions may require fixes. The browser integration is not yet end-to-end verified. Animated sticker decoding relies on the browser's native img element. No mobile support or arbitrary new shader/JS engine registration in P0. Cross-tab registry conflicts and robust completed-message detection are follow-up work.

### P0.1 debug
Press Alt+Shift+T in the ChatGPT page to toggle the diagnostic HUD. It reports layout anchor, available/required gutter, assistant selector/count, parser result, active renderer, asset load status, and frame count. You can read the same metadata in the normal page console:

```js
JSON.parse(document.querySelector('[data-tagp-avatar="p0"]').dataset.tagpStatus)
```

To isolate the renderer from layout detection, temporarily force display using:

```js
 document.querySelector('[data-tagp-avatar="p0"]').dataset.tagpForce = "1"
```

Reset with the same property set to "0" (or refresh). Force mode may overlap conversation content; it is for debugging only. The layout adapter now ignores full-width wrappers and also considers bounded composer ancestors. Actual Chrome DOM integration is still pending manual smoke testing.

### P0.2 response discovery
Version 0.1.2 prioritizes the response container observed in the desktop client and reads only its rendered response body. Legacy selectors and markdown-body fallback remain supported. No changes to the gutter layout or renderer. The HUD includes the installed runtime version; after pulling, reload the extension and refresh the tab. DOM compatibility is still experimental; the latest mounted response may not be the latest historical turn when the page virtualizes older content. Do not disable CSP or other browser security controls to troubleshoot. To copy diagnostics without unrelated console logs, use `copy(document.querySelector('[data-tagp-avatar="p0"]')?.dataset.tagpStatus ?? 'TAGP not loaded')` in DevTools.

### P0.3 visual footer collapse
Version 0.1.3 hides only validated standalone trailing command paragraphs, using packaged CSS to collapse their height and opacity while preserving the underlying text. No chat history is edited. Alt+Shift+Y toggles footer visibility for the current page; Alt+Shift+T opens the HUD. Invalid commands, quoted/code examples, or commands sharing a paragraph with prose remain visible. Mounted historical footers are validated for display only, never replayed. If the current paragraph changes or later prose is appended, the collapse marker is removed. Normal text selection may omit the collapsed command; the host's copy behavior may vary. Actual page integration needs a smoke test.

### P1 / 0.2.0 — VXL avatars
The new built-in renderer is `vxl`. It uses a packaged VXL decoder and a separate WebGL2 canvas; CRT/emoji/sticker rendering remains unchanged. The first allowlisted asset is `zep`, at repository path `vxl/zep.vxl`.

```text
TAGP/1 {"show":{"renderer":"vxl","asset":"zep","symbol":"!","symbolLoop":true,"spin":true,"rotationSpeed":30,"floatSpeed":0.25}}
```

The `asset` field is an asset ID, never an arbitrary URL. For P1, `zep` is the only supported VXL ID. Screen texture, emoji and nonneutral CRT emotion options do not apply to VXL. Existing motion/camera fields work unchanged. A show command for any non-VXL renderer returns to the old backend.

The service worker first tries the packaged local file, then the same path on the GitHub feature branch, then main. It checks the exact length (177637 bytes) and SHA-256 (29d1b0812553fb09889f41481b8315c65740b09b11d6c799e03562f6a91de1ba), rejects redirects, caps download time and size, and caches successfully loaded data in memory. The page caches the decoded mesh and GPU buffers; switching between states does not require retransmitting the VXL in chat. The worker needs permission for raw.githubusercontent.com; the implementation only fetches the fixed catalog entries, no arbitrary network URLs or remote JavaScript. The code itself ships with the extension.

If you have rights to distribute the original asset, commit it under `vxl/zep.vxl` and push to the feature branch (or main). If you prefer private use, leave the matching file in the local extension directory and do not publish the asset. The extension does not bundle a copy in this commit.

HUD: version 0.2.0; renderer=vxl; asset=zep; vxl=loading/ready/error/context lost; vxlSource=local/github; vxlVoxels and vxlFaces report geometry counts; vxlError reports failures. Expected geometry for this file: 35841 voxels, 53152 exposed quads. The viewer uses embedded palette, section transforms, and approximate geometry-normal lighting; HVA/VPL/RA2 normal lookup are not implemented. 30 FPS update limit, GPU depth buffer. Real browser integration still requires smoke testing.
The footer parser also supports complete JSON split across lines, and prioritizes logical text from standalone final paragraphs so visually wrapped commands can be collapsed.

### P1.1 / 0.2.1 — Hybrid CRT + VXL attachment

```text
TAGP/1 {"show":{"renderer":"hybrid","asset":"zep","sticker":"anon2","spin":false,"attachment":{"spin":true,"rotationSpeed":35,"scale":1},"symbol":"!"}}
```

Hybrid mode renders the usual CRT (Canvas 2D, including static sticker or emoji screen texture) below an independent VXL WebGL2 canvas. The existing CRT motion, pose and emotion fields control the base. `asset` selects the allowlisted overhead VXL model. The optional `attachment` object is only valid in hybrid mode; fields and defaults:

| Field | Default | Range |
|---|---:|---|
| spin | true | boolean |
| rotationSpeed | 35 | -180..180 degrees/s |
| yaw | 30 | -360..360 degrees |
| pitch | 30 | 5..85 degrees |
| floatSpeed | 0.35 | 0..2 Hz |
| floatAmplitude | 3 | 0..8 CSS px |
| scale | 1 | 0.55..1.1 (150px reference canvas) |

The attachment inherits the CRT's vertical bob plus its own offset, with independent yaw and pitch. The transparent viewport grows from 184x184 to 184x300 CSS px, with the attachment above the CRT and symbol above both. This is a layered composition, not a shared 3D depth buffer or physically connected mesh. Existing asset verification, mesh/GPU caches and footer hiding remain unchanged. No new permission or remote executable code. A failed attachment load leaves the CRT visible, with a diagnostic message and HUD error. Switch back to any existing renderer to restore the single-model viewport. Browser visual smoke testing pending.

### P1.2 / 0.2.2 — Absolute stage layout and independent component motion

All existing TAGP/1 commands retain their default layout. Optionally specify `layout` for exact component anchors within the transparent avatar stage. Coordinates are CSS pixels measured from the top-left of the stage, not the browser viewport. Positive x points right; positive y points down. Each component uses a center anchor, and coordinates are fixed between state changes; bobbing/rotation are separate animation transforms.

| Field | Type/range | Meaning |
|---|---|---|
| layout.width | 80–420 px | Stage width; default 184 |
| layout.height | 80–480 px | Stage height; default 184, hybrid 300 |
| layout.body.x / y | 0..width / 0..height | Center of main render box |
| layout.body.size | 24–320 px | Square CRT/VXL render box, or flat sticker/emoji box |
| layout.attachment.x / y | 0..width / 0..height | Center of overhead VXL box; hybrid only |
| layout.attachment.size | 24–260 px | Square VXL render box; overrides old attachment.scale |
| layout.symbol.x / y | 0..width / 0..height | Center anchor for floating symbol |
| layout.symbol.size | 8–96 px | Symbol font size |

All properties are optional. Default centers scale with the chosen stage dimensions; omitted component sizes retain legacy defaults. Render-box size is not the exact visible silhouette width. The projected model occupies part of its box. Overlap is allowed; content outside the transparent stage is clipped. Automatic gutter placement uses the requested stage width and height. The face sticker remains a texture of the CRT screen, not a separate scene object.

Top-level spin, rotationSpeed, floatSpeed, floatAmplitude, yaw and pitch control the main component as before. Attachment motion uses its own `attachment` object, including new boolean `inheritBob` (default true). Set false for independent vertical movement. `symbolMotion` independently accepts spin (default false), rotationSpeed (45 deg/s; -180..180), floatSpeed (0 Hz; 0..2), floatAmplitude (0 px; 0..18), inheritBob (true). Symbol rise/fade is still driven by symbolLoop and the existing popup animation. For stationary layers, use spin:false and floatSpeed:0 (and inheritBob:false for independent child layers).

Compact Kirov ornament example:

```text
TAGP/1 {"show":{"renderer":"hybrid","asset":"zep","sticker":"anon2","spin":false,"yaw":30,"floatSpeed":0.25,"floatAmplitude":3,"layout":{"width":184,"height":250,"body":{"x":92,"y":170,"size":168},"attachment":{"x":92,"y":91,"size":82},"symbol":{"x":92,"y":30,"size":22}},"attachment":{"spin":true,"rotationSpeed":45,"floatSpeed":0.4,"floatAmplitude":2,"inheritBob":false},"symbol":"!","symbolLoop":true,"symbolMotion":{"spin":false,"floatSpeed":0.5,"floatAmplitude":2,"inheritBob":false}}}
```

Legacy example with no layout still works:
```text
TAGP/1 {"show":{"renderer":"hybrid","asset":"zep","sticker":"anon2"}}
```

The GPU and CPU caches, local/remote VXL validation and hidden-footer mechanism are unchanged. Motion runs locally with no extra inference. No additional permissions. P1.1 browser rendering was manually demonstrated; P1.2 exact positions, stage sizing, state transitions and invalid input are covered by simulated tests, with new browser visual acceptance pending.
