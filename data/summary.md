# ggex-bench dataset summary

This table lists the 20 game reviews used by `ggex-bench`. `data/summary.json` is the machine-readable source of truth.

For each entry in `data/summary.json`:

- `txtFile` is the generated article text path used for fresh extraction runs.
- `claimsTtlFile` is the default claim-schema gold graph used by `bun run benchmark` and `bun run rejudge`.
- `ttlFile` is the assessment-schema gold graph used for schema-design experiments.

Article text files are generated as `data/<slug>.txt` from the Review URL when running `bun run download-article-texts`. The committed Turtle files contain the gold knowledge graphs used for evaluation.

| Game Name | Review URL | Character Count | Word Count | Triple Count |
| --- | --- | ---: | ---: | ---: |
| Crimson Desert | https://www.eurogamer.net/crimson-desert-review | 11553 | 1852 | 515 |
| Mouse: P.I. for Hire | https://www.ign.com/articles/mouse-pi-for-hire-review | 10304 | 1872 | 788 |
| Pragmata | https://www.pcgamer.com/games/third-person-shooter/pragmata-review/ | 9300 | 1576 | 515 |
| Baldur's Gate 3 | https://gamerant.com/baldurs-gate-3-review/ | 12726 | 2189 | 485 |
| Esoteric Ebb | https://www.dualshockers.com/esoteric-ebb-review/ | 11961 | 2165 | 860 |
| Mewgenics | https://www.shacknews.com/article/148080/mewgenics-review-score | 7481 | 1285 | 670 |
| Resident Evil Requiem | https://gameinformer.com/review/resident-evil-requiem/a-sublime-sepulchre | 7607 | 1307 | 560 |
| Saros | https://www.tomsguide.com/gaming/saros-review | 9994 | 1650 | 840 |
| MOTORSLICE | https://nichegamer.com/reviews/motorslice-review/ | 9701 | 1685 | 761 |
| Diablo 4: Lord of Hatred | https://fextralife.com/diablo-4-lord-of-hatred-review/ | 10046 | 1761 | 833 |
| Dead as Disco | https://www.gamescreed.com/review/dead-as-disco-review | 11802 | 1969 | 992 |
| Directive 8020 | https://www.gamespot.com/reviews/the-dark-pictures-anthology-has-never-been-more-adrift-directive-8020-review/1900-6418488/ | 9090 | 1518 | 623 |
| REPLACED | https://www.destructoid.com/reviews/replaced-review/ | 6211 | 1021 | 545 |
| Tomodachi Life: Living the Dream | https://www.nintendolife.com/reviews/nintendo-switch/tomodachi-life-living-the-dream | 8993 | 1606 | 660 |
| Moomintroll: Winter's Warmth | https://screenrant.com/moomintroll-winters-warmth-review/ | 5279 | 925 | 478 |
| MotoGP 26 | https://www.theouterhaven.net/motogp-26-review-motor-racing-in-style/ | 6682 | 1166 | 563 |
| Wax Heads | https://smashpad.com/wax-heads-review/ | 13875 | 2430 | 799 |
| Invincible VS | https://giantbomb.com/reviews/invincible-vs-review | 10596 | 1780 | 732 |
| Reanimal | https://www.eurogamer.net/reanimal-review | 8366 | 1338 | 771 |
| Romeo is a Dead Man | https://www.gamesradar.com/games/action/romeo-is-a-dead-man-review/ | 7229 | 1225 | 550 |
