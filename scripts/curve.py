#!/usr/bin/env python3
"""Compute the Tapster curve parameters (spec 8.1b / 8.1c / 8.1d).

Run: python3 scripts/curve.py
Output: integer constants (base units) used in gno/p/tapster/curve/v0 and web/src/lib/curve.ts,
plus check tables to compare with the spec.

Units: tokens have 6 decimals (1 token = 1e6 units); 1 WUGNOT unit = 1 ugnot (1 GNOT = 1e6).
"""
from decimal import Decimal as D, getcontext

getcontext().prec = 60

S = D(1_000_000_000)          # total supply (tokens)
Q = D("0.35292")              # pump.fun-style ratio
GNOT_USD = D("0.03776748")    # CoinGecko gno-land, 2026-12-09 16:12:56 UTC+7
TARGET_USD = D(40_000)        # D25: FDV when full
GNS_COST = D("24.658817")     # 100 GNS measured with DrySwapRoute, 2026-12-09
BUF = D("1.05")               # 5% buffer
C = GNS_COST * BUF            # 25.89 GNOT
TOK = D(10**6)
UG = D(10**6)


def mainnet():
    p_star = TARGET_USD / GNOT_USD / S
    alpha = (1 + C / (p_star * S)) * (1 + Q) / (1 + 2 * Q)
    R = p_star * Q * alpha * S / (1 + Q)
    return alpha, R


def params(alpha, R):
    xv0 = (1 + Q) * alpha * S
    yv0 = Q * R
    return {
        "VirtualToken0": int(xv0 * TOK),
        "VirtualWugnot0": int(yv0 * UG),
        "SoldOnCurve": int(alpha * S * TOK),
        "Supply": int(S * TOK),
    }


def simulate(p, net_target):
    """Return (final price GNOT/token, real R) once α·S is sold."""
    xv0, yv0 = p["VirtualToken0"], p["VirtualWugnot0"]
    k = xv0 * yv0
    xv_end = xv0 - p["SoldOnCurve"]
    yv_end = -(-k // xv_end)  # ceil
    return D(yv_end) / D(xv_end), (yv_end - yv0)


if __name__ == "__main__":
    alpha, R = mainnet()
    pm = params(alpha, R)
    pd = params(alpha, D(200))
    for name, p in (("mainnet-v1", pm), ("demo-v1", pd)):
        price_end, r = simulate(p, None)
        price0 = D(p["VirtualWugnot0"]) / D(p["VirtualToken0"])
        print(f"== {name}")
        for k_, v in p.items():
            print(f"  {k_:15s} = {v}")
        print(f"  alpha           = {alpha:.6%}")
        print(f"  price0 GNOT/tok = {price0:.4e}  FDV0 = {price0 * S:,.2f} GNOT")
        print(f"  priceEnd        = {price_end:.4e}  FDVend = {price_end * S:,.2f} GNOT")
        print(f"  R (ugnot)       = {r}  ({D(r) / UG:,.2f} GNOT)")
        pot = D(r) / D("0.99") * D("0.01") / UG
        cost = GNS_COST
        from_pot = min(pot, cost)
        from_fund = cost - from_pot
        lp_w = D(r) / UG - from_fund
        lp_tok = S * (1 - alpha)
        paired = min(lp_tok, lp_w / (price_end))
        print(f"  feePot≈{pot:,.2f}  fromFund≈{from_fund:,.2f}  LP WUGNOT≈{lp_w:,.2f}  paired≈{paired:,.0f}  burned≈{lp_tok - paired:,.0f}")
