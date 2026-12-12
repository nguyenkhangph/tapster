# 🍺 Tapster

**Tạo token sạch trên Gno.land. Kiểm tra mọi token trước khi mua.**

Tapster gồm một launchpad chỉ tạo ra được token sạch, và một công cụ kiểm tra phía người mua: chấm mọi token Gno trên thang 0–100, gắn nhãn **HONEYPOT** kèm đúng dòng code nguy hiểm, và chỉ trao **✓ Tapster Verified** cho token an toàn. Realm khác đọc được huy hiệu này bằng một lệnh gọi (`IsVerified` / `Score`).

Làm cho hackathon Gnome Tavern (Gno.land, DoraHacks). 🇬🇧 English: [README.md](README.md).

**Web:** https://tapster-three.vercel.app · **Video demo:** _sẽ bổ sung_ · **CI:** [![gno](https://github.com/nguyenkhangph/tapster/actions/workflows/gno.yml/badge.svg)](https://github.com/nguyenkhangph/tapster/actions/workflows/gno.yml)

> **TESTNET DEMO.** Mọi thứ chạy trên testnet Onyx (`onyx-1`) bằng GNOT testnet. Số trên đường cong demo là số tượng trưng. Điểm số không phải lời khuyên đầu tư.

> **Vì sao bản demo testnet nhỏ? (thiết lập tạm thời)** **GNOT testnet không có giá trị**, và faucet của Onyx chỉ cho lượng nhỏ, **tối đa 300 GNOT mỗi lần xin**. Vì vậy đường cong demo (`demo-v1`) được đặt **tạm thời** ở mức **200 GNOT**, để một token **bonding và tốt nghiệp lên GnoSwap sớm**, và ai cũng thử được trọn vòng tạo → mua → tốt nghiệp (xin faucet **hai lần là đủ**). Phí tạo pool 100 GNS vẫn được trả theo **D27**: trước tiên bằng **hũ phí giao dịch 1%** của đường cong, phần thiếu lấy từ **quỹ bonding**. **Vốn hoá (FDV) và mọi số USD của bản demo đều là số tượng trưng.** **`mainnet-v1` mới là thiết kế thật**: đường cong đầy ở **FDV = 1.059.112 GNOT** với **quỹ bonding ≈ 219.124 GNOT**, tức khoảng **40–50 nghìn USD** theo giá thị trường hiện tại của GNOT (CoinGecko: 0,03776748 USD/GNOT, 9/12/2026 16:12 UTC+7, = 40.000 USD), hoặc khoảng **20–30 nghìn USD** nếu GNOT giảm giá. **Số GNOT là cố định; số USD thay đổi theo giá GNOT.** Nếu giá GNOT thay đổi nhiều, Tapster có thể công bố một phiên bản đường cong mới (`curve/v1`); **các token đã tạo giữ nguyên tham số của chúng**.
>
> | | Bản demo testnet (`demo-v1`) | Mainnet (`mainnet-v1`) |
> |---|---|---|
> | Trạng thái | **Tạm thời**, để bonding/tốt nghiệp sớm | **Thiết kế thật** |
> | Quỹ bonding khi đầy | **200 GNOT** (≈ 2 lần xin faucet × 300 GNOT) | **≈ 219.124 GNOT** |
> | FDV khi đầy | 966,68 GNOT (**tượng trưng**) | **1.059.112 GNOT** |
> | Quy đổi USD | Tượng trưng (GNOT testnet không có giá trị) | ≈ **40–50 nghìn USD** theo giá thị trường hiện tại (0,038–0,047 USD/GNOT); ≈ **20–30 nghìn USD** nếu GNOT giảm giá (0,019–0,028 USD/GNOT) |

| HONEYPOT kèm đúng dòng code | ✓ Verified, chấm điểm on-chain | Ra mắt token bằng một câu |
|---|---|---|
| ![mooncat bị gắn HONEYPOT](docs/img/scan-honeypot.jpg) | ![$TAPX đạt Tapster Verified 85/100](docs/img/scan-verified.jpg) | ![Agent tự điền form ra mắt](docs/img/create-agent.jpg) |

**Tình trạng (13/12/2026):** 12 package và realm đang chạy trên Onyx (gói thứ 13, `tokenmeta/v1`, đã gửi và đang chờ Onyx bật). CI chạy `gno test` với `gnolang/gno` và GnoSwap nhánh `chain/mainnet`: 12/12 package qua, 55 test (gồm 4 filetest), cộng 123 test web. $TAPX đã **tốt nghiệp sang GnoSwap** trên Onyx; $TAPX2, $MCAT và $PINT được **ra mắt từ giao diện web**, mỗi token một chữ ký Adena; $PINT có ảnh tải lên từ máy, rồi được mua và bán ngay trên trang token. **Board** kiểu Pons liệt kê mọi token Tapster trên Onyx. Bằng chứng kèm mã giao dịch: [docs/verification-log.md](docs/verification-log.md).

---

## Đang chạy trên Onyx (`onyx-1`)

12 package được deploy ngày 10/12/2026 (giờ Việt Nam) bởi `g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj` qua trang Deploy của web (Adena `/vm.m_addpkg`, mỗi package một chữ ký).

| Package | gnoweb |
|---|---|
| launchpad **v3** (= v2 + kiểm tra ký hiệu, tên, link trên chain; web đang dùng bản này) | [r/g1dcvhx3…/tapster/launchpad/v3](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3) |
| launchpad **v2** (tạo token + bonding + `Graduate`) | [r/g1dcvhx3…/tapster/launchpad/v2](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v2) · token đã tốt nghiệp [$TAPX](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v2:token/TAPX) |
| launchpad v1 (bản đầu, chưa có tốt nghiệp) | [r/g1dcvhx3…/tapster/launchpad/v1](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v1) |
| registry (`IsVerified` / `Score`) | [r/g1dcvhx3…/tapster/registry/v1](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/registry/v1) |
| token mẫu | [cleancoin](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/samples/cleancoin) (sạch, cung cố định) · [mooncat](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/samples/mooncat) (**mẫu nguy hiểm có chủ đích**) |
| ví dụ realm dùng huy hiệu | [r/g1dcvhx3…/tapster/consumer](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/consumer) |
| curve, fees, taxpolicy, antisnipe, score | `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/{curve,fees,taxpolicy,antisnipe,score}/v0` |

## Dữ liệu demo trên Onyx (thật, có ghi rõ)

| Token | Tạo thế nào | Kết quả quét | Registry | Realm `consumer` hiện |
|---|---|---|---|---|
| **$TAPX** (v2) | ra mắt và lấp đầy đường cong trong một chữ ký, rồi **tốt nghiệp sang GnoSwap** | ✓ 85/100 (điểm on-chain; trừ 15 vì người tạo giữ toàn bộ) | ✅ | ✅ ✓ Tapster Verified (85/100) |
| **$MCAT** (v3) | ra mắt từ web trên v3: một câu mô tả → form tự điền (ký hiệu kiểm tra trên chain) → một chữ ký Adena; thuế 2%, có link website, mua trước 1 GNOT | ✓ **100/100** | chưa ghi | — |
| **$PINT** (v3) | ra mắt từ **form Pro** với **ảnh tải từ máy** (cắt vuông 512×512, lưu trên Vercel Blob, SHA-256 nằm trong URL); thuế 2%, mua trước 1 GNOT; sau đó mua 1 GNOT và bán 7,08 triệu token trên trang token | ✓ **100/100** | chưa ghi | — |
| **$TAPX2** (v2) | ra mắt **từ giao diện web**: agent thấy `TAPX` đã có nên đề xuất `TAPX2`; thuế 1%, mua trước 1 GNOT | ✓ 96/100 | chưa ghi | — |
| **$CAT** (v1) | lần ra mắt đầu tiên, thuế 2%, mua trước 1 GNOT | ✓ 96/100 | ✅ | ✅ ✓ Tapster Verified (96/100) |
| **mooncat** (realm mẫu) | nguy hiểm có chủ đích: owner mint, thuế bán 99% không trần, blacklist | ⛔ HONEYPOT 0, chỉ ra `SetSellTax()` dòng 46, `BlacklistWallet()` dòng 52, `Mint()` dòng 40, `sellTax = 99` | false (HONEYPOT) | ⛔ HONEYPOT, đừng mua |
| **cleancoin** (realm mẫu) | cung cố định, không có quyền owner, chưa có pool | không có lỗi chí mạng; 40 điểm "chưa kiểm được" (thanh khoản, holder không đọc được từ mã) | chưa ghi | ⚪ Chưa được Tapster quét |

Mọi token ở trên đều do ví của dự án tạo và giao dịch. Chưa có người dùng bên ngoài (xem [Giữ chân người dùng](#giữ-chân-người-dùng-và-số-liệu-trung-thực)).

Nhãn **Đạt cơ bản** (70–79) **không có token thật**, và điều đó là do thiết kế: token Tapster không thể dưới 81 điểm (các luật nó có thể trượt chỉ là link, tỉ lệ người tạo giữ và tỉ lệ top 10, cộng lại 19 điểm), còn quét mã nguồn token ngoài thì không vượt quá khoảng 60 khi thiếu dữ liệu pool và holder. Để giám khảo thấy nhãn này, trang Kiểm tra có **Token đạt cơ bản (mẫu)**: code sạch, LP đã khoá, nhưng top 10 ví giữ 68% và người tạo giữ 14%. Số liệu pool và holder của mẫu này là **dữ liệu mẫu** và được ghi rõ; mẫu đạt 72/100.

## Hướng dẫn nhanh cho giám khảo (60 giây)

1. Mở https://tapster-three.vercel.app/#/scan/gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/samples/mooncat → **HONEYPOT 0/100** đọc từ chain thật, kèm đúng dòng code.
2. Ở trang Kiểm tra, bấm **$TAPX (đã lên GnoSwap)** rồi chuyển sang **Pro** → ✓ 85/100 tính trên chain, đủ từng luật và điểm.
3. Mở [$TAPX trên gnoweb](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v2:token/TAPX) → đã tốt nghiệp sang GnoSwap, LP bị khoá, cách chia phí tạo pool ghi trên chain.
4. **Tạo token** → gõ "tạo token mèo tên Moon Cat, ký hiệu MCAT, thuế 2%" → form tự điền; gõ "thêm blacklist" → bị từ chối.
5. **Board** → 6 tab như Pons (vốn hoá, volume, mới, đang chạy, sắp tốt nghiệp, đã lên GnoSwap), % tính theo quỹ bonding; mở $TAPX → bản ghi tốt nghiệp D27, hoặc $PINT → báo giá mua/bán sống.
6. **Đường cong** → chuyển `demo-v1` / `mainnet-v1` → xem ai trả phí tạo pool 100 GNS.
7. Code: [`launchpad/v2`](gno/r/tapster/launchpad/v2) (có [`graduate.gno`](gno/r/tapster/launchpad/v2/graduate.gno)) và filetest toàn luồng [`z1_flow_filetest.gno`](gno/r/tapster/launchpad/v2/filetests/z1_flow_filetest.gno).

## Luồng Newbie, đo thời gian thật

Đo trên trang live ngày 10/12/2026, Chrome máy tính, trình duyệt gọi thẳng RPC Onyx:

| Bước | Thời gian |
|---|---|
| Dán đường dẫn realm → có kết quả (mooncat, HONEYPOT kèm dòng code) | **1,5 giây** |
| Gõ một câu → agent điền form, kiểm tra ký hiệu trên chain | **3,1 giây** |
| Mở trang Tạo token → token đã có trên chain ($TAPX2, lần đầu, gồm cả kết nối Adena) | **khoảng 2 phút** |
| Gõ mô tả → token đã có trên chain, ví đã kết nối sẵn ($MCAT trên v3) | **khoảng 1 phút** |

## So sánh

| | Tapster | Launchpad bonding curve (kiểu pump.fun) | Công cụ quét token EVM (Token Sniffer, Honeypot.is, GoPlus) | Công cụ soi code realm Gno cho dev |
|---|---|---|---|---|
| Chain | Gno.land | Solana / EVM | EVM | Gno.land |
| Tạo token | ✅ | ✅ | ❌ | ❌ |
| Không thể tạo honeypot | ✅ một mẫu đã kiểm, không có quyền owner | tuỳ nền tảng | — | — |
| Điểm 0–100 phía người mua, có nhãn HONEYPOT | ✅ | ❌ | ✅ | ❌ (báo lỗi cho dev) |
| Bằng chứng là đúng dòng code | ✅ (mã Gno nằm trên chain) | — | một phần (bytecode hoặc mã đã verify) | ✅ |
| Huy hiệu mà hợp đồng khác đọc được on-chain | ✅ `IsVerified` / `Score` | ❌ | ❌ (API ngoài chain) | ❌ |
| Tốt nghiệp sang DEX, LP bị khoá | ✅ GnoSwap, LP do realm giữ, không có hàm rút | ✅ | — | — |
| Luật thuế trong code (tối đa 5%, tăng phải chờ 24h, khoá được) | ✅ | thường không có thuế | — | — |

Theo danh sách 232 bài dự thi ngày 6/12/2026 và các dự án hệ sinh thái Gno đã xem, chưa thấy công cụ chấm điểm phía người mua có nhãn HONEYPOT và huy hiệu on-chain.

## Cách hoạt động

```
Web Newbie / Pro ──(người dùng ký trong Adena: wrap + approve + call)──► r/tapster/launchpad/v3 (v2 for $TAPX)
      │                                                                  tạo token + đường cong (WUGNOT) + Graduate → GnoSwap
      │ RPC chỉ đọc (vm/qfile, vm/qeval)                                  phí · luật thuế · chống snipe · Render
      ▼                                                                           │ dùng
 trình quét (luật trong /p/tapster/score) ──ví scanner ghi──► r/tapster/registry/v1 ◄── realm bất kỳ: IsVerified / Score
                                                                                  ▲
                                                                   r/tapster/consumer (ví dụ realm dùng huy hiệu)
 /p/tapster/{curve,fees,taxpolicy,antisnipe,score} — package dùng lại được, không giữ trạng thái, không giữ tiền
```

| Đường dẫn | Nội dung |
|---|---|
| `gno/p/tapster/curve/v0` | Đường cong tích hằng số với dự trữ ảo (uint256), `mainnet-v1` / `demo-v1`, cách chia quỹ khi tốt nghiệp |
| `gno/p/tapster/fees/v0` | 1% nền tảng + 0–5% người tạo (≤6%), chống snipe 99% không trả cho người tạo |
| `gno/p/tapster/taxpolicy/v0` | Giảm thuế có hiệu lực ngay, tăng phải chờ 24h, mỗi ngày đổi một lần, lịch sử công khai, khoá vĩnh viễn |
| `gno/p/tapster/antisnipe/v0` | Cửa sổ chống snipe tính theo **khối** (2 khối ≈ 7,6 giây trên Onyx) |
| `gno/p/tapster/score/v0` | Luật 100 điểm cố định: HONEYPOT / BASIC / VERIFIED |
| `gno/r/tapster/launchpad/v1` | Tạo token + mua/bán trên đường cong + thuế + `Score(symbol)` on-chain + trang gnoweb có `<gno-form>` |
| `gno/r/tapster/launchpad/v2` | v1 + `Graduate` sang GnoSwap + `CollectLPFees` |
| `gno/r/tapster/launchpad/v3` | v2 + kiểm tra chặt ký hiệu, tên, link trên chain |
| `gno/r/tapster/registry/v1` | Bản ghi gắn với mã băm code; `IsVerified`, `IsVerifiedHash`, `Score`, `Revoke` |
| `gno/r/tapster/consumer` | Ví dụ 40 dòng về realm khác dùng huy hiệu |
| `gno/r/tapster/samples/*` | `cleancoin` (sạch) và `mooncat` (**nguy hiểm có chủ đích**) để thử trình quét |
| `web/` | App Vite + React (VI/EN, Newbie/Pro, điện thoại, ly bia 3D bằng three.js) và `/api/agent` |
| `agent/` | Skill gnomcp cho Claude Code, Cursor và các client MCP khác |
| `scripts/curve.py` | Tính lại mọi con số của đường cong |
| `scripts/deploy.sh` | Deploy toàn bộ dưới namespace `g1…` của bạn theo đúng thứ tự phụ thuộc |

## Luật token

| | |
|---|---|
| Phí nền tảng | 1% mỗi lệnh mua/bán trên đường cong → **hũ phí** riêng của từng token |
| Thuế người tạo | 0–5% (0–500 bps, cho phép số lẻ); tổng tối đa 6% |
| Đổi thuế | Giảm có hiệu lực ngay; tăng phải chờ 24h; tối đa một lần mỗi 24h; lịch sử công khai |
| Khoá thuế | Người tạo bấm khoá; tự khoá khi tốt nghiệp |
| Chống snipe | Trong 2 khối đầu, người mua khác người tạo trả 99%; phần dư bị **khoá vĩnh viễn**, không bao giờ trả cho người tạo. Lượt mua đầu của người tạo nằm trong chính giao dịch ra mắt |
| Chuyển token | **Không phí.** Token là GRC20 thường (`p/nt/grc20/v0`) nên GnoSwap giao dịch được. Phí và chống snipe **chỉ** có trong `Buy`/`Sell` |
| Ký hiệu | `^[A-Z][A-Z0-9]{1,9}$`, không trùng, kiểm tra trên chain (v3); tên là chữ thường, link là http(s) thường |
| Không bao giờ có | Honeypot, chặn bán, blacklist, tạm dừng, thu hồi token, sửa số dư, thuế chuyển, admin rút tiền |

## Thang 100 điểm

Có bất kỳ lỗi chí mạng nào ⇒ **HONEYPOT, 0 điểm, không bao giờ có ✓**: thuế mua/bán từ 50%, không bán được hoặc chỉ ví trong danh sách mới bán được, owner tăng thuế không giới hạn, blacklist/đóng băng ví, owner sửa số dư hoặc lấy token, owner mint không giới hạn, có hàm rút LP.

Nếu không: owner 25 · thanh khoản 25 · thuế 20 · holder 15 · code 15. **Từ 80 ✓ Tapster Verified**, **70–79 Đạt cơ bản**, dưới 70 không có nhãn tích cực. Bảng đầy đủ: [`score.gno`](gno/p/tapster/score/v0/score.gno).

- Token Tapster được chấm **on-chain** từ trạng thái realm (`launchpad.Score(symbol)`).
- Trình quét trên web đọc mã nguồn của mọi package trên Onyx và áp cùng bộ luật. Đây là kiểm tra tĩnh: luật về thanh khoản và holder được ghi **chưa kiểm được** và không được điểm, nên chỉ dựa vào mã nguồn thì không đạt ✓. Chỉ registry mới trao ✓.

## Đường cong bonding và tốt nghiệp

Tích hằng số với dự trữ ảo (dáng pump.fun, q = 0,35292), định giá bằng **WUGNOT** vì realm không tự wrap GNOT được (`wugnot.Deposit` yêu cầu lệnh gọi gốc); ví gói `Deposit + Approve + call` trong một chữ ký.

| | `mainnet-v1` | `demo-v1` (testnet, **tượng trưng**) |
|---|---|---|
| Bán trên đường cong / để cho LP | 79,313% / 20,687% | như bên trái |
| FDV đầu → đầy | 72.069 → 1.059.112 GNOT (≈ 2.722 → **40.000 USD** với 0,03776748 USD/GNOT, CoinGecko 9/12/2026 16:12) | 65,78 → 966,68 GNOT |
| Quỹ bonding khi đầy (R) | 219.124 GNOT | **200 GNOT** |
| Tổng cần để lấp đầy (thuế 0% / 5%) | ≈ 221.337 / 233.110 GNOT | 202,02 / 212,77 GNOT |

### Ai trả phí tạo pool và chi phí thêm thanh khoản?

Khi token tốt nghiệp lên GnoSwap, GnoSwap thu phí tạo pool 100 GNS (cả testnet lẫn mainnet; đọc on-chain trên Onyx), và việc thêm thanh khoản còn tốn phí swap, gas và cọc lưu trữ. Tapster trả các khoản này **trước tiên bằng phí giao dịch 1% đường cong đã thu**; **phần thiếu lấy từ quỹ bonding**, nên việc tốt nghiệp không bao giờ bị kẹt. Trên `mainnet-v1`, hũ phí 1% đạt khoảng 2.213 GNOT so với chi phí khoảng 25–26 GNOT, nên toàn bộ quỹ bonding ≈219.124 GNOT đi vào thanh khoản. Trên `demo-v1` (**số tượng trưng**), quỹ chỉ 200 GNOT và hũ phí khoảng 2 GNOT, nên khoảng 23–24 GNOT lấy từ quỹ bonding, còn khoảng 176–177 GNOT vào thanh khoản. Trang token hiện rõ bao nhiêu từ mỗi nguồn.

| (chi phí 24,66 GNOT đo ngày 9/12/2026) | `mainnet-v1` | `demo-v1` |
|---|---|---|
| Hũ phí khi đầy | ≈ 2.213,38 | ≈ 2,02 |
| Lấy từ hũ phí / từ quỹ bonding | 24,66 / 0 | 2,02 / 22,64 |
| WUGNOT vào LP | 219.124,32 (toàn bộ) | 177,36 |
| Token ghép LP / đốt | 206.869.886 / 0 | 183.475.326 / 23.394.559 |

Pool mở đúng giá cuối của đường cong: chỉ ghép số token cần thiết, phần còn lại của phần dành cho LP bị đốt, không bao giờ chuyển cho người tạo. Phí 100 GNS đổi theo giá GNS, nên lúc tốt nghiệp phải đọc báo giá router ngay khi chạy. Lần tốt nghiệp thật của $TAPX tốn 25,04 GNOT: 2,02 từ hũ phí, 23,02 từ quỹ bonding, 176,98 vào LP.

## Tính năng và bằng chứng

| Tính năng | Bằng chứng | Trạng thái |
|---|---|---|
| Toán đường cong, phí, luật thuế, chống snipe, luật chấm điểm | `gno test` trong CI: 12/12 package qua, 55 test gồm 4 filetest, với `gnolang/gno` + GnoSwap `chain/mainnet` (run 48495674055, 10/12/2026) | ✅ code + test |
| Ra mắt, mua đầu trong cùng giao dịch, chống snipe, mua, bán, luật thuế, lấp đầy, xem trước tốt nghiệp, điểm on-chain, đối soát quỹ | [`z1_flow_filetest.gno`](gno/r/tapster/launchpad/v2/filetests/z1_flow_filetest.gno) (v1, v2, v3) | ✅ code + filetest |
| Ký hiệu `^[A-Z][A-Z0-9]{1,9}$`, tên chữ thường, link thường, kiểm tra trên chain | unit test + filetest của `launchpad/v3` | ✅ chạy trên Onyx (tx `e674a5a5…`) |
| Registry: chỉ scanner được ghi, HONEYPOT ép về 0, gắn mã băm, thu hồi | [`z1_registry_filetest.gno`](gno/r/tapster/registry/v1/filetests/z1_registry_filetest.gno) | ✅ code + filetest |
| Trang gnoweb (`Render`): danh sách, trang token, thống kê, registry | các link ở trên | ✅ chạy trên Onyx |
| Trình quét web (mẫu, có mẫu Đạt cơ bản + mọi package Onyx + token thật), link chia sẻ, VI/EN, Newbie/Pro có gợi ý "Cách sửa" cho từng luật bị trượt, điện thoại, ly bia 3D (three.js, có bản SVG dự phòng) | https://tapster-three.vercel.app, `web/`, 123 test vitest | ✅ chạy thật |
| Board (`#/board`): token v1 + v2 + v3, 6 tab kiểu Pons, % theo quỹ bonding (không theo % token đã bán), lọc Verified, danh sách/lưới, ghim, trending; trang token có thống kê, giao dịch từ indexer Onyx, bản ghi tốt nghiệp D27, khung mua/bán báo giá sống `QuoteBuy`/`QuoteSell` | `web/api/board.ts`, `web/src/lib/board.ts` + test, `Board.tsx`, `TokenPage.tsx` | ✅ chạy thật: $PINT mua và bán trên trang token ngày 13/12/2026 |
| Tải ảnh từ máy (không còn ô dán link): cắt vuông 512×512 WebP trên trình duyệt, SHA-256, server kiểm MIME, magic bytes, kích thước; luật kiểm tra đúng byte dùng chung với chuỗi; trần mua trước | `web/src/lib/image.ts`, `web/api/upload-image.ts`, `web/src/lib/tokenmeta.ts` + test | ✅ chạy thật: $PINT ra mắt kèm ảnh |
| Tạo token, agent "mô tả" từ chối yêu cầu nguy hiểm và kiểm tra ký hiệu trên chain, một chữ ký Adena, lệnh gnokey | `web/src/components/Create.tsx`, test `intent.ts` | ✅ chạy thật: $TAPX2 ra mắt từ web ngày 10/12/2026, 96/100 |
| Deploy lên Onyx | trang Deploy (`#/deploy`) hoặc `scripts/deploy.sh` | ✅ 12 đang chạy |
| Tốt nghiệp sang GnoSwap (swap 100 GNS, tạo pool đúng giá cuối, LP full-range do realm giữ, khoá thuế, chia phí tạo pool) | [$TAPX trên gnoweb](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v2:token/TAPX), tx `8b1f1db2…`, `graduate.gno` + `graduate_test.gno` | ✅ chạy trên Onyx |
| Agent trên web: LLM chuyển yêu cầu thành JSON, bộ luật cố định quyết cuối, kiểm tra ký hiệu on-chain, giới hạn tần suất, tự quay về bộ luật | `web/api/agent.ts`, `web/src/lib/agent.ts` + test | ✅ chạy thật |
| Agent cho client MCP: skill gnomcp để quét realm và chuẩn bị ra mắt; chỉ chạy thử, người dùng tự ký | `agent/`, `.mcp.json` | ✅ đã viết; chưa chạy thử trọn vẹn với gnomcp |
| Presale + KYC | — | ❌ chưa làm |

## Giới hạn đã biết

- **Chỉ trên testnet.** Chưa có kiểm toán độc lập; đừng dùng với tiền thật ([SECURITY.md](SECURITY.md)).
- **Chưa có người dùng bên ngoài.** Mọi token ở trên do ví dự án tạo.
- **Quét mã nguồn tối đa khoảng 60 điểm.** Với token không do Tapster tạo, luật thanh khoản và holder (40 điểm) được ghi "chưa kiểm được", nên chỉ token Tapster hoặc token có bản ghi trên registry mới đạt ✓.
- **Trình quét dựa trên mẫu.** Code viết lạ có thể lách được; lý do chấm điểm công khai và có phiên bản (`score-v0.1`).
- **Dữ liệu holder** chỉ tính ví đã mua trên đường cong; chuyển token thường không được theo dõi, tối đa quét 1.000 holder.
- **Phí LP và phần dư hũ phí** sau tốt nghiệp nằm lại trong realm cho tới khi chốt người nhận.
- **Launchpad cũ (v1, v2)** kiểm tra ký hiệu lỏng hơn v3; web và agent luôn gửi ký hiệu hợp lệ.
- **Skill gnomcp** được viết theo tài liệu tool của gnomcp, chưa chạy thử trọn vẹn.
- **Giới hạn tần suất của agent và upload ảnh** dùng Vercel KV khi có `KV_REST_API_URL`/`KV_REST_API_TOKEN`; chưa cấu hình thì quay về bộ nhớ từng instance, chỉ là phanh. Hạn mức chi tiêu ở nhà cung cấp LLM và Vercel Blob mới là trần cứng.
- **Ảnh token nằm trên Vercel Blob**, không nằm trên chuỗi. Trên chuỗi chỉ có URL ảnh (launchpad v3) và SHA-256 của ảnh (`tokenmeta/v1`), nên ai cũng kiểm được ảnh có bị thay hay không.
- **Board và trang token** lấy mốc thời gian, volume và lịch sử giao dịch từ indexer Onyx. Indexer lỗi thì các mục Volume, Mới, Đang chạy tạm ẩn; số liệu on-chain vẫn hiện.
- **RPC chính của Onyx** có lúc treo khi truy vấn; web và `/api/board` tự chuyển sang RPC dự phòng (tổng thời gian chờ tối đa 12 giây).
- **Dấu ✓ chờ bằng chứng thị trường** (chốt 13/12/2026, lớp trên web, không deploy lại): token đạt từ 80 điểm on-chain hiện **Đạt cơ bản · token mới** cho tới khi quỹ bonding ≥ 10%, có ≥ 5 holder và ≥ 10 giao dịch, hoặc đã tốt nghiệp. Điểm on-chain và registry giữ nguyên, nên dApp gọi `IsVerified` vẫn thấy kết quả on-chain; muốn kiểm tra điều này ngay trên chuỗi cần một phiên bản launchpad mới (không làm trước mốc đóng băng 17/12).

## Giữ chân người dùng và số liệu trung thực

- Hiện chỉ có ví của dự án (`g1dcvhx…ycgwzj`) ra mắt và giao dịch. Chúng tôi báo đúng như vậy.
- Chúng tôi **không** tạo ví, chạy script hay mua traffic để thổi phồng số holder, khối lượng hay số token ra mắt. Mọi con số trong README đều đọc từ chain hoặc đo thật, có ghi ngày.
- Cách đếm người dùng: số địa chỉ khác nhau trong sự kiện `LaunchToken`, `Buy`, `Sell` của các realm Tapster, đọc từ Onyx. Lượt quét là ẩn danh và không tính là người dùng.
- Người thử được mời công khai trong các kênh cộng đồng Gno, và hoạt động của họ sẽ được báo cáo theo đúng cách đếm trên.

## Chạy thử

```bash
# Test Gno (cần gno CLI build từ gnolang/gno nhánh chain/mainnet)
git clone -b chain/mainnet https://github.com/gnolang/gno && cd gno
go build -o /usr/local/bin/gno ./gnovm/cmd/gno
cp -r ../tapster/gno/p/tapster examples/gno.land/p/ && cp -r ../tapster/gno/r/tapster examples/gno.land/r/
cd examples && gno test -v ./gno.land/p/tapster/... ./gno.land/r/tapster/...
# (launchpad v2/v3 còn cần các contract GnoSwap chain/mainnet, xem .github/workflows/gno.yml)

# Web
cd web && npm ci && npm test && npm run dev

# Số liệu đường cong
python3 scripts/curve.py

# Deploy lên Onyx dưới địa chỉ của bạn (bạn tự ký bằng key của mình)
./scripts/deploy.sh mykey g1diachicuaban
```

## Agent: LLM dịch, bộ luật cố định quyết định

Ô "mô tả" ở trang **Tạo token** là một agent với phân vai chặt:

1. Bộ luật cố định của Tapster lọc câu người dùng trước (blacklist, chặn bán, tạm dừng, thu hồi, thuế chuyển, thuế trên 5%…).
2. Một LLM (`/api/agent`, Vercel Function) chỉ dịch câu thành tham số JSON: tên, ký hiệu, thuế, link. Nó không viết code, không ký, không giữ khoá.
3. Tapster kiểm tra trên Onyx xem ký hiệu đã có chưa (`Exists`) và đề xuất biến thể còn trống đầu tiên (`TAPX` → `TAPX2`).
4. Bộ luật cố định kiểm tra lại JSON và có quyền từ chối (`web/src/lib/agent.ts`, có unit test: yêu cầu nguy hiểm bị từ chối kể cả khi LLM bảo "tạo").
5. Người dùng xem lại form và ký trong Adena. Câu trả lời theo ngôn ngữ giao diện.

Không có khoá LLM hoặc LLM lỗi ⇒ agent tự quay về bộ luật, demo không bao giờ hỏng. Giao diện ghi rõ đang dùng đường nào.

Cấu hình (Vercel → Project → Environment Variables, khoá bí mật không bao giờ nằm trong repo), chọn một:
- Claude API chính thức: `ANTHROPIC_API_KEY`, tuỳ chọn `AGENT_MODEL`;
- endpoint tương thích OpenAI bất kỳ: `LLM_BASE_URL` (…/v1), `LLM_API_KEY`, `LLM_MODEL`. Bên trung gian không kiểm chứng được model thật phía sau; khi đó giao diện ghi "qua nhà cung cấp tương thích OpenAI".

Chống lạm dụng: mỗi IP 6 lượt/phút và 40 lượt/ngày, mỗi instance 400 lượt/giờ; vượt giới hạn thì trình duyệt quay về bộ luật. Mỗi yêu cầu tối đa 400 ký tự và 300 token đầu ra. Trần cứng là hạn mức chi tiêu đặt ở nhà cung cấp LLM.

Với agent lập trình (Claude Code, Cursor…), các luồng này chạy qua gnomcp: xem [agent/README.md](agent/README.md).

## Bảo mật

Xem [SECURITY.md](SECURITY.md) (tự rà soát, mô hình mối đe doạ, giới hạn). Điểm số không phải lời khuyên đầu tư.

## Ghi công và mã bên thứ ba

- [Gno.land](https://github.com/gnolang/gno): GnoVM, `p/nt/grc20`, `r/nt/grc20reg`, `r/gnoland/wugnot` (theo giấy phép riêng của từng dự án).
- [GnoSwap](https://github.com/gnoswap-labs/gnoswap): các realm pool, position, router dùng khi tốt nghiệp.
- `gno.land/p/onbloc/uint256` (Onbloc): toán 256-bit cho đường cong.
- [Ví Adena](https://adena.app): ký trên trình duyệt.
- [gnomcp](https://github.com/gnoverse/gno-mcp) (Apache-2.0): các tool MCP mà skill trong `agent/` dùng.
- [three.js](https://threejs.org) (MIT), [React](https://react.dev) (MIT), [Vite](https://vite.dev) (MIT), [Vitest](https://vitest.dev) (MIT).
- Font: Bricolage Grotesque và IBM Plex (SIL Open Font License) qua Google Fonts.
- Dáng đường cong theo thiết kế tích hằng số, dự trữ ảo mà pump.fun phổ biến; không sao chép code.
- Ly bia 3D và mọi hình minh hoạ là tự làm (dựng bằng code, không dùng model ngoài).

## Lộ trình

Mời người thử → scanner ghi bản chấm điểm cho các token phổ biến trên Onyx → chạy trọn agent gnomcp → mẫu NFT (GRC721) → mainnet sau khi có kiểm toán độc lập. Đường dẫn có phiên bản (`/v1`, `/v2`, `/v3`): token cũ vẫn sống trên phiên bản của nó.

## Quyết định còn mở

- Ai nhận phí giao dịch LP sau tốt nghiệp (người tạo, nền tảng hay chia đôi).
- Phần dư hũ phí 1% sau tốt nghiệp xử lý thế nào.
- Việc tạo token trực tiếp có tiếp tục miễn phí sau hackathon không (hiện miễn phí).
- Dung sai giá khi pool GnoSwap đã tồn tại (hiện 2%).

## Giấy phép

MIT
