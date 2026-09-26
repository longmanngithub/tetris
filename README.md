# Tetris

A clean, sleek, and animated **Tetris** web game built with vanilla HTML5, CSS3, and JavaScript. Zero dependencies, zero build steps, and fully optimized for desktop, tablets, and mobile browsers.

---

## Highlights

- **Brilliant Component Highlights**: Vivid, high-luminance glass bevels, pure white corner sparkle glints, and electric neon outlines on active and ghost pieces for crystal-clear piece tracking.
- **Modern Addicting Mechanics**:
  - **Combo Chains**: Consecutive line clears stack up combo multipliers (`2x COMBO` through `MEGA COMBO! 🔥` and `UNSTOPPABLE! 💥`) with rising pentatonic chime audio.
  - **Back-to-Back (B2B)**: Stacking difficult clears (Tetris 4-lines or T-Spins) activates a 1.5x score bonus with dedicated gold badges and resonant power sound.
  - **3-Corner T-Spins**: Official Guideline 3-corner detection awarding huge points and cyber-warp audio for T-Spin Mini, Single, Double, and Triple!
  - **Perfect Clear (All Clear)**: Emptying the entire visible board triggers a massive 3,500x level bonus, glorious arpeggios, and golden confetti explosions.
- **Clean & Animated UI**: Smooth `ease-in-out` transitions on buttons, modals, toasts, and score counters with refined, subtle visual accents.
- **Enlarged Canvas**: Generous board display that expands to fit your viewport for clear, comfortable gameplay.
- **Dynamic Touch Controller**: Nintendo-inspired handheld controller enabled on all mobile and touch devices with no physical keyboard.
- **Ergonomic Clearance**: Action buttons arranged with generous spacing so the DROP button never overlaps with the A button.
- **SRS Wall Kicks**: Official Super Rotation System with full wall kick support for all pieces.
- **7-Bag Randomizer**: Fair tetromino distribution adhering to standard Tetris guidelines.
- **Synthesized Audio**: Low-latency, punchy procedural sound effects and Korobeiniki BGM via Web Audio API with dynamics compressor.

---

## Controls

### Keyboard

| Action | Keys |
|---|---|
| Move Left / Right | `Arrow Left` / `Arrow Right` or `A` / `D` |
| Rotate Clockwise | `Arrow Up` or `W` or `X` |
| Rotate Counter-Clockwise | `Z` or `Ctrl` |
| Soft Drop | `Arrow Down` or `S` |
| Hard Drop | `Space` |
| Hold Piece | `C` or `Shift` |
| Pause / Resume | `P` or `Escape` |
| Restart | `R` |

### Touch / Mobile (Nintendo Handheld Controller)
- **Left D-Pad**:
  - `◄` / `►`: Move Left / Right (tap or hold for fast repeat)
  - `▼`: Soft Drop (tap or hold for smooth descent)
  - `▲`: Inactive (does nothing, preventing accidental drops)
  - Seamless thumb sliding supported across the D-Pad cross!
- **Right Action Buttons (Generously spaced)**:
  - `DROP` (Cyan, top-left): Instant Hard Drop
  - `B` (Blue, bottom-left): Rotate Counter-Clockwise (CCW)
  - `A` (Crimson, bottom-right): Rotate Clockwise (CW)
- **Center Console Buttons**:
  - `HOLD` (Select pill): Swap current piece into hold slot
  - `PAUSE` (Start pill): Pause / Resume game
- **Board Touch Gestures**:
  - Tap board: Rotate Clockwise
  - Swipe Left / Right: Move horizontally
  - Drag Down: Soft drop
  - Quick Swipe Down: Hard drop

---

## Running Locally

Open `index.html` directly in any web browser, or run a local HTTP server:

```bash
python3 -m http.server 8765
# Open http://localhost:8765 in your browser
```