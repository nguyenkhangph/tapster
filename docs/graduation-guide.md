# Tốt nghiệp một token v3 lên GnoSwap (Pha 3)

Mục tiêu: một token trên `launchpad/v3` đầy đường cong `demo-v1` (quỹ bonding 200 GNOT) rồi tốt nghiệp thật lên GnoSwap Onyx, ghi tx vào `docs/verification-log.md`. Mọi bước đều ký bằng Adena trên `onyx-1`, ví `g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj`. Làm trước mốc đóng băng 17/12.

Token đề xuất: **$PINT** (có ảnh, hợp để quay video). Lúc 13/12 nó có quỹ 1,45 GNOT.

## Cần bao nhiêu GNOT

- Phần còn thiếu của quỹ: 200 − 1,45 ≈ **198,55 GNOT** (sau phí).
- Phí mỗi lệnh mua: 1% nền tảng + 2% thuế creator của $PINT, nên cần trả khoảng **204,7 GNOT**. Bạn là creator nên 2% thuế (≈ 4,1 GNOT) quay về ví bạn.
- Gas: mua ≈ 1 GNOT, tốt nghiệp ≈ 8 GNOT (gas tối đa 400 triệu; $TAPX tốn 293 triệu).
- Tổng cần trong ví: **≈ 215 GNOT**. Ví đang có ≈ 48,5 GNOT, nên **xin faucet Onyx một lần (tối đa 300 GNOT)** là đủ.

## Các bước

1. **Xin faucet**: nút "Xin GNOT test" ở trang Tạo token (hoặc trang faucet Onyx), một lần 300 GNOT.
2. **Lấp đầy đường cong**: mở https://tapster-three.vercel.app/#/token/v3/PINT → khung Mua/Bán → **Kết nối Adena** → **Mua** → bấm **Max**.
   - Dòng "Bạn nhận" sẽ ghi *"chỉ tính X GNOT (đầy đường cong)"*: realm chỉ thu đúng phần cần để đầy, phần thừa không bị trừ.
   - Bấm **Mua**, ký trong Adena (Deposit → Approve → Buy).
3. Chờ vài khối, tải lại trang: trạng thái thành **full**, khung Mua/Bán đổi thành nút **"Tốt nghiệp lên GnoSwap"**.
4. Bấm **Tốt nghiệp lên GnoSwap**, ký trong Adena (một lời gọi `Graduate("PINT", 0)`). Ai cũng gọi được; realm tự:
   - đổi WUGNOT lấy 100 GNS phí tạo pool (giá sống, tối đa báo giá + 5%), trả từ hũ phí trước rồi quỹ bonding (D27);
   - tạo pool 1% PINT/WUGNOT đúng giá cuối của đường cong;
   - mint vị thế LP full-range, chủ sở hữu là chính realm (khoá vĩnh viễn);
   - khoá thuế creator, chuyển trạng thái sang `graduated`.
5. Mở tab **Tốt nghiệp (D27)** trên trang token: thấy pool, position #, chi phí 100 GNS, phần từ hũ phí / quỹ bonding, WUGNOT vào LP. Board chuyển $PINT sang tab **Đã lên GnoSwap** và dấu ✓ quay lại (token đã tốt nghiệp luôn "chín").
6. Gửi hai hash (lệnh mua lấp đầy, lệnh tốt nghiệp) để ghi vào `docs/verification-log.md`.

## Nếu có lỗi

- **"curve is not full"**: lệnh mua chưa đầy; mua thêm phần còn lại (bấm Max lần nữa).
- **"GNS price above the safety cap"**: giá GNS trên Onyx tăng vượt trần an toàn của realm; chờ rồi thử lại, không ép.
- **"existing pool price is too far from the final curve price"**: ai đó đã tạo sẵn pool PINT/WUGNOT với giá khác; realm chờ chứ không tạo LP sai giá. Báo lại để xem cách xử lý.
- **Hết gas**: báo lại, có thể tăng gas tối đa (hiện 400 triệu).
