# Chameleon Planisphere (G1571)

A colour-matching resource puzzle in HTML5 Canvas, CSS and vanilla JavaScript. Open `index.html` in a browser.

## Controls
| Input | Action |
|---|---|
| A / D or ← / → | Rotate the planisphere |
| W / S or ↑ / ↓ | Shift the selected node’s pigment |
| Click | Select a node; click again to shift forward |
| Right-click | Shift back |
| Drag node onto node | Swap their pigments |
| Space | Confirm a constellation or enter the portal |
| R / Esc | Restart level / pause |

Each rotation, shift or swap costs 1 energy.

## Levels
1. **The Hidden Constellation:** 4 nodes, 60 energy, 120 s.
2. **The Chromatic Tide:** 7 nodes, 3 constellations, 60 energy, 150 s. The tide flips every 12 s and reverses rotation and pigment direction. Predator eyes give you 6 s to match the watched node; 4 strikes lose.

## Scoring
300 per constellation, 50 per repelled predator, plus 5 per second and 10 per energy left at level end. A wrong confirmation costs 10.