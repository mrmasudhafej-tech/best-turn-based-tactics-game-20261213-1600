# best-turn-based-tactics-game-20261213-1600

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/mrmasudhafej-tech/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/mrmasudhafej-tech/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Cinderline Tactics** — an original turn-based tactics game in static browser files.
Five wardens (Lancer, Archer, Embermage, Dawn Cleric, Scout) fight an ash-bank
force across three maps: a river ford crossed only by bridge, a pine ambush, and
the Cinder Gate. Units act in speed order on a visible turn bar; blue tiles show
movement, red tiles weapon range, and a forecast panel names exact damage, hit
chance, cover and counterattack risk before you commit. Terrain matters — pines
and forts give cover, hills stretch ranged weapons, crags block sight. Every
class has a signature ability (Cinder Charge, Piercing Shot, Emberburst, Mend,
Ash Veil) and the enemy AI seeks cover, focus-fires and uses its own abilities.
Keyboard and mouse, synthesized sound, no network, no build step.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Hand in / rebuild the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=7ngxsk91&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
