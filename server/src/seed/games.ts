/**
 * Nội dung các trò chơi (giai đoạn 5). Sửa trực tiếp file này để thêm câu.
 * {name} được thay bằng tên của người được hỏi tới.
 */

/** Đoán câu trả lời / Ai hiểu ai hơn: người được hỏi trả lời thật, người kia đoán */
export const guessQuestions: { prompt: string; options: string[] }[] = [
  { prompt: '{name} thích ăn gì nhất khi buồn?', options: ['Đồ ngọt', 'Đồ cay', 'Mì gói', 'Không ăn gì cả'] },
  { prompt: 'Buổi hẹn lý tưởng của {name} là?', options: ['Ở nhà xem phim', 'Đi ăn quán mới', 'Đi dạo công viên', 'Đi chơi xa'] },
  { prompt: '{name} sợ điều gì nhất?', options: ['Côn trùng', 'Bóng tối', 'Độ cao', 'Bị bỏ rơi'] },
  { prompt: 'Mùa {name} thích nhất?', options: ['Xuân', 'Hạ', 'Thu', 'Đông'] },
  { prompt: '{name} muốn sống ở đâu nhất?', options: ['Thành phố lớn', 'Gần biển', 'Vùng núi', 'Ở nước ngoài'] },
  { prompt: 'Khi giận, {name} thường…', options: ['Im lặng', 'Nói thẳng ngay', 'Đi ngủ', 'Ăn thật nhiều'] },
  { prompt: '{name} thích được thể hiện tình cảm bằng cách nào nhất?', options: ['Lời nói yêu thương', 'Quà tặng', 'Thời gian bên nhau', 'Cái ôm, cái nắm tay'] },
  { prompt: 'Đồ uống quen thuộc của {name}?', options: ['Trà sữa', 'Cà phê', 'Nước ép / sinh tố', 'Nước lọc'] },
  { prompt: '{name} là người buổi sáng hay cú đêm?', options: ['Dậy sớm', 'Cú đêm', 'Tuỳ hôm', 'Ngủ cả ngày được thì tốt'] },
  { prompt: 'Thể loại phim {name} mê nhất?', options: ['Tình cảm', 'Hài', 'Kinh dị', 'Hành động / viễn tưởng'] },
  { prompt: 'Nếu có một ngày rảnh, {name} sẽ…', options: ['Ngủ nướng', 'Đi chơi', 'Học thêm gì đó', 'Dọn dẹp, sắp xếp'] },
  { prompt: 'Món quà {name} thích nhận nhất?', options: ['Đồ handmade', 'Đồ công nghệ', 'Quần áo, phụ kiện', 'Một chuyến đi'] },
  { prompt: 'Thú cưng trong mơ của {name}?', options: ['Chó', 'Mèo', 'Hamster/thỏ', 'Không nuôi đâu'] },
  { prompt: '{name} thường chụp ảnh gì nhiều nhất?', options: ['Đồ ăn', 'Selfie', 'Phong cảnh', 'Người ấy'] },
  { prompt: 'Khi đi du lịch, {name} quan tâm nhất là…', options: ['Đồ ăn ngon', 'Chỗ ở đẹp', 'Cảnh để chụp ảnh', 'Được nghỉ ngơi'] },
  { prompt: 'Điều {name} nghĩ quan trọng nhất trong tình yêu?', options: ['Tin tưởng', 'Quan tâm', 'Vui vẻ', 'Cùng nhau cố gắng'] },
  { prompt: '{name} thích nhắn tin hay gọi điện hơn?', options: ['Nhắn tin', 'Gọi thoại', 'Gọi video', 'Gặp luôn cho nhanh'] },
  { prompt: 'Món {name} nấu ngon nhất (hoặc muốn học nấu)?', options: ['Món chiên', 'Món canh/súp', 'Bánh ngọt', 'Mì / bún / phở'] },
];

/** Chọn một trong hai */
export const thisOrThat: [string, string][] = [
  ['Biển', 'Núi'], ['Trà sữa', 'Cà phê'], ['Mèo', 'Chó'], ['Sáng sớm', 'Đêm khuya'], ['Xem phim ở rạp', 'Xem phim ở nhà'],
  ['Nhắn tin', 'Gọi điện'], ['Ăn cay', 'Ăn ngọt'], ['Mùa hè', 'Mùa đông'], ['Đi phượt', 'Nghỉ dưỡng'], ['Sách', 'Phim'],
  ['Pizza', 'Bún chả'], ['Mưa', 'Nắng'], ['Hát karaoke', 'Đi xem ca nhạc'], ['Quà bất ngờ', 'Quà mình chọn'], ['Chụp ảnh', 'Được chụp'],
  ['Thành phố', 'Nông thôn'], ['Lẩu', 'Nướng'], ['Đi bộ', 'Đi xe'], ['Nhà cao tầng', 'Nhà vườn'], ['Lên kế hoạch', 'Tuỳ hứng'],
  ['Ngủ nướng', 'Dậy tập thể dục'], ['Màu hồng', 'Màu xanh'], ['Kem', 'Bánh'], ['Ở nhà cuối tuần', 'Ra ngoài cuối tuần'], ['Nói trước', 'Nghe trước'],
  ['Trò chơi điện tử', 'Trò chơi bàn cờ'], ['Cắm trại', 'Khách sạn'], ['Đồ ăn đường phố', 'Nhà hàng'], ['Hoa hồng', 'Hoa hướng dương'], ['Nhạc buồn', 'Nhạc sôi động'],
];

/** Đúng hay sai: mỗi người trả lời cho bản thân, xem hai bạn giống nhau ở đâu */
export const trueFalse: string[] = [
  'Mình tin vào tình yêu sét đánh.', 'Mình thích được bất ngờ hơn là biết trước.', 'Mình ngại nói "anh yêu em/em yêu anh" trước mặt người khác.',
  'Mình nghĩ cặp đôi nên biết mật khẩu điện thoại của nhau.', 'Mình thích đi chơi đông người hơn đi riêng hai đứa.', 'Mình là người dễ ghen.',
  'Mình nhớ rõ ngày đầu tiên hai đứa gặp nhau.', 'Mình thích nhắn tin chúc ngủ ngon mỗi tối.', 'Mình muốn cưới trước 30 tuổi.',
  'Mình nghĩ cãi nhau đôi khi giúp hiểu nhau hơn.', 'Mình thích nấu ăn cho người mình thương.', 'Mình có thể ăn cùng một món cả tuần.',
  'Mình từng khóc khi xem phim.', 'Mình thích kỷ niệm các ngày lễ thật hoành tráng.', 'Mình là người chủ động làm lành trước.',
  'Mình thích đăng ảnh hai đứa lên mạng xã hội.', 'Mình nghĩ tiền bạc nên được bàn bạc rõ ràng.', 'Mình thích có thời gian riêng cho bản thân.',
  'Mình muốn nuôi thú cưng chung.', 'Mình là người hay quên ngày quan trọng.', 'Mình thấy an toàn nhất khi được ôm.',
  'Mình thích những chuyến đi không lên kế hoạch.', 'Mình nghĩ người yêu nên là bạn thân nhất.', 'Mình muốn học một kỹ năng mới cùng nhau.',
];

/** Trắc nghiệm tương đồng */
export const similarityQuiz: { prompt: string; options: string[] }[] = [
  { prompt: 'Ngày nghỉ hoàn hảo bắt đầu bằng…', options: ['Ngủ tới trưa', 'Bữa sáng ngon', 'Tập thể dục', 'Lướt điện thoại'] },
  { prompt: 'Khi có chuyện buồn, bạn muốn người ấy…', options: ['Ôm và im lặng', 'Lắng nghe', 'Đưa ra lời khuyên', 'Kéo đi chơi cho quên'] },
  { prompt: 'Ngôi nhà mơ ước của hai bạn có…', options: ['Ban công nhiều cây', 'Phòng xem phim', 'Bếp thật to', 'Phòng làm việc yên tĩnh'] },
  { prompt: 'Kỳ nghỉ trong mơ?', options: ['Đảo nhiệt đới', 'Châu Âu cổ kính', 'Nhật Bản / Hàn Quốc', 'Đi phượt trong nước'] },
  { prompt: 'Cách tiêu một khoản tiền thưởng bất ngờ?', options: ['Tiết kiệm', 'Đi du lịch', 'Mua món mình thích', 'Chia đôi mỗi thứ một ít'] },
  { prompt: 'Bữa tối lý tưởng?', options: ['Tự nấu ở nhà', 'Quán vỉa hè', 'Nhà hàng sang', 'Gọi đồ về ăn'] },
  { prompt: 'Siêu năng lực bạn muốn có?', options: ['Dịch chuyển tức thời', 'Đọc suy nghĩ', 'Ngừng thời gian', 'Bay'] },
  { prompt: 'Khi cãi nhau, điều cần nhất là…', options: ['Bình tĩnh trước', 'Nói ra ngay', 'Xin lỗi trước', 'Ôm một cái'] },
  { prompt: 'Món tráng miệng yêu thích?', options: ['Kem', 'Chè', 'Bánh ngọt', 'Trái cây'] },
  { prompt: 'Cuối tuần lý tưởng?', options: ['Cafe và sách', 'Đi chợ, nấu ăn', 'Đi chơi xa', 'Ngủ và xem phim'] },
  { prompt: 'Thứ bạn không thể sống thiếu?', options: ['Điện thoại', 'Âm nhạc', 'Đồ ăn ngon', 'Người ấy'] },
  { prompt: 'Phong cách hẹn hò của hai bạn?', options: ['Lãng mạn', 'Phiêu lưu', 'Bình yên', 'Vui nhộn'] },
  { prompt: 'Đám cưới mơ ước?', options: ['Ngoài trời', 'Nhà hàng', 'Nhỏ, ấm cúng', 'Đi du lịch thay đám cưới'] },
  { prompt: 'Khi buồn chán, bạn thường…', options: ['Ăn', 'Ngủ', 'Gọi cho người ấy', 'Xem video'] },
  { prompt: 'Thời điểm đẹp nhất trong ngày?', options: ['Bình minh', 'Buổi trưa', 'Hoàng hôn', 'Nửa đêm'] },
  { prompt: 'Món quà ý nghĩa nhất là…', options: ['Thư tay', 'Một chuyến đi', 'Đồ tự làm', 'Thời gian bên nhau'] },
];

/** Vòng quay câu hỏi: câu hỏi mở, cả hai cùng trả lời rồi xem của nhau */
export const wheelPrompts: string[] = [
  'Kỷ niệm vui nhất của hai đứa là gì?', 'Điều gì ở người ấy làm bạn rung động đầu tiên?', 'Một bài hát làm bạn nhớ đến người ấy?',
  'Nếu được quay lại một ngày bên nhau, bạn chọn ngày nào?', 'Thói quen đáng yêu nhất của người ấy?', 'Món ăn bạn muốn cùng người ấy thử?',
  'Ba từ miêu tả mối quan hệ của hai đứa?', 'Điều bạn muốn cảm ơn người ấy gần đây?', 'Nơi bạn muốn cùng đi trong năm nay?',
  'Một điều nhỏ người ấy làm khiến bạn vui cả ngày?', 'Bạn muốn hai đứa cùng học điều gì?', 'Điều bạn thấy mình đã thay đổi từ khi yêu?',
  'Lần đầu bạn nghĩ "chắc là thương thật rồi" là khi nào?', 'Một ước mơ bạn chưa kể cho người ấy?', 'Biệt danh dễ thương nhất bạn muốn đặt cho người ấy?',
  'Nếu hai đứa là nhân vật phim, đó là phim gì?', 'Điều gì khiến bạn thấy an toàn khi ở cạnh người ấy?', 'Món quà bạn muốn tặng người ấy nhất?',
  'Một điều bạn muốn hai đứa làm tốt hơn?', 'Bạn hình dung hai đứa 5 năm nữa thế nào?', 'Câu nói của người ấy bạn nhớ mãi?',
  'Bạn thích nhất khoảnh khắc nào trong ngày bên nhau?', 'Nếu được tổ chức một buổi hẹn bất ngờ, bạn sẽ làm gì?', 'Điều buồn cười nhất từng xảy ra với hai đứa?',
];

/** Câu hỏi tình huống: chọn cách xử lý, xem hai bạn có giống nhau không */
export const situations: { prompt: string; options: string[] }[] = [
  { prompt: 'Người ấy quên mất ngày kỷ niệm. Bạn sẽ…', options: ['Giận một chút rồi thôi', 'Nhắc nhẹ nhàng', 'Tự tổ chức luôn', 'Không sao cả'] },
  { prompt: 'Hai đứa muốn đi ăn hai món khác nhau. Bạn sẽ…', options: ['Nhường người ấy', 'Oẳn tù tì', 'Tìm chỗ có cả hai', 'Hôm nay món này, mai món kia'] },
  { prompt: 'Người ấy đang rất mệt sau giờ làm. Bạn sẽ…', options: ['Mua đồ ăn mang tới', 'Gọi điện an ủi', 'Để người ấy nghỉ ngơi', 'Rủ đi dạo cho khuây khoả'] },
  { prompt: 'Bạn lỡ nói điều làm người ấy buồn. Bạn sẽ…', options: ['Xin lỗi ngay', 'Viết thư xin lỗi', 'Mua quà làm lành', 'Đợi bình tĩnh rồi nói chuyện'] },
  { prompt: 'Có một khoản tiền chung bất ngờ. Hai bạn nên…', options: ['Đi du lịch', 'Gửi tiết kiệm', 'Mua đồ cho nhà', 'Ăn một bữa thật ngon'] },
  { prompt: 'Người ấy muốn có thời gian riêng cuối tuần này. Bạn sẽ…', options: ['Vui vẻ đồng ý', 'Hỏi lý do', 'Hơi buồn nhưng hiểu', 'Cũng làm việc riêng của mình'] },
  { prompt: 'Bạn bè rủ đi chơi đúng ngày hẹn của hai đứa. Bạn sẽ…', options: ['Từ chối bạn bè', 'Rủ người ấy đi cùng', 'Dời buổi hẹn', 'Hỏi ý người ấy'] },
  { prompt: 'Người ấy có thói quen nhỏ làm bạn khó chịu. Bạn sẽ…', options: ['Nói thẳng nhẹ nhàng', 'Chịu đựng', 'Nói đùa cho người ấy hiểu', 'Cùng tìm cách thay đổi'] },
  { prompt: 'Trời mưa đúng ngày đi chơi. Hai bạn sẽ…', options: ['Ở nhà xem phim', 'Vẫn đi, mặc áo mưa', 'Đi cafe gần nhà', 'Nấu ăn cùng nhau'] },
  { prompt: 'Người ấy nhận được tin vui lớn. Bạn sẽ…', options: ['Tổ chức ăn mừng', 'Tặng quà', 'Ôm thật chặt', 'Đăng lên mạng chúc mừng'] },
  { prompt: 'Hai đứa bất đồng về kế hoạch du lịch. Bạn sẽ…', options: ['Mỗi người chọn một nửa', 'Nghe theo người đi nhiều hơn', 'Bỏ phiếu', 'Chọn nơi thứ ba'] },
  { prompt: 'Người ấy đang buồn mà không nói lý do. Bạn sẽ…', options: ['Hỏi han tới cùng', 'Ở bên, chờ người ấy kể', 'Làm gì đó cho vui', 'Nhắn một lời động viên'] },
];
