# Changed Hands

When a website's name runs out, anyone can buy it. Every trusted page that linked to it still does. This agent finds those links, and the names nobody owns yet, while they can still be saved.

**Try it:** https://michnnd.github.io/changed-hands/ (nothing to install, no account)

## How it works

For each outside address on a page the agent takes up to three looks, and stops as soon as it is sure:

1. **Owner.** The public registration record (RDAP) and name servers.
2. **Today.** What the page shows now.
3. **Before.** A 2019 copy from Common Crawl.

The registry is cheap, so every name is asked there first. Opening pages is costly, so the most doubtful names are opened first. The verdict is one of: same owner, changed hands, owned by nobody, does not load, or *you decide*. It drafts a private notice in English and Arabic. It cannot send it. A person approves, and every step goes into a record. Each line carries the fingerprint of the line before it, so a later change shows if the last fingerprint was kept elsewhere. The record is not signed. After approval a person can open the notice as an email draft, or take the corrected citation and open the article to edit.

There is no language model in the decision. The three scorers are small tree models trained on our own answer key, so the same evidence always gives the same answer.

## Results

Answer key: links that Wikipedia's editors marked as taken over, and links they did not mark. Part of it was sealed by a fixed rule on the name. Each sealed set was opened once, on 29 December 2026, with the agent frozen and the goal written down first (at least 80% surfaced, at most 2% wrongly accused).

| Addresses that still load | Finds taken-over links | Wrongly accuses a good one | Asks about a good one |
|---|---|---|---|
| Ordinary link checker | 0% | 0% | 0% |
| Two simple rules (gambling words, or registered after the link) | 75% | 4.1% | 0% |
| The agent alone | 64% | 1.1% | 0% |
| The agent, with the ones it hands to a person | 90% | 1.1% | 9% |

| | Taken over / good | Alone | With a person | Wrong | Asks about good | Rules: finds / wrong |
|---|---|---|---|---|---|---|
| First sealed set | 276 / 428 | 63.8% | 90.2% | 0.7% | 10.0% | 73.6% / 4.2% |
| Second sealed set | 141 / 232 | 65.2% | 90.8% | 1.7% | 8.2% | 78.0% / 3.9% |

The 90% counts only if the person answers correctly. The two rules find more than the agent alone because they accuse four times as many good links. Allowed the same share of wrong accusations (4%), the agent would find 83% of the first set; that was worked out after the set was opened, so treat it as a guide.

Counting every address, also those that no longer load. First set (455 taken over): caught 41.5%, asked 21.1%, not loading 28.4%, nobody owns it 2.2%, called fine 6.8%. Second set (220): 43.6%, 21.4%, 24.1%, 4.5%, 6.4%.

Ordinary pages carry no link dates. `tests/nodates.mjs` repeats the second set with every date removed (run after the set was opened): 53.9% alone, 90.1% with a person, 1.7% wrong, 13.8% of good links asked. In 59 cases the 2019 copy had not been fetched, so the agent decided without it.

Between the two sets one rule was added: a top 10,000 site registered before the link was written is not worth a question. The model and its limits did not change. SHA-1: `clues.js` 81b05499, `model.json` 7c2e67d0, `known.txt` 5621e7f9, `agent.js` fe3b99ad (first set) and a465bc01 (second set).

## What it does not do

It reads public pages, public records and a public archive. It never logs in, scans or tests a site, never sends anything, never buys a name, and never shows the public which names are free. Names and organisations found in the UAE sweep are not in this repository.

## Known faults

- One in ten taken-over links that load were called "same owner" in the sealed tests.
- Some endings, such as `.ae` and `.au`, give a web page no registration record.
- The answer key is mostly English Wikipedia and has mistakes in both directions.
- The live page cannot visit sites itself. It opens the five most doubtful names through microlink.io, reads the two newest Common Crawl copies for the rest, then asks r.jina.ai for a few names no copy holds. Those copies miss many taken-over sites. On the same sealed names, with the copies only: caught 19.2%, asked 47.5%, called fine 9.4%, could not open 23.2%; 0.7% of good ones wrongly accused. That test stopped early (276 bad, 293 of 428 good) when the archive asked us to slow down. The main test above used direct visits, as `watch.mjs` does.
- The example runs on the page are saved: real runs of `watch.mjs` with the date shown.
- The 2019 copy exists for only part of the names.

## Run it

```
python3 -m http.server -d docs 8000     # the page
node tests/names.test.mjs               # 14 checks
node tests/agent.test.mjs               # 14 behaviour checks, no network
node watch.mjs 150                      # the watch: remembers the last run, reports only what is new
```

`weekly-schedule.yml` runs the watch every Monday once it is placed in `.github/workflows/`. It is not switched on yet.

## Sources

Registries (RDAP), [Common Crawl](https://commoncrawl.org), Wikipedia (CC BY-SA), the [Tranco list](https://tranco-list.eu) of 29 December 2026 (list X8L4N, first 50,000), the Public Suffix List (MPL 2.0). Fonts: Schibsted Grotesk and IBM Plex Sans Arabic (OFL).

Code: MIT.
