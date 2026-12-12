# Thozha hero - production ledger (resume here after context loss)
Target: single 1920x1080 hero, reviewer-verified, then present to user. No website work until user approves.
Loop: research -> build (concepts/hero.py, Blender 5.3 Cycles OptiX) -> render concepts/out/HERO.png -> visual-reviewer -> fix -> repeat.
Assets (CC0, concepts/assets, LICENSES.md): Poly Haven microscope/circuit_board/HDRI; ambientCG Metal009/Metal038/MetalPlates017A.

## Iteration log
- v1 (hero.py first version): reviewer 2/10 REJECT. Flat leaves, dead core, blotchy metal, flat light, bad text, sparks.
  Fix list: thick bevelled pivoted leaf; bright coiled filament + glow; brushed metal + edge bluing; key+rim light; text layout; remove sparks.
  Earlier concept sets A/B/C (concepts/out/*): A best (iris), B env depth, C rejected.
- v2 (hero2.py, abandoned flat-leaf layout): new macro optical assembly: octagonal drum w/ engraved scale+bolts, thick bevelled pivoted leaves, 3-element lens stack, coil+filaments, halo crown, wall transcript, bokeh hall, fog glow compositor (Blender5: compositing_node_group + Glare inputs Type/Threshold). Fast preview reads cinematic; known: muddy contrast, small core, practical bars look sharp. Full render -> out/HERO2.png, awaiting reviewer.
- v2 reviewed: 3/10 ABANDON riveted vault (reads as hostile bank vault; flat plates; sparkler core; clutter bars; tiny text). Reviewer suggested a jewel/glass instrument + voice as light, BUT user bans glass sculptures/floating beads -> adapt: suspended ceramic+titanium instrument (single vertical slit of warm light), voice ribbons in, response lines out, wet obsidian floor, bokeh hall, big readable text w/o slab.
- v3 (hero3.py): building.
- v3 fast preview reads: dark glossy instrument + slit, voice ribbons in, reply out, transcript. Full render out/HERO3.png -> reviewer.
- v3 reviewed: 3/10. Capsule reads as pendant lamp; chrome-like; no floor; tube-light bokeh generic; strands not connected; transcript clipped. Keep story (voice in L, answer out R, transcript).
- v4 plan (hero4.py): tall rounded-slab monolith hovering over wet obsidian floor; colonnade hall w/ vertical light slits; ribbons converge into slit; no particles/bokeh cards; transcript + answer line.
- v4 fast: colonnade+wet floor works; tuned calmer; full render -> HERO4.png + review.
