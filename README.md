# Bunny Meadow

![Bunny Meadow — burrow, meadow, fox, lanterns, and Guanghan under the moon](docs/MoonRabbit.webp)

A family-tone woodland game about a rabbit kit named Mei climbing from her burrow to
the moon on one Mid-Autumn night. Phaser 4 + Vite + TypeScript, playable on the web
today, with a Steam desktop build planned.

Play on GitHub Pages: [hjnworks.github.io/BunnyMeadow](https://hjnworks.github.io/BunnyMeadow/)

## Status

Version 0.2.0, with the release track since merged and not yet tagged. Meadow, Moon Tasks,
all three Story chapters (46 stations) and Endless are web-playable, also by touch on phones
in landscape. Chapter 1 ends on Han's moon. CI checks that every station and Endless chunk
can be crossed, opens every station in a browser, and keeps pad tops readable. Desktop and
Steam (M6 to M8) come after the web build. Open work: [docs/TODO.md](docs/TODO.md).

## Develop

Requires Node 22.12+. Commands below use PowerShell syntax.

```powershell
npm ci        # install exact dependencies
npm run dev   # local dev server
npm test      # unit tests and the reach check
npm run build # build gate: unit tests, path/endless checks, tsc, and vite build
```

## Documentation

Start at the [docs index](docs/README.md). The design hub is [docs/GDD.md](docs/GDD.md);
the derived world model, bestiary, items, Endless detail, and rendering language live in
the subtrees linked from the index.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). Commits follow Conventional Commits and pull
requests must pass CI.

## License

Source-available, all rights reserved. See [LICENSE](LICENSE). Dependencies keep their
own licenses (Phaser is MIT).
