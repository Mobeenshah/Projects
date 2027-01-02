# Jungle Scout's pain points, ranked, and how we attack each one

Researched 24 and 31 December 2026. "Strength" is how often and how recently sellers raise it, by my reading of the sources, not a survey. Jungle Scout also has many happy users (4.0 on Trustpilot), and some complaints below are one person's account.

## The list

| # | Pain point | Strength | Our answer | Status |
|---|---|---|---|---|
| 1 | Data, but no answer to "should I buy this?" | Strong | Side panel shows the most you could pay, for your budget | **Done** |
| 2 | Sales figures that turn out wrong | Strong | Show Amazon's own figure as a range, never a made-up exact number | **Done** for badged products |
| 3 | Yearly renewals, hard cancelling, 7-day refund limit | Strong | Reminder before renewal, one-click cancel, unused months refunded | With payments |
| 4 | Tight limits: 50 products, 30 days of history, no export on Starter | Strong | Unlimited tracking and free export | **Done** in the plugin |
| 5 | Plugin breaks, shows no sales, or slows Amazon | Strong | Loads nothing extra; says so when a figure is missing | **Done**, needs testing on real Amazon |
| 6 | Slow or unhelpful support | Medium | Publish known problems and answer times | At launch |
| 7 | Pushed to a costlier plan as you grow | Medium, few reports | Never remove a customer from a plan for growing | A promise to publish |
| 8 | Features moved to dearer plans without notice | One clear report | Keep what you signed up with; announce every change | A promise to publish |
| 9 | Everyone finds the same products | Medium | Show how many others checked the same niche | Needs accounts |
| 10 | Keyword volumes differ widely from Amazon's | Medium | Show a range and its source | Next, needs paid data |
| 11 | No alerts when a rival changes price or a rank drops | Medium | Alerts on tracked products | Next, needs paid data |
| 12 | Supplier search is US imports only, with few contact details | Medium | One click opens Alibaba's verified suppliers with your price limit set. Later: recent shipments | Link **done**, shipments need paid data |
| 13 | Opportunity Score doesn't warn about patents or explain itself | Weak to medium | Every verdict lists its reasons; add a patent checklist | Reasons **done** |
| 14 | Own sales, ads and profit dashboards showing wrong figures | Medium | Read the report you download from Amazon, and show how each total was made | Later |
| 15 | Too many tools for a solo seller | Medium | One panel, one answer | **Done** |

## What sellers say

**2. Accuracy**
- "I launched a product based on it which failed given the low search volume and sales." (Trustpilot, July 2026)
- A product Amazon showed as "100+ sold" at $100 was listed with $60,000 of sales. (Software Advice, March 2025)
- Figures did not match "our own products". (Capterra)

**3. Billing**
- $399 a year for four years on an unused account; only the last year was refunded. (BBB, April 2026)
- Charged for a year, asked for a refund two weeks later, refused. (Trustpilot, February 2025)
- To be fair: Jungle Scout says it sends renewal emails, and one reviewer was refunded in full as an exception. (BBB, 2024; Trustpilot, March 2026)

**4. Limits**
- "Limited month historical data" and no 3 or 6-month plan. (Software Advice, March 2025)

**5. Plugin**
- "it's make amazon sooooo slow." (Chrome Web Store, September 2024)
- No sales data "for well over a month". (Chrome Web Store, June 2024)

**6. Support**
- "getting a response from support just doesn't happen!" from a customer of four to five years. (Trustpilot, May 2026)

**7 and 8. Moving the goalposts**
- After five years, told to move to the enterprise product or lose the service. (Amazon appstore and Trustpilot, May 2026). They also say they were told the small-seller product is being phased out. **I found no official confirmation of that**, and it is still on sale.
- The delay on review requests changed to five days without notice, and control over it moved to a $129 plan. They say their rating fell to about 70%. (Capterra, April 2026)

**11. Alerts**
- Jungle Scout removed its Alerts feature from the small-seller product, and its help pages describe no rank-drop alert. (sellersonar.com, November 2026; a competitor)

**12. Suppliers**
- Its own help page says it only "occasionally" has up-to-date contact details, and suppliers can't be added by hand. (quoted by amztoolset.com, November 2026)

## Matching Jungle Scout, feature by feature

| Jungle Scout tool | Can we match it? | What it needs |
|---|---|---|
| Browser plugin | **Built** | Testing on real Amazon pages |
| Profit and fee calculator | **Built** | Yearly fee update |
| Opportunity Score | **Built**, as a verdict with reasons | Real launch results to tune it |
| Product Tracker | **Built** for products you view | Keepa, for daily updates without visiting |
| Product Database | Yes | Keepa |
| Opportunity Finder | Yes | Keepa and a keyword source |
| Sales history | Yes | Keepa keeps the history of Amazon's sales figure |
| Alerts | Yes | Keepa, plus a server that runs all day |
| Keyword Scout | Yes | A keyword source |
| Rank Tracker | Yes | A keyword source |
| Supplier Database | Yes | ImportYeti |
| Listing Builder and Analyzer | Yes | A keyword source and an AI service |
| Inventory Manager, Sales Analytics | Partly | Amazon report uploads |
| Ad analytics | Partly | Amazon report uploads |
| Review requests | **Not yet** | Amazon's seller API, whose rules appear to conflict with using Keepa. Needs legal advice |
| Lost-stock refunds | No | Jungle Scout uses a partner that takes 25%. So could we |

## What the data costs

| Source | Unlocks | Price |
|---|---|---|
| Keepa | Product search, history, alerts | €49 a month |
| DataForSEO | Keyword volumes and rankings | About $0.012 a request plus $0.00012 a result |
| ImportYeti | Supplier shipment records | $0.035 to $0.09 a credit; about 1 credit for 10 shipments, at least 100 credits |

ImportYeti's terms clearly allow reselling what you buy. Keepa's allow showing data in your own product. **I have not read DataForSEO's terms**, so check them before buying.

## Order of attack

1. ~~Hover panel with one answer~~ (1, 2, 5, 15)
2. ~~Unlimited tracking and export~~ (4)
3. **Try the plugin on real Amazon pages.** Nothing else matters if this fails.
4. Product search, full history and alerts through Keepa (11)
5. Keywords (10)
6. Suppliers (12)
7. Accounts, fair billing and the crowding signal (3, 7, 8, 9)
8. Your own sales and stock, from Amazon's reports (14)

Main sources: trustpilot.com/review/junglescout.com, bbb.org (Jungle Scout, Austin), capterra.com/p/249574, softwareadvice.com, Chrome Web Store reviews, Amazon Selling Partner Appstore, support.junglescout.com, amztoolset.com, sellersonar.com, keepa.com/api-docs, dataforseo.com/pricing, importyeti.com/policies/data-use, won.dev.
