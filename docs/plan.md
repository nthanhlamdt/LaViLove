# Kế hoạch app cặp đôi **LaViLove**

## 1. Bối cảnh và những điều đã chốt

Bạn vừa học xong CNTT và muốn làm một app cho **chính bạn và người yêu dùng hằng ngày**: giao diện đẹp, nhiều thử thách và trò chơi giúp hai người gắn kết. Thư mục `D:\love` đang trống, bắt đầu từ con số 0.

Những gì đã chốt qua buổi phỏng vấn:

| Chủ đề | Đã chọn |
|---|---|
| Mục tiêu | Dùng thật cho 2 người, không cần lo hàng nghìn người dùng |
| Thiết bị | **Điện thoại trước**. Web (Next.js) để sau |
| Điện thoại | 1 iPhone + 1 Android |
| Chi phí | **Miễn phí hoàn toàn** |
| Đăng nhập | Email + mật khẩu trước, Google để sau |
| Hai bạn | Ở gần, gặp thường xuyên |
| Phong cách | **Pastel dễ thương** (hồng/tím nhạt, bo tròn, hiệu ứng nảy nhẹ), có chế độ sáng/tối |
| Thứ tự nhóm | Kết nối mỗi ngày → Thử thách → Kho kỷ niệm → Trò chơi → Kế hoạch hẹn hò → Vườn tình yêu → AI |
| Nội dung câu hỏi/thử thách | Soạn sẵn tiếng Việt trước (~100 câu hỏi, ~50 thử thách), AI sinh thêm ở giai đoạn sau |
| Hoàn thành thử thách | **Bắt buộc nộp ảnh**, người kia duyệt |
| Trò chơi | **Lần lượt**, mỗi người chơi lúc rảnh, cả hai xong thì hiện kết quả |
| Sửa/xóa đồ chung | Chỉ người đăng được sửa/xóa |
| Ngắt kết nối | Khóa không gian chung, giữ 30 ngày, ghép lại thì khôi phục, quá hạn thì xóa hẳn |
| Chia việc | Claude viết code, bạn kiểm tra sau mỗi bước |

---

## 2. Công nghệ, giải thích bằng lời đơn giản

App có 3 phần, giống một quán cà phê:

- **App điện thoại** (React Native + Expo) = *quầy phục vụ*: thứ hai bạn nhìn và bấm vào.
- **Máy chủ** (Node.js + Express) = *nhà bếp*: nhận yêu cầu từ app, kiểm tra ai được làm gì, rồi lấy hoặc cất dữ liệu.
- **Cơ sở dữ liệu** (MongoDB Atlas) = *kho*: nơi cất tài khoản, câu trả lời, thử thách, kỷ niệm.

Các dịch vụ phụ:

- **Cloudinary**: kho chứa ảnh và video (database chỉ giữ đường link tới ảnh).
- **Thông báo đẩy**: làm điện thoại người kia rung khi có lời nhắn, kể cả lúc app đang tắt.
- **Socket.IO**: "đường dây nóng" để màn hình người kia đổi ngay lập tức (ví dụ cái ôm ảo bay tới) mà không cần tải lại.
- **JWT**: một "vé vào cửa" app giữ sau khi đăng nhập, để không phải gõ mật khẩu mỗi lần mở app.
- **OpenRouter**: "cổng" gọi AI, một khoá dùng được nhiều model (có loại miễn phí), dùng ở giai đoạn cuối.
- **Render**: nơi máy chủ chạy 24/7 trên mạng.

### Những chỗ điều chỉnh so với danh sách công nghệ bạn chọn (và lý do)

| Bạn chọn | Điều chỉnh | Vì sao |
|---|---|---|
| Next.js (web) | **Để sau** | Đã chọn điện thoại trước. Làm 2 giao diện cùng lúc là gấp đôi công sức |
| Redis (bộ nhớ đệm) | **Bỏ** | Redis giúp app chịu được rất nhiều người dùng. Với 2 người thì không cần, thêm vào chỉ phức tạp thêm |
| Firebase Cloud Messaging | Dùng **Expo Push** (bên dưới vẫn chạy Firebase cho Android) | Chạy được với Expo Go trên iPhone, dễ cài hơn |
| Gemini API | Dùng **OpenRouter** | Một khoá gọi được nhiều model, đổi model chỉ cần sửa .env.local |
| Google OAuth | **Để sau** | Rắc rối khi chạy trong Expo Go |
| React Native Paper + NativeWind | Giữ **NativeWind** là chính, chỉ dùng Paper cho vài thành phần (hộp thoại, ô nhập) | Hai bộ giao diện chồng lên nhau sẽ khó giữ đúng phong cách pastel thống nhất |

### Cách hai chiếc điện thoại chạy app (miễn phí)

- **Android**: cài file APK do dịch vụ EAS Build (gói miễn phí) tạo ra, dùng như app bình thường.
- **iPhone**: không trả 99 USD/năm cho Apple, nên chạy app trong ứng dụng **Expo Go**. Bản mới được đẩy qua **EAS Update**, nên không cần bật laptop.
- Hệ quả: **không làm được widget màn hình chính**. Mọi thư viện phải là loại Expo Go hỗ trợ sẵn.
- Máy chủ miễn phí của Render "ngủ" sau 15 phút không dùng, lần mở đầu tiên phải chờ ~30–50 giây. Cách giảm: dùng dịch vụ miễn phí UptimeRobot "gọi" máy chủ 10 phút một lần.

### Tài khoản miễn phí cần tạo (bạn tự tạo, Claude hướng dẫn từng bước)

GitHub, MongoDB Atlas, Cloudinary, Render, Expo (EAS), Firebase (cho thông báo trên Android), OpenRouter (AI, ở giai đoạn 8).

---

## 3. Các màn hình

Thanh điều hướng dưới cùng có 5 tab: **Nhà · Hôm nay · Thử thách · Kỷ niệm · Chơi**. Bấm ảnh đại diện ở góc để vào Hồ sơ/Cài đặt.

### A. Trước khi vào không gian chung
1. **Chào mừng**: giới thiệu ngắn, nút Đăng ký / Đăng nhập.
2. **Đăng ký**: email, mật khẩu, tên hiển thị.
3. **Đăng nhập** (quên mật khẩu làm ở giai đoạn 9).
4. **Tạo hồ sơ**: ảnh đại diện, ngày sinh.
5. **Ghép đôi**: hai lựa chọn, "Tạo mã" (hiện mã 6 ký tự, hết hạn sau 24 giờ) hoặc "Nhập mã của người ấy".
6. **Thiết lập cặp đôi**: ngày bắt đầu yêu, ảnh đôi, tên gọi của cặp (ví dụ "Cún & Mèo").

### B. Tab Nhà
7. **Trang chủ**: ảnh đôi, "Đã yêu nhau 523 ngày", kỷ niệm sắp tới (100 ngày, tròn năm, sinh nhật), tâm trạng hôm nay của cả hai, cấp độ tình yêu, hoạt động gần đây ("Người ấy vừa trả lời câu hỏi hôm nay").
8. **Ngày kỷ niệm**: danh sách ngày đặc biệt, thêm/sửa, có lặp lại hằng năm.

### C. Tab Hôm nay (Kết nối mỗi ngày)
9. **Câu hỏi hôm nay**: trả lời riêng. Khi người kia chưa trả lời thì hiện "🔒 Người ấy đã trả lời, hãy trả lời để mở". Khi cả hai xong thì hiện song song hai câu trả lời.
10. **Lịch sử câu hỏi**: các câu đã mở, xem theo ngày.
11. **Tâm trạng**: chọn biểu tượng cảm xúc + ghi chú ngắn. Chọn "chia sẻ" hoặc "chỉ mình tôi".
12. **Nhật ký cảm xúc**: lịch tháng tô màu theo tâm trạng.
13. **Gửi lời yêu thương**: lời nhắn nhanh, mẫu chào buổi sáng/tối có sẵn.
14. **Hộp thư bí mật / Thư gửi tương lai**: viết thư, chọn ngày được mở. Trước ngày đó người nhận chỉ thấy phong bì khóa.

### D. Tab Thử thách
15. **Thử thách hôm nay**: một thử thách mỗi ngày, có nhãn loại (quan tâm, thấu hiểu, sáng tạo, hẹn hò, chụp ảnh, nấu ăn, khám phá).
16. **Chi tiết thử thách**: mô tả, nút "Nộp ảnh hoàn thành".
17. **Duyệt thử thách**: người kia xem ảnh và chọn "Duyệt 💖" hoặc "Chưa đạt" kèm lời nhắn.
18. **Chuỗi thử thách 7 ngày / 30 ngày**: danh sách các ngày, mỗi ngày mở thêm một bước.
19. **Điểm & cấp độ**: tổng điểm, thanh cấp độ, lịch sử cộng điểm.
20. **Bộ sưu tập huy hiệu**: huy hiệu đã mở (màu) và chưa mở (xám).

### E. Tab Kỷ niệm
21. **Album chung**: lưới ảnh/video, lọc theo tháng. Ảnh thử thách đã duyệt tự vào đây.
22. **Xem ảnh/video**: thả tim, bình luận. Người đăng thấy thêm nút sửa/xóa.
23. **Dòng thời gian**: các khoảnh khắc xếp theo ngày (kỷ niệm, thử thách xong, thư đã mở).
24. **Thêm khoảnh khắc**: tiêu đề, ngày, ảnh, địa điểm trên bản đồ.
25. **Nhật ký tình yêu**: bài viết dài, cả hai cùng đọc.
26. **Bản đồ**: ghim những nơi đã đi cùng nhau.
27. **Ngày này năm xưa**: nhắc lại kỷ niệm cùng ngày các năm trước (hiện trên trang chủ).

### F. Tab Chơi
28. **Danh sách trò chơi**: Đoán câu trả lời, Ai hiểu ai hơn, Chọn một trong hai, Đúng hay sai, Trắc nghiệm tương đồng, Vòng quay câu hỏi, Câu hỏi tình huống, Thử thách ghi nhớ.
29. **Màn chơi**: trả lời từng câu (mỗi người chơi lúc rảnh).
30. **Kết quả**: hiện khi cả hai xong, ví dụ "Hai bạn giống nhau 80%", ai đoán đúng nhiều hơn.
31. **Lịch sử ván chơi**.

### G. Kế hoạch hẹn hò (vào từ Nhà)
32. **Lịch hẹn chung**: tạo buổi hẹn, nhắc trước.
33. **Danh sách muốn làm**: quán muốn đến, món muốn thử, phim muốn xem, mục tiêu chung. Đánh dấu "đã làm" thì gợi ý tạo khoảnh khắc.
34. **Gợi ý hẹn ngẫu nhiên**: lắc điện thoại hoặc bấm để ra một ý tưởng.
35. **Chuyến du lịch**: ngày đi, việc cần chuẩn bị, địa điểm.

### H. Vườn tình yêu (vào từ Nhà)
36. **Khu vườn**: một cái cây lớn dần theo điểm của cặp đôi, mỗi người tưới mỗi ngày.
37. **Hộp quà mỗi ngày**: mở ra vật phẩm trang trí vườn.
38. **Ôm / hôn ảo**: bấm giữ để gửi. Nếu người kia đang mở app thì có hiệu ứng bay tới ngay, nếu không thì nhận thông báo.
39. **Giao diện mở khóa**: các bộ màu mở theo cấp độ.

### I. Trợ lý AI (giai đoạn cuối)
40. **Hỏi AI**: gợi ý hẹn hò, câu hỏi trò chuyện, thử thách mới theo sở thích. Bấm "Thêm vào danh sách".
41. **Tổng kết tháng/năm**: AI viết đoạn tóm tắt hành trình từ kỷ niệm và câu trả lời.

### J. Hồ sơ & Cài đặt
42. **Hồ sơ**: sửa tên, ảnh, ngày sinh, sở thích.
43. **Cài đặt**: giao diện (sáng/tối/bộ màu), thông báo (bật/tắt từng loại, giờ chào sáng/tối), quyền riêng tư (tâm trạng mặc định chia sẻ hay không), đổi mật khẩu, tải ảnh về máy, ngắt kết nối, xóa tài khoản, đăng xuất.

---

## 4. Dữ liệu cần lưu

Mỗi "bảng" dưới đây là một nhóm thông tin trong MongoDB. Chữ trong ngoặc là tên kỹ thuật sẽ dùng trong code.

**Tài khoản & cặp đôi**
- **Người dùng** (`users`): email, mật khẩu *đã mã hóa* (không ai đọc được, kể cả bạn), tên hiển thị, ảnh đại diện, ngày sinh, sở thích, thuộc cặp đôi nào, mã nhận thông báo của điện thoại, cài đặt cá nhân.
- **Mã ghép đôi** (`pairCodes`): mã 6 ký tự, ai tạo, hết hạn lúc nào, đã dùng chưa.
- **Cặp đôi** (`couples`): 2 thành viên, ngày bắt đầu yêu, ảnh đôi, tên cặp, tổng điểm, cấp độ, trạng thái (*đang kết nối* / *đã ngắt, sẽ xóa vào ngày…*), các bộ giao diện đã mở khóa.
- **Ngày kỷ niệm** (`anniversaries`): tên, ngày, có lặp hằng năm không.
- **Hoạt động** (`activities`): nhật ký ngắn "ai làm gì lúc nào" để hiện trên trang chủ.

**Kết nối mỗi ngày**
- **Ngân hàng câu hỏi** (`questions`): nội dung, chủ đề, nguồn (soạn sẵn / AI / tự thêm).
- **Câu hỏi của ngày** (`dailyQuestions`): cặp đôi, ngày, câu hỏi nào, câu trả lời của từng người kèm giờ trả lời.
- **Tâm trạng** (`moods`): ai, ngày, cảm xúc, ghi chú, chia sẻ hay riêng tư.
- **Lời nhắn** (`messages`): người gửi, loại (yêu thương / chào sáng / chào tối / ôm / hôn), nội dung, đã xem chưa.
- **Thư hẹn giờ** (`letters`): người viết, nội dung, ngày được mở, đã mở chưa.

**Thử thách & phần thưởng**
- **Ngân hàng thử thách** (`challenges`): tiêu đề, mô tả, loại, số điểm.
- **Chuỗi thử thách** (`challengeSeries`): chuỗi 7 hay 30 ngày, gồm những thử thách nào theo thứ tự.
- **Thử thách của cặp** (`coupleChallenges`): cặp đôi, thử thách nào, trạng thái (*đang làm / chờ duyệt / hoàn thành / chưa đạt*), ảnh nộp, ai nộp, ai duyệt, lời nhắn khi chưa đạt.
- **Lịch sử điểm** (`pointLogs`): cộng bao nhiêu, vì sao, lúc nào.
- **Huy hiệu** (`badges`) và **huy hiệu đã mở** (`coupleBadges`): tên, hình, điều kiện mở, ngày mở.

**Kỷ niệm**
- **Ảnh/video** (`media`): link Cloudinary, loại, người đăng, chú thích, ngày chụp, đến từ đâu (album / thử thách), lượt tim, bình luận.
- **Khoảnh khắc** (`memories`): tiêu đề, ngày, mô tả, ảnh kèm theo, địa điểm (tên + tọa độ). Dùng cho dòng thời gian và bản đồ.
- **Nhật ký tình yêu** (`journalEntries`): người viết, tiêu đề, nội dung, ảnh.

**Trò chơi**
- **Ván chơi** (`gameSessions`): loại trò chơi, bộ câu hỏi, câu trả lời của từng người, trạng thái, kết quả.

**Kế hoạch**
- **Buổi hẹn** (`dates`): tiêu đề, thời gian, địa điểm, nhắc trước bao lâu.
- **Danh sách muốn làm** (`wishlistItems`): loại (địa điểm / món ăn / phim / mục tiêu), tên, ghi chú, đã làm chưa.
- **Chuyến đi** (`trips`): tên, ngày đi/về, danh sách việc cần chuẩn bị.

**Vườn & AI**
- **Khu vườn** (`gardens`): giai đoạn của cây, lần tưới cuối của mỗi người, vật phẩm đang trang trí.
- **Vật phẩm** (`items`): định nghĩa vật phẩm, vật phẩm cặp đôi đang sở hữu, lần mở hộp quà cuối.
- **Lượt dùng AI** (`aiUsage`): đếm số lần gọi mỗi ngày, để không vượt hạn mức miễn phí.

**Quy ước chung**
- Mọi giờ giấc tính theo **giờ Việt Nam**. "Ngày mới" bắt đầu lúc 0 giờ.
- Video tối đa **60 giây / 100 MB** (giới hạn gói miễn phí của Cloudinary).

---

## 5. Ai được làm gì

Có 3 loại người:
- **Khách**: chưa đăng nhập.
- **Người dùng lẻ**: đã đăng nhập nhưng chưa ghép đôi.
- **Thành viên cặp đôi**: một trong hai người của cặp.

Ngoài ra có bạn, với vai trò **người quản lý nội dung**: ngân hàng câu hỏi/thử thách/huy hiệu được sửa qua file dữ liệu mẫu trong code, không cần màn hình quản trị.

| Hành động | Khách | Người dùng lẻ | Thành viên cặp đôi |
|---|---|---|---|
| Đăng ký, đăng nhập | ✅ | — | — |
| Sửa hồ sơ của mình | ❌ | ✅ | ✅ |
| Tạo mã / nhập mã ghép đôi | ❌ | ✅ | ❌ (đã có cặp) |
| Xem mọi thứ trong không gian chung | ❌ | ❌ | ✅ chỉ của cặp mình |
| Trả lời câu hỏi hôm nay | ❌ | ❌ | ✅ (chỉ sửa được trước khi người kia trả lời) |
| Xem câu trả lời của người kia | ❌ | ❌ | ✅ chỉ sau khi chính mình đã trả lời |
| Xem tâm trạng/nhật ký "riêng tư" của người kia | ❌ | ❌ | ❌ |
| Đăng ảnh, khoảnh khắc, nhật ký | ❌ | ❌ | ✅ |
| Sửa/xóa ảnh, khoảnh khắc, nhật ký | ❌ | ❌ | ✅ **chỉ đồ mình đăng** |
| Thả tim, bình luận | ❌ | ❌ | ✅ |
| Nộp ảnh hoàn thành thử thách | ❌ | ❌ | ✅ |
| Duyệt thử thách | ❌ | ❌ | ✅ **chỉ khi người kia nộp**, không tự duyệt bài của mình |
| Đọc thư hẹn giờ | ❌ | ❌ | ✅ người nhận, **từ ngày được mở** |
| Ngắt kết nối | ❌ | ❌ | ✅ một người bấm là đủ. Không gian bị khóa, giữ 30 ngày |
| Xóa tài khoản | ❌ | ✅ | ✅ (tự ngắt kết nối trước) |

**Nguyên tắc an toàn**: máy chủ kiểm tra *mọi* yêu cầu: người này đã đăng nhập chưa, có thuộc cặp đôi này không, có phải người đăng không. App chỉ ẩn nút đi là chưa đủ. Khóa bí mật của Cloudinary và OpenRouter chỉ nằm trên máy chủ, không bao giờ nằm trong app.

---

## 6. Thứ tự làm, từng bước nhỏ

Mỗi bước kết thúc bằng một việc **bạn tự kiểm tra được trên điện thoại hoặc trình duyệt**. Bước trước đạt rồi mới sang bước sau.

### Giai đoạn 0: Chuẩn bị
| # | Việc | Kiểm tra bằng cách |
|---|---|---|
| 0.1 | Cài Node.js, Git, VS Code. Tạo thư mục `mobile/`, `server/`, `docs/`, bật Git | Gõ `node -v` thấy số phiên bản |
| 0.2 | Tạo app Expo trống | Mở bằng Expo Go trên **cả iPhone và Android** thấy chữ "Xin chào" |
| 0.3 | Tạo máy chủ Express trống có trang `/health`, đưa lên Render | Mở link Render trên trình duyệt thấy `ok` |
| 0.4 | Tạo MongoDB Atlas, nối máy chủ vào | `/health` báo "database: đã kết nối" |
| 0.5 | **Thử rủi ro sớm**: đẩy bản app qua EAS Update, build APK Android | Tắt laptop: iPhone vẫn mở được app trong Expo Go, Android cài được APK |

### Giai đoạn 1: Nền tảng (tài khoản, ghép đôi, trang chủ)
| # | Việc | Kiểm tra bằng cách |
|---|---|---|
| 1.1 | Bộ giao diện pastel: màu, chữ, nút, thẻ, sáng/tối, thanh 5 tab | Màn hình "Bảng mẫu" hiện đủ thành phần. Đổi sáng/tối thì đổi màu |
| 1.2 | Đăng ký, đăng nhập, đăng xuất | Đăng ký → tắt hẳn app → mở lại vẫn đăng nhập. Sai mật khẩu thì báo lỗi tiếng Việt |
| 1.3 | Hồ sơ + tải ảnh đại diện lên Cloudinary | Đổi ảnh, đăng nhập trên máy khác thấy ảnh mới |
| 1.4 | Ghép đôi bằng mã | Máy A tạo mã, máy B nhập → cả hai thấy tên nhau. Tài khoản thứ ba nhập mã cũ thì bị từ chối |
| 1.5 | Thiết lập cặp đôi (ngày yêu, ảnh đôi, tên cặp) | Hai máy thấy cùng một thông tin |
| 1.6 | Trang chủ: đếm ngày, kỷ niệm sắp tới, ngày kỷ niệm | Đổi ngày bắt đầu yêu thì số ngày đổi đúng. Thêm sinh nhật thì hiện "còn X ngày" |

### Giai đoạn 2: Kết nối mỗi ngày
| # | Việc | Kiểm tra bằng cách |
|---|---|---|
| 2.1 | Soạn và nạp ~100 câu hỏi tiếng Việt | Đếm được 100 câu trong database |
| 2.2 | Câu hỏi hôm nay: trả lời riêng, mở cùng nhau | A trả lời → B thấy "🔒". B trả lời → cả hai thấy hai câu trả lời. Sang ngày mới có câu khác |
| 2.3 | Lịch sử câu hỏi | Xem lại được câu của hôm qua |
| 2.4 | Tâm trạng + nhật ký cảm xúc (chia sẻ/riêng tư) | Chọn "chia sẻ" thì trang chủ người kia thấy. Chọn "riêng tư" thì người kia không thấy |
| 2.5 | Lời yêu thương, chào sáng/tối | B thấy lời nhắn của A trên trang chủ |
| 2.6 | Thông báo đẩy | Tắt app trên máy B, A gửi lời nhắn → máy B rung |
| 2.7 | Thư hẹn giờ | Đặt ngày mở là ngày mai: hôm nay B chỉ thấy phong bì khóa. *(Khi kiểm tra có thể đặt mở sau 2 phút)* |
| 2.8 | Hoạt động gần đây trên trang chủ | Mỗi việc ở trên hiện thành một dòng trên trang chủ người kia |

**🎯 Mốc 1: hai bạn dùng thật 1 tuần**, ghi lại lỗi và mong muốn trước khi làm tiếp.

### Giai đoạn 3: Thử thách & điểm
| # | Việc | Kiểm tra bằng cách |
|---|---|---|
| 3.1 | Soạn ~50 thử thách có nhãn loại | Thấy đủ 7 loại trong database |
| 3.2 | Thử thách hôm nay → nộp ảnh → người kia duyệt/chưa đạt | A nộp ảnh → B nhận thông báo → B duyệt → trạng thái "Hoàn thành". A không tự duyệt được bài của mình |
| 3.3 | Điểm + cấp độ tình yêu | Duyệt xong được cộng điểm, thanh cấp độ nhích lên. Trả lời câu hỏi hôm nay cũng được điểm |
| 3.4 | Chuỗi 7 ngày, 30 ngày | Bắt đầu chuỗi: hôm nay mở bước 1, ngày mai mở bước 2 |
| 3.5 | Huy hiệu | Hoàn thành thử thách đầu tiên → hiện huy hiệu "Bước đầu tiên" kèm hiệu ứng |

### Giai đoạn 4: Kho kỷ niệm
| # | Việc | Kiểm tra bằng cách |
|---|---|---|
| 4.1 | Album ảnh chung (tải lên, xem, tim, bình luận) | Ảnh thử thách đã duyệt tự có trong album. B không thấy nút xóa trên ảnh của A |
| 4.2 | Video ≤ 60 giây | Tải video 30 giây lên, xem được trên máy kia. Video 2 phút thì báo lỗi rõ ràng |
| 4.3 | Khoảnh khắc + dòng thời gian | Thêm khoảnh khắc ngày cũ → nằm đúng vị trí trên dòng thời gian |
| 4.4 | Nhật ký tình yêu | Viết bài, người kia đọc được |
| 4.5 | Bản đồ nơi đã đi | Khoảnh khắc có địa điểm hiện thành ghim trên bản đồ |
| 4.6 | Ngày này năm xưa | Tạo khoảnh khắc ngày này năm ngoái → trang chủ nhắc lại |

### Giai đoạn 5: Trò chơi (chơi lần lượt)
| # | Việc | Kiểm tra bằng cách |
|---|---|---|
| 5.1 | Khung chung cho mọi trò: tạo ván, mỗi người trả lời, có kết quả khi cả hai xong | A chơi xong thì B nhận thông báo "đến lượt bạn". B xong thì cả hai thấy kết quả |
| 5.2 | Đoán câu trả lời của nhau / Ai hiểu ai hơn | Kết quả ghi rõ ai đoán đúng bao nhiêu câu |
| 5.3 | Chọn một trong hai, Đúng hay sai | Hiện các câu hai bạn chọn giống nhau |
| 5.4 | Trắc nghiệm tương đồng | Hiện "%" giống nhau |
| 5.5 | Vòng quay câu hỏi + câu hỏi tình huống | Vòng quay có hiệu ứng, dừng ở một câu ngẫu nhiên |
| 5.6 | Thử thách ghi nhớ (hỏi lại câu trả lời cũ của người kia) | Câu hỏi lấy đúng từ lịch sử câu hỏi mỗi ngày |

### Giai đoạn 6: Kế hoạch hẹn hò
| # | Việc | Kiểm tra bằng cách |
|---|---|---|
| 6.1 | Lịch hẹn chung + nhắc | Tạo buổi hẹn nhắc trước 1 giờ → cả hai nhận thông báo đúng giờ |
| 6.2 | Danh sách muốn làm (quán, món, phim, mục tiêu) | Đánh dấu "đã làm" → app gợi ý tạo khoảnh khắc |
| 6.3 | Gợi ý hẹn ngẫu nhiên | Bấm nhiều lần ra các ý tưởng khác nhau |
| 6.4 | Chuyến du lịch | Tạo chuyến đi có danh sách việc, cả hai cùng tích được |

### Giai đoạn 7: Vườn tình yêu
| # | Việc | Kiểm tra bằng cách |
|---|---|---|
| 7.1 | Cây lớn theo điểm, tưới mỗi ngày | Đủ điểm thì cây lên giai đoạn mới. Mỗi người chỉ tưới 1 lần/ngày |
| 7.2 | Hộp quà mỗi ngày → vật phẩm | Mở 1 lần/ngày, vật phẩm đặt được vào vườn |
| 7.3 | Ôm/hôn ảo (Socket.IO) | Cả hai đang mở app: A gửi → hiệu ứng hiện ngay trên máy B. B tắt app thì nhận thông báo |
| 7.4 | Mở khóa bộ giao diện theo cấp độ | Lên cấp → bộ màu mới dùng được trong Cài đặt |

### Giai đoạn 8: AI (OpenRouter)
| # | Việc | Kiểm tra bằng cách |
|---|---|---|
| 8.1 | Máy chủ gọi AI qua OpenRouter, giới hạn số lần/ngày | Gọi quá giới hạn thì báo "Hôm nay hết lượt, mai quay lại nhé" |
| 8.2 | AI gợi ý câu hỏi/thử thách theo sở thích | Bấm "Thêm" → câu mới xuất hiện trong ngân hàng của cặp |
| 8.3 | AI ý tưởng hẹn hò | Gợi ý có liên quan đến sở thích đã nhập trong hồ sơ |
| 8.4 | AI tổng kết tháng | Đoạn tóm tắt nhắc đúng vài kỷ niệm có thật trong tháng |

### Giai đoạn 9: Cài đặt & hoàn thiện
| # | Việc | Kiểm tra bằng cách |
|---|---|---|
| 9.1 | Cài đặt thông báo (bật/tắt từng loại, giờ chào) | Tắt "lời nhắn" thì không nhận thông báo lời nhắn nữa |
| 9.2 | Đổi mật khẩu, quên mật khẩu (gửi email bằng dịch vụ miễn phí) | Đặt lại mật khẩu qua email thành công |
| 9.3 | Tải ảnh về máy | Lưu một ảnh album vào thư viện ảnh điện thoại |
| 9.4 | Ngắt kết nối (giữ 30 ngày) + ghép lại | Ngắt → không gian bị khóa. Ghép lại bằng mã mới → dữ liệu cũ trở lại |
| 9.5 | Xóa tài khoản | Đăng nhập lại bằng email đó thì báo không tồn tại |

---

## 7. Để sau (chưa làm trong kế hoạch này)

- Web Next.js (có thể giúp iPhone dùng thay Expo Go).
- Đăng nhập Google.
- Widget màn hình chính (cần tài khoản Apple 99 USD/năm).
- Video tổng kết hành trình tự động.
- Nhóm **Khám phá & thấu hiểu** (trắc nghiệm tính cách, ngôn ngữ yêu thương, câu hỏi tuổi thơ/ước mơ). Một phần có thể đưa vào ngân hàng câu hỏi mỗi ngày.
- Đồng hồ đếm ngược ngày gặp (hai bạn ở gần nên chưa cần).
- Trò chơi cùng online theo thời gian thực.
- Redis.

## 8. Rủi ro đã biết

- **iPhone qua Expo Go**: nếu bước 0.5 thất bại (EAS Update không mở được trên Expo Go), phương án dự phòng là làm bản web cho iPhone dùng tạm.
- **Máy chủ ngủ**: lần mở đầu chậm. Giảm bằng UptimeRobot.
- **Hạn mức miễn phí**: Cloudinary ~25 GB, Atlas 512 MB, model miễn phí của OpenRouter có giới hạn lượt/ngày và có thể bị gỡ (đổi model trong .env.local). Với 2 người là đủ dùng lâu, nhưng nên nén ảnh trước khi tải lên.
- **Phạm vi lớn**: 9 giai đoạn. Sau mốc 1, nên xem lại thứ tự theo những gì hai bạn thực sự thích dùng.
