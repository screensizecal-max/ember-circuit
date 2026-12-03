# Ember Circuit

A complete, original top-down racing game: race 3 laps of a winding
circuit against three AI rivals, brake early for the hairpin, ride the
cyan boost pads, spend nitro on the straights, and beat your best time.
Lap counter, live position, speed readout in km/h, lap times, a minimap
and a finish screen with your total time.

Entered in make.fun's **"Make the best racing game"** bounty ($100 in USDC).

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open <http://localhost:8080> in desktop Chrome and press Enter (or
click) to start.

> Opening `game/index.html` directly with `file://` does not work: the game
> uses ES modules, which browsers block over `file://` for security. Serve
> it over HTTP as above — no build step, no network requests, everything
> is a local file.

## How to play

- **Drive:** Arrow keys / WASD, or hold the pointer to steer and throttle.
- **Nitro boost:** Space or click — spends the nitro meter, refilled over
  time and at each checkpoint.
- **Boost pads:** the cyan strips across the track give a free speed boost.
- **Off the asphalt:** grass drags hard, so stay on the road — and watch
  the hairpin after the long straight.
- **Goal:** finish 3 laps ahead of Vex, Juno and Pip. Best total time is
  saved in your browser.
