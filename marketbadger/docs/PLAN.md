# MarketBadger: plan

## Position

> **MarketBadger tells you whether to buy, shows its evidence, and keeps score of whether it was right.**

First customer: someone already selling one to five products on Amazon US, with $3,000 to $20,000 for the next one.

## What exists now

| Part | State |
|---|---|
| Web app, installable on phone and computer | Works |
| Chrome plugin: automatic side panel, tracking, export | Works on made-up test pages; **not yet tried on real Amazon pages** |
| Product lookup through Keepa | Built from the documentation; **not yet tried with a real key** |
| Decision journal | Works, saved in one browser only |
| Accounts, payments, crowding signal, public scoreboard | Not built, on purpose |

## Next steps, in order

### 1. Prove people want it (weeks 1 to 3)
1. Run the app and load the plugin (see the README). Try ten real searches and note anything misread.
2. Try Vrdly, LumaiScope and Perzano. Write down what each does better.
3. Run ten products whose outcome you already know, from your own or friends' launches. Does the verdict match?
4. Show it to 15 sellers. Watch them use it with their own product and say little.
5. Ask for money: a $49 founding pass, refundable.

**Continue if** at least 5 of 15 pay and 8 return with a second product unprompted. **If not,** change the promise before writing more code. These thresholds are my judgement.

### 2. Make it safe to charge (weeks 3 to 6)
- Lawyer: the name, the plugin, terms and privacy policy.
- Keepa's €49 plan, then confirm the lookup works.
- Accounts, Stripe payments, a journal that follows the user, and a lookup limit per user. **Don't put the server online with a Keepa key before this:** strangers could spend your credit. The server refuses to start that way by default.
- Submit the plugin to the Chrome Web Store.

### 3. Build what rivals can't copy quickly (months 2 to 6)
- Ask for the real result at 3, 6 and 12 months, and publish the scoreboard, misses included.
- Show how many users checked the same niche.
- Tune the verdict rules with real results.
- An AI connector for small sellers, which Jungle Scout keeps for its enterprise product.
- App Store and Google Play versions, only if people ask. The installable web app covers phones until then.

## Making money

| Plan | Price to test | Includes |
|---|---|---|
| Free | $0 | Plugin, verdict and journal, with listings typed in or read from the open page |
| Pass | $15 for 30 days, no renewal | Keepa lookup, 50 niche checks |
| Pro | $19/mo or $149/yr | 200 checks a month, alerts, export, synced journal |

These prices are my suggestion: below Jungle Scout's $29 to $49 and Vrdly's $29, for a narrower tool.

**What a check costs.** About 10 to 16 Keepa tokens. The €49 plan gives about 890,000 tokens a month, so 50,000+ checks in theory. The practical limit is 20 tokens a minute, or about one or two new checks a minute at busy times. Results are kept for a day to stretch this.

**Example, not a forecast.** Good free-to-paid conversion is 3 to 5% (ChartMogul). At 4%, 2,500 free users gives 100 paying customers, about $1,900 a month before payment fees, hosting, Keepa and tax. The hard part is finding the 2,500.

**Billing promises:** an email before every renewal, one-click cancel, pause, and a refund of unused months.

## Finding customers

- Follow Jungle Scout's own start: a useful free plugin, seller groups and joint webinars.
- Publish teardowns: "We checked this trending product. Leave it, and here is why."
- Publish the scoreboard. Nobody else I found has that story to tell.
- Avoid paying influencers who sell get-rich courses. They bring the beginners who cancel fastest.

## Main risks

| Risk | What to do |
|---|---|
| Rivals already give verdicts | Lead with evidence and the scoreboard, not the verdict |
| Fewer new sellers | Target existing sellers choosing their next product |
| Name clash with Ad Badger | Trademark check first |
| Amazon objects to the plugin | Read only the open page, on the user's computer, and never load others; get legal advice; go back to reading on a click if needed; keep typing-in working |
| Verdicts turn out wrong | Say they are uncalibrated, publish misses, tune with results |
| Amazon changes its pages | One file to fix: `extension/reader.js` |
