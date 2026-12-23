# Monster Match

A match-3 puzzle game set in Frankenstein's lab. Swap monsters, break the glass, and take on a boss every five levels.

### [▶ Play Monster Match in your browser](https://jctennis.github.io/monster-match/)

Works on phones, tablets, computers and TVs: swipe or tap to swap, or use the arrow keys and Enter. Your progress is saved in your browser.

<p align="center">
  <img src="screenshots/2-gameplay.jpg" width="24%" alt="A Bomb going off on a glass level">
  <img src="screenshots/3-boss-card.jpg" width="24%" alt="The Spider Queen boss introduction">
  <img src="screenshots/4-boss-fight.jpg" width="24%" alt="The Spider Queen webbing monsters">
  <img src="screenshots/5-slime.jpg" width="24%" alt="A slime level">
</p>
<p align="center">
  <img src="screenshots/1-start.jpg" width="24%" alt="Start screen">
  <img src="screenshots/6-how-to-play.jpg" width="24%" alt="How to play guide">
  <img src="screenshots/7-level-cleared.jpg" width="24%" alt="Level cleared with three stars">
</p>
<p align="center">
  <img src="screenshots/8-tv.jpg" width="98%" alt="The Grand Phantom fight on a TV">
</p>

It's a plain web page with no build step and no outside services: open `index.html` in a browser to play.

## Features

- Zappers, Bombs and combos, plus a chain reaction for big moves
- Boosters (hammer, shuffle, +5 moves) bought with stars
- Goals beyond glass: monster hunts, keys to drop and spreading slime
- Shaped boards, chained and webbed monsters, double glass
- Eight bosses, each with its own attack
- Saved progress, 1–3 stars per level, and a How to play guide
- Touch, mouse, keyboard and TV remote controls
- Holiday looks, with a hat for the zombie: New Year's, Valentine's Day, St. Patrick's Day, Cinco de Mayo, Independence Day, Halloween, Thanksgiving and Christmas (add `?season=valentine` and so on to the address to preview one)
- Four music tracks that rotate between levels, with its own boss-fight theme. Three of them are made with the small synthesizer in `tools/music` (run `python3 songs.py`; needs numpy, scipy and ffmpeg)
- Its own sound effects for Bombs, keys, slime, boosters, stars and every boss attack, also made in `tools/music` (run `python3 sfx.py`)

## Play it

- **In a browser:** [play it here](https://jctennis.github.io/monster-match/), or open `index.html` from a copy of this folder.
- **On Android:** [download MonsterMatch.apk](https://github.com/jctennis/monster-match/releases/latest/download/MonsterMatch.apk) (the latest version; see [all releases](https://github.com/jctennis/monster-match/releases)) and open it to install. Your phone may first ask you to allow installs from your browser or Files app. It runs offline and works on Android TV too.

## Building the Android app

The `android` folder wraps the game in a small WebView app. It needs JDK 17 or later, plus Android build-tools 35 and platform 35.

```bash
SDK=/path/to/android-sdk WWW=/path/to/this/repo KEY=/path/to/your.jks PASS=yourpassword android/build.sh
```

Updates must be signed with the same key as the version people already have, or Android won't install them over it. Keep your key out of this repository.
