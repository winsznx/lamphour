# Lamphour

Lamphour shows a household the hour their lights go out on the backup power system they're about to buy. You photograph the rating labels on your appliances, add the installer's quote, and mark when the grid is usually off. Lamphour shows the battery hour by hour for tonight, the clock time it cuts off, what to switch off to reach morning, whether the inverter can start the fridge, and how much sun refills it.

Claude reads the labels and the quote. A tested TypeScript engine does the physics. You confirm every number before it's used.

Built with Claude Code by Tim.

## Run it

Requires Node.js 20.9 or newer and pnpm.

```sh
pnpm install
cp .env.example .env.local   # then fill in the values
pnpm dev                     # http://localhost:3000
pnpm test
```

## Licence

MIT
