#!/usr/bin/env python3
"""Build the Gno.land mainnet (gnoland-1) copy of Tapster's packages.

    python3 scripts/build-mainnet.py [g1address] [outdir]

Defaults: the Tapster deployer address and deploy/mainnet/. The output is committed,
so the exact code that goes on mainnet can be read in the repo, and `gnokey maketx
addpkg -pkgdir deploy/mainnet/...` needs no build step on the signer's machine.

What changes compared with gno/ (the testnet source, left untouched):
  1. namespace: gno.land/{p,r}/tapster/... -> gno.land/{p,r}/<g1address>/tapster/...
     and the registry's scanner placeholder -> <g1address> (same as scripts/deploy.sh);
  2. English-only text shown on gnoweb (Render) and in code comments. Every
     replacement must match exactly once, so a change in the source fails the build
     instead of shipping half-translated text.
  3. *_test.gno files and filetests/ are not copied (they are not deployed).

Only the packages the mainnet app needs are built: no launchpad v1/v2 (no tokens on
mainnet use them), no samples (mooncat is a deliberate honeypot), no consumer demo.
The bonding curve logic is unchanged: launchpad v3 still launches on demo-v1, which
fills at 200 GNOT.
"""
import pathlib
import re
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEPLOYER = "g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj"

# Dependency order: /p before /r, each after everything it imports.
PACKAGES = [
    "p/tapster/curve/v0",
    "p/tapster/fees/v0",
    "p/tapster/taxpolicy/v0",   # imports fees
    "p/tapster/antisnipe/v0",
    "p/tapster/score/v0",
    "r/tapster/registry/v1",    # imports score
    "r/tapster/launchpad/v3",   # imports curve, fees, taxpolicy, antisnipe, score + GnoSwap
    "r/tapster/tokenmeta/v1",   # imports launchpad/v3
]

# (package, file, old, new). Each old string must occur exactly once in that file.
ENGLISH = [
    ("p/tapster/curve/v0", "curve.gno",
     '// never change afterwards (spec 8.1b "hằng số GNOT theo phiên bản").',
     "// never change afterwards (spec 8.1b: GNOT constants are fixed per curve version)."),
    ("p/tapster/curve/v0", "curve.gno",
     'DemoBadge = "TESTNET DEMO – số tượng trưng, không phản ánh vốn hoá thật"',
     'DemoBadge = "DEMO CURVE – symbolic numbers, not a real market cap"'),
    ("r/tapster/registry/v1", "registry.gno",
     "// Trust model (spec 24.9.4, [ĐỀ XUẤT]):",
     "// Trust model (spec 24.9.4, proposed):"),
    ("r/tapster/registry/v1", "render.gno",
     'return "🟡 Đạt cơ bản"',
     'return "🟡 Basic pass"'),
    ("r/tapster/launchpad/v3", "render.gno",
     'return "🟡 **Đạt cơ bản / Basic** — " + strconv.Itoa(r.Score) + "/100"',
     'return "🟡 **Basic pass** — " + strconv.Itoa(r.Score) + "/100"'),
    ("r/tapster/launchpad/v3", "render.gno",
     'b.WriteString("Tạo token sạch trên Gno.land và chấm điểm mọi token. / Create clean tokens on Gno.land and score any token.\\n\\n")',
     'b.WriteString("Create clean tokens on Gno.land and score any token.\\n\\n")'),
    ("r/tapster/launchpad/v3", "render.gno",
     'b.WriteString("> Đường cong `demo-v1` đầy khi quỹ bonding có 200 GNOT testnet. Phí tạo pool GnoSwap 100 GNS được trả trước bằng hũ phí 1%, phần thiếu lấy từ quỹ bonding (D27).\\n\\n")',
     'b.WriteString("> The `demo-v1` curve fills when the bonding fund holds 200 GNOT. The 100 GNS GnoSwap pool fee is paid from the 1% fee pot first and the bonding fund second (D27).\\n\\n")'),
    ("r/tapster/tokenmeta/v1", "render.gno",
     'b.WriteString("**TESTNET DEMO.** Images, descriptions and social links are display only',
     'b.WriteString("**Display only.** Images, descriptions and social links are display only'),
    ("r/tapster/tokenmeta/v1", "render.gno",
     'b.WriteString("**TESTNET DEMO** – symbolic numbers.\\n\\n")',
     'b.WriteString("**DEMO CURVE** – symbolic numbers (the curve fills at 200 GNOT).\\n\\n")'),
    ("p/tapster/score/v0", "score.gno",
     "// (spec 9.2, 24.9.2 — default table, Q5 [ĐỀ XUẤT]).",
     "// (spec 9.2, 24.9.2 — default table, Q5 proposed)."),
    ("p/tapster/score/v0", "score.gno",
     '70–79 ⇒ "Đạt cơ bản" (basic),',
     '70–79 ⇒ "Basic pass",'),
    ("p/tapster/fees/v0", "fees.gno",
     "// ≈7.6 s at Onyx's ~3.8 s blocks (spec 8.1)",
     "// a few seconds of blocks (spec 8.1)"),
]

VI = re.compile(r"[ăâđêôơưĂÂĐÊÔƠƯáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]", re.I)


def rewrite_ns(text: str, addr: str) -> str:
    text = text.replace("gno.land/p/tapster/", f"gno.land/p/{addr}/tapster/")
    text = text.replace("gno.land/r/tapster/", f"gno.land/r/{addr}/tapster/")
    return text.replace("g1tapsterdeployerplaceholder", addr)


def build(addr: str, out: pathlib.Path) -> list[str]:
    if not re.fullmatch(r"g1[02-9ac-hj-np-z]{38}", addr):
        sys.exit(f"not a g1 address: {addr}")
    if out.exists():
        shutil.rmtree(out)
    paths = []
    for rel in PACKAGES:
        kind, sub = rel.split("/", 1)
        src = ROOT / "gno" / rel
        dst = out / "gno.land" / kind / addr / sub
        dst.mkdir(parents=True)
        for f in sorted(src.iterdir()):
            if not f.is_file() or f.name.endswith("_test.gno"):
                continue
            (dst / f.name).write_text(rewrite_ns(f.read_text(encoding="utf-8"), addr), encoding="utf-8")
        paths.append(f"gno.land/{kind}/{addr}/{sub}")
    for rel, name, old, new in ENGLISH:
        kind, sub = rel.split("/", 1)
        p = out / "gno.land" / kind / addr / sub / name
        text = p.read_text(encoding="utf-8")
        n = text.count(old)
        if n != 1:
            sys.exit(f"{rel}/{name}: expected 1 match, found {n}: {old[:60]}")
        p.write_text(text.replace(old, new), encoding="utf-8")
    left = [f"{p.relative_to(out)}:{i}" for p in out.rglob("*") if p.is_file()
            for i, line in enumerate(p.read_text(encoding="utf-8").splitlines(), 1) if VI.search(line)]
    if left:
        sys.exit("Vietnamese text left in the mainnet build:\n  " + "\n  ".join(left))
    return paths


if __name__ == "__main__":
    addr = sys.argv[1] if len(sys.argv) > 1 else DEPLOYER
    out = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "deploy" / "mainnet"
    for p in build(addr, out):
        print(p)
