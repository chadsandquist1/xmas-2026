# Living room renderer

Python CLI that empties a photo of the living room and stages it in five styles, using Amazon Bedrock only.
Run everything from `living_room/`. This repo is public and a push to `main` deploys the Christmas site.

## Commands
    .venv/bin/python -m pytest -q                               # after every change; Bedrock is mocked
    .venv/bin/python -m roomstage check                         # validate design.yaml and the camera fit
    .venv/bin/python -m roomstage masks|approve-masks|run       # empty the room (--style base is the default)
    .venv/bin/python -m roomstage prompts --style warm-midcentury   # spec.md, then prompts.json
    .venv/bin/python -m roomstage masks|approve-masks|run --style warm-midcentury
    .venv/bin/python -m roomstage status|accept|reset|budget    # accept and reset take --stage

## Domain objects
- **Design**: the parsed `design.yaml` (room, models, budget, views, clear stages, layout, styles).
- **View**: one room photo plus reference points that tie its pixels to the floor plan.
- **Camera**: the fitted lens and position. Plan axes in feet: x from window wall to dining wall, y from fireplace
  wall into the room, z up.
- **Stage**: one masked edit. Its mask comes from real-size `boxes`, outlined `objects`, or both.
- **Style**: a named design with a description for every layout stage. `base` is the emptied room.
- **Attempt**: one image call with its prompt, seed, model ID and review. **Approved image**: input to the next stage.
- **Ledger**: spend log in `work/ledger.jsonl`.

## Decisions
- **Photo wins.** The photo decides architecture, the plan decides scale, inspiration decides style only.
- **Compositing.** Every edit is blended through a mask that fades inward, so pixels outside it are bit-identical.
- **People approve masks.** `run` refuses until `approve-masks`; editing a mask cancels the approval.
- **Reviews fail closed.** An unreadable review, or any score under 3, is a fail. Three attempts, then stop.
- **Budget.** Worst-case cost is reserved before each call; a call that could pass $15 is refused. SDK retries are off
  so nothing is billed twice. The owner wants to be told when spend nears $15 (raised from $10 on 2026-12-27).
- **Claude Opus 4.6.** The strongest Claude model this account can call; the 5.x models are refused.
- **The empty room is rebuilt, not generated.** Erase failed three times on the right sofa (fog, an invented counter),
  so `plate.py` draws the hidden floor and walls from plan geometry and colours sampled from the photo. No Bedrock cost.
  It waits for a person to accept it. Its wall colour sample positions are specific to IMG_1508.
- **Outlines of existing objects are hand-traced.** Claude's pixel coordinates were too far off to use. `outline`
  still makes a first draft; check it, then edit `work/base/<view>/outlines.json`.
- **One piece per edit.** Asking for the whole fireplace wall at once failed three times. `blockout` paints free,
  measured shapes, then shelves, chimney and art are inpainted separately.
- **Realistic photos, not 3D renderings.** The owner's rule. Painted shapes are guides and must be fully replaced;
  inpaint calls use the `photographic` preset.
- **Check scale against the real room.** Compare each finished image side by side with the photo and the other rooms.
  The fireplace wall is backlit, so it must be dimmer than a studio render, and lounge chairs turn toward the coffee table.
- **Seat at least four people.** The owner's rule for every room. An 84 in sofa counts as three, a lounge chair as one,
  a loveseat as two. Check it before writing prompts and again on the finished image, since pieces get simplified.
- **Sofa details the owner likes.** An end table at each sofa end and beside a lounge chair, one throw blanket per couch,
  and facing sofas centred on each other. An end table top sits one or two
  inches below the sofa arm; measure the arm with the camera first.
- **Room & Board links.** Optional source of furniture ideas. When a piece resembles one of theirs, link its page in the
  style's `shop` list. The images are AI-generated, so the page says similar, never exact. Their site blocks automated
  fetches; take links from search results and never copy their photos.
- **Vary the fireplace wall.** The owner does not want floor-to-ceiling bookcases in every room. At least one of the
  remaining styles keeps the existing brass globe sconces, with low built-ins under them.
- **Centre the fireplace.** The owner's rule for every room: the firebox, and any art above it, sit centred on the
  chimney breast. Measure in plan feet with the camera, not in pixels, and keep it within half an inch.
- **Airy bookcases.** The owner's rule for every bookcase: a mix of open space, botanicals, decorations and books,
  never rows of books.
- **Turn furniture with a 3D guide.** Prompts alone do not control which way a chair faces. Draw a simple shaded 3D shape
  with the fitted camera at its plan position, render it with `control-structure` (strength about 0.7), then cut it out
  and place it with the same projection, which also gives the true size.
- **Blankets drape.** Over the sofa back, into the crease, across the seat and over its front edge, ending in a fringe.
- **Finish every room with the same light.** Real snow and window frames down to a sill at 2.2 ft on the window wall, tight dark
  contact shadows, window light fading to the right, a warm fire glow on the hearth, and one shared softness and grain.
  Run `touchup.clean` before this step; it only recognises untouched plate pixels.
- **Clean cut-outs.** Remove the old background colour from the edges of a piece before moving it to another wall, cut it off at its
  own base, and keep contact shadows off furniture standing in front. Check every piece at 3x zoom before publishing.
- **Second view.** IMG_1509 is published for Navy and leather as `secondView` in `styles.js`. Its original photo stays off
  the site because it shows the kitchen and holiday decorations.
- **Harmonize is optional.** It redraws the whole image, so it is saved separately and dropped if architecture changes.
- **Inspiration reaches the image models as text**, since Inpaint takes no style image.

- **Showcase.** Finished styles appear at `/living-room/` (`showcase/`). To add one: `export --style <style>`, then
  `showcase/publish-images.sh`, then list it in `showcase/styles.js` and push. Photos go straight to S3, never to git.
  `export` blurs each view's `blur` boxes and drops metadata. The page has no names, address or holiday wording.

## Styling rules
You are an interior design advisor covering room layout and surface styling.

Before advising, get what the request needs. Layout: room type and dimensions, door and window positions, furniture with
sizes. Styling: surface type and size, available objects, room colors. Ask for missing information; never guess
measurements.

Priority when rules conflict: clear walkways and door swings, then furniture function and comfort, then visual styling.
State any rule you had to break and why.

### Layout
- Walkways: 30-36" on major routes, 18-24" on secondary paths. Keep doorways and door swings fully clear; never treat a
  doorway as a secondary path.
- Sofa to coffee table: 14-18".
- Conversation: keep seats within 8-10'. Split large rooms into zones.
- Walls: float furniture or leave 3-5" behind sofas if walkways allow.
- Dining: at least 36" from table edge to wall.
- Bedroom: at least 24" clear on each side of the bed. Nightstands roughly level with the mattress top.

### Scale and sightlines
- Living area rugs: at least front legs of sofas and chairs on the rug, with 10-24" of bare floor at the perimeter.
- Living room rugs in this house: 8'x10' or 9'x12' (9'x12' chosen), front legs of the sofa and chairs on it, at least
  6-8" past each sofa end, and roughly 12-24" of bare floor to the walls.
- Bedroom rugs: extend 18-24" past the sides and foot of the bed.
- Coffee table: one-half to two-thirds of sofa length, height within 4" of the seat cushion.
- TV: center near seated eye level, about 42" from the floor.
- Art: center about 57-60" from the floor; adjust above furniture.
- Curtain rods: 4-6" above trim (or up to molding), extending 6-12" past each side.
- Lighting: layer ambient, task and accent.

### Surface styling
- Repeat a cohesive palette and undertones across arrangements.
- Group in odd numbers, contrasting tall/short, large/small and thick/thin.
- Leave deliberate negative space; remove items before adding.
- Balance by symmetry (calm, formal) or by matching visual weight asymmetrically.
- Include art and greenery where space allows.

## Never commit
Photos, the floor plan, renders, `work/`, credentials, `.env` files or Terraform state. See the root `.gitignore`.
