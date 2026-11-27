# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/jvvxxx/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/jvvxxx/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token launch radar: ranks pre-token DeFi protocols by implied launch value, computed from a sealed snapshot of 758 protocols. The value model measures each category's market-cap-to-TVL multiple from the snapshot's own live-token protocols, then scores every pre-token protocol on TVL, 7-day growth, time running with no token, and chain breadth. The board covers all 40 watchlist protocols plus every other rankable pre-token protocol (178 rows), each with a concrete 7-step farm plan naming costs and time. The dashboard is a static, offline page: sortable, filterable, with a detail view per protocol.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../token-radar-01-kit/input/snapshot.json
```

The program reads the snapshot, writes `board.json`, the dashboard data and files, three screenshots, and `dossier.json` into the output directory. It runs twice with byte-identical output. Node.js 22 or later, standard library only, no network.

---

<sub>Entered on [make.fun](https://make.fun/?ref=8amr5f82&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
