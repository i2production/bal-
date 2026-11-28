---
title: NVIDIA — the pick-and-shovel king of the AI gold rush
type: company
date: 2026-11-28
summary: Q3 FY2027 revenue $115.8B (+103% YoY), ~75% gross margin, ~$3.6T market cap. The real moat is CUDA, a 2006 bet on software lock-in made long before the AI market existed.
---
# NVIDIA (NASDAQ: NVDA)

## Snapshot
NVIDIA designs the GPUs, networking and software (CUDA) that almost every AI model is trained and run on. It doesn't own factories: TSMC makes the chips, and NVIDIA sells full "AI factory" systems to cloud companies, AI labs and governments.

- Founded 1993 (Jensen Huang, Chris Malachowsky, Curtis Priem) · HQ Santa Clara, USA
- CEO: Jensen Huang. He resigned on Nov 12, 2026, Colette Kress (the CFO) served as interim CEO, and the board unanimously reinstated him on Nov 23, 2026
- FY2026 (ended Jan 2026): revenue **$215.9B (+65%)**, net income **$120.1B** (≈56% net margin), gross margin 71.1%
- Q3 FY2027 (ended Oct 25, 2026): revenue **$115.8B (+103% YoY)**. Data Center was $107.6B, or 93% of revenue. Gross margin 74.8%, net income $65.3B
- Q4 guidance: **$130B ±3%**, which annualises to ~$520B
- Market cap ≈ **$3.6T** (Nov 27, 2026), #3 in the world. The stock is still about −15% over 1 year even after jumping ~31–33% on Huang's return

## Business model
- *Customers:* hyperscalers (Microsoft, Amazon, Google, Meta, Oracle), AI labs, "neoclouds", enterprises, governments ("sovereign AI"), gamers and PC users
- *Value proposition:* the fastest and most complete AI stack (chip, servers, networking, software), so customers get the lowest cost per AI token and the fastest time to market
- *Channels:* direct sales to hyperscalers, plus server makers (Dell, Supermicro, Foxconn) and cloud marketplaces
- *Revenue:* Data Center hardware (GPUs, full racks such as Blackwell and Vera Rubin, NVLink/InfiniBand/Ethernet networking), Edge Computing (gaming GPUs, laptops, auto, robotics), and a growing software and licensing layer (NVIDIA AI Enterprise)
- *Key resources:* CUDA and its ecosystem of millions of developers, chip design talent, TSMC capacity, memory supply. Supply commitments are now ~$390B
- *Costs:* TSMC wafers, HBM memory, R&D. Opex is only ~$11B a quarter against $130B of revenue
- **How it makes money:** it sells very expensive systems at software-like margins (~75%) because nobody else offers the whole stack at the same performance

## Unit economics
- Gross margin ~75%: of every $100 of chips sold, ~$75 is left after making them
- Net margin ~56%, which is extraordinary for a hardware company (Apple is ~25%)
- Opex is about 8–9% of revenue. That is huge operating leverage: revenue doubled, costs didn't
- Price per unit: analysts estimate a GB200 NVL72 rack at roughly $3M. NVIDIA doesn't publish prices, so treat that as an estimate
- Customer concentration: a handful of hyperscalers buy a large share of everything. NVIDIA doesn't disclose an exact current %

## Porter's Five Forces
- Rivalry: **Medium↑**. AMD (MI-series) and Broadcom/Marvell custom chips are gaining, but NVIDIA still leads
- New entrants: **Low**. Billions in R&D plus a 20-year software ecosystem keep startups out
- Substitutes: **Medium**. In-house chips (Google TPU, Amazon Trainium, Meta MTIA) are the real threat
- Buyer power: **High**. Very few, very large customers who are all building their own chips
- Supplier power: **High**. NVIDIA depends almost entirely on TSMC and on 3 HBM makers (SK Hynix, Samsung, Micron)

## SWOT
- **S:** CUDA lock-in · full-stack systems (chip + network + software) · ~75% margins and a huge cash pile
- **W:** dependence on TSMC/Taiwan · revenue concentrated in a few buyers · key-person risk, which the November crisis just proved
- **O:** inference demand (every AI answer runs on chips) · sovereign AI · robotics and autonomous cars · software subscriptions
- **T:** custom chips at hyperscalers · US–China export controls (the Q4 guide assumes $0 of China data-center compute) · an "AI capex bubble" correction · ongoing board investigation and political/regulatory scrutiny

## Moat
Main moat: **switching costs + ecosystem (a network effect)**. Developers learn CUDA, so libraries get written for CUDA, so customers buy NVIDIA, so more developers learn CUDA. On top of that come **scale** (first in line for TSMC and HBM capacity) and **IP** (NVLink, networking from the 2020 Mellanox deal).

Durability: **strong for 3–5 years**, but slowly eroding at the top, because the biggest buyers can afford to write their own software stacks. The moat is deepest with mid-size customers, who have no real alternative.

## History
Huang and two engineers planned the company in a Denny's diner in 1993. The first chip (NV1, 1995) flopped and NVIDIA nearly went bankrupt. The RIVA 128 saved it, and the GeForce 256 (1999) was marketed as the first "GPU".

- 💡 **Brilliant decision:** launching **CUDA in 2006**. For years Wall Street saw it as wasted money: general-purpose computing on gaming chips, with no clear market. When deep learning arrived (AlexNet, 2012, trained on NVIDIA GPUs), NVIDIA was the only company ready. It made a 10-year bet before the market existed.
- ❌ **Big mistake:** the failed **$40B Arm acquisition** (2020–2022), blocked by regulators, which ended in a write-off of about $1.4B. Also the **2018 crypto glut**, when NVIDIA misread mining demand as gaming demand and was left with excess inventory. A further lesson came in Nov 2026: a company this big still depends on one person. Its 11-day CEO crisis moved the stock by ~30%.

## Where AI/ML is used
NVIDIA is the "pick-and-shovel" supplier of the AI gold rush, and it also uses AI itself:

- AI-assisted chip design (ChipNeMo, cuLitho for computational lithography)
- DLSS, which uses AI to render game frames
- Omniverse and Cosmos: simulation and synthetic data for robots and self-driving cars
- NIM microservices and NeMo, ready-made AI models for businesses, which push NVIDIA toward recurring software revenue

## Lessons for a founder
1. **Build the platform, not just the product.** The chip can be copied; CUDA plus millions of trained developers can't. Ask: "What will make customers' *habits* depend on me?"
2. **Make long bets while you survive the short term.** NVIDIA funded CUDA with gaming profits for 6+ years. Keep a "cash cow" that pays for the future bet.
3. **Remove key-person risk early.** Governance, a successor bench and clean conduct matter once you are big.

☕ **Almaty café idea (the CUDA lesson):** build a small habit loop that is hard to leave, not just good coffee. For example, a stamp/Telegram-bot loyalty system that remembers each regular's order ("your usual oat flat white?") and rewards streaks. The coffee is copyable; the habit and the data are not.

## Question: what would you do as CEO?
You are Jensen Huang on Nov 24, 2026, back in charge. Your 3 biggest customers (Google, Amazon, Meta) are scaling their own chips, an independent committee is still investigating you, and the stock is −15% over the year. **Do you (a) cut prices to defend share against custom chips and accept lower margins, (b) open up your stack (NVLink Fusion-style), helping customers mix your chips with theirs so you stay in the system, or (c) push hard into software and "AI factory as a service" to own the customer relationship?** Which do you pick, and what do you tell investors and the board on day 1?

## Sources
- [NVIDIA Q3 FY2027 results](https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-third-quarter-fiscal-2027) · [SEC copy](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000088/q3fy27pr.htm)
- [NVIDIA Q4 & FY2026 results](https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Announces-Financial-Results-for-Fourth-Quarter-and-Fiscal-2026/default.aspx)
- [CEO transition 8-K, Nov 12](https://www.sec.gov/Archives/edgar/data/0001045810/000104581026000082/nvidiaannouncesceotransiti.htm) · [Reinstatement, Nov 23](https://www.sec.gov/Archives/edgar/data/0001045810/000104581026000090/nov23pressrelease.htm)
- [Al Jazeera](https://www.aljazeera.com/economy/2026/11/23/nvidia-board-reinstates-jensen-huang-as-ceo) · [CNBC](https://www.cnbc.com/2026/11/23/nvidia-jensen-huang-ceo.html) · [Guru3D Q3 call](https://www.guru3d.com/story/nvidia-q3-fy2027-usd-1158-billion-revenue-data-center-usd-1076-billion-usd-130-billion-q4)
- [CompaniesMarketCap](https://companiesmarketcap.com/nvidia/marketcap/)
- History (NV1, CUDA 2006, Arm deal) is background knowledge, not from today's fetched sources
