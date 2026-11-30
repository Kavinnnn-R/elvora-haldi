# ELVORA – Haldi & Ethnic Day  (v03)

## Run in VS Code
1. Unzip, open the `ELVORA_Haldi` folder in VS Code.
2. Terminal (`Ctrl + ~`):  `npm install`  then  `npm run dev`  (open the URL it prints).
3. Production check: `npm run build`.

## What changed in v03
- Speech bubble, chips and every text-chat element removed. The character is the only guide.
- 7 phases with a spoken line each: Story, Resort (new), Activities, Registration, Location, Dress Code, Event Info.
- Voice: tries `public/audio/<phase>.mp3`; if missing, uses the browser's speech voice (prefers en-IN). See `public/audio/README.txt`.
  One narration at a time; the previous one is always stopped. Voice starts after the visitor's first interaction.
- Character is rigged in layers (body + two arms) so each phase has its own gesture, plus a talking mouth while the voice plays, and idle breathing/arm sway otherwise.
- Controls: mute and replay buttons only.
- New Resort section (Wild Woods Resort, Anaikatti) + real Google Maps link/embed in the Venue section.

## Files modified
`src/App.tsx`, `src/index.css`
## New files
`src/hostRig.ts` (character artwork embedded in the code), `public/assets/host-*.png` (same art as files), `public/audio/README.txt`, `public/assets/resort/README.txt`

## Images you still need to add (placeholders show until then)
public/assets/resort/resort-1.jpg … resort-4.jpg · public/assets/activities/photobooth.jpg · public/assets/dress/men-dress-code.jpg, women-dress-code.jpg · public/assets/gallery/{water-gun-games,resort-party,group-dancing,dj-music,pool-fun,friends-activities,decor-petals}.jpg · public/assets/sangeeth-night.jpg · public/video/elvora-intro.mp4 (replace with your resort film)
