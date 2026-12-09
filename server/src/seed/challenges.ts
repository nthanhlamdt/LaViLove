/**
 * Ngân hàng thử thách soạn sẵn (bước 3.1), chuỗi 7/30 ngày (bước 3.4) và huy hiệu (bước 3.5).
 * Mọi thử thách đều cần nộp ảnh, nên mô tả luôn nói rõ chụp gì.
 * Sửa file này rồi chạy `npm run seed` (hoặc khởi động lại máy chủ). Tiêu đề là "khoá": đổi tiêu đề sẽ tạo thử thách mới.
 */
export type ChallengeCategory = 'care' | 'understanding' | 'creative' | 'date' | 'photo' | 'cooking' | 'explore';
export type ChallengeMode = 'together' | 'solo' | 'any';
export type SeedChallenge = { title: string; description: string; category: ChallengeCategory; points: number; mode?: ChallengeMode };

const C = (category: ChallengeCategory, points: number, list: [string, string][], mode: ChallengeMode = 'any'): SeedChallenge[] =>
  list.map(([title, description]) => ({ title, description, category, points, mode }));

/**
 * Thử thách CHUNG: hai người cùng làm, MỖI NGƯỜI nộp một ảnh phần của mình.
 * Chỉ hoàn thành khi cả hai đã nộp, nên không ai "làm hộ" được.
 */
const togetherChallenges: SeedChallenge[] = [
  ...C('photo', 30, [
    ['Ảnh gương đôi', 'Mỗi người chụp một tấm selfie qua gương ở cùng một nơi, cùng tạo một dáng giống nhau.'],
    ['Hai góc nhìn', 'Đi cùng nhau tới một chỗ, mỗi người chụp đúng một thứ người kia không để ý.'],
    ['Màu của ngày hôm nay', 'Cùng chọn một màu lúc sáng. Mỗi người chụp một đồ vật có màu đó trong ngày.'],
    ['Bầu trời của nhau', 'Cùng chụp bầu trời ở chỗ mình đang đứng vào đúng 6 giờ chiều.'],
  ], 'together'),
  ...C('cooking', 35, [
    ['Bếp hai người', 'Cùng nấu một món: một người lo nguyên liệu, một người đứng bếp. Mỗi người chụp phần việc của mình.'],
    ['Đổi vai pha chế', 'Mỗi người pha một ly đồ uống theo khẩu vị của người kia. Chụp ly mình pha.'],
  ], 'together'),
  ...C('understanding', 30, [
    ['Ba điều chưa kể', 'Mỗi người viết ra 3 điều chưa từng kể cho người kia, rồi đọc cho nhau nghe. Chụp tờ giấy của mình.'],
    ['Bản đồ ước mơ', 'Mỗi người vẽ 3 nơi muốn cùng đến trong 5 năm tới. Chụp bản vẽ của mình rồi so với nhau.'],
    ['Thư tay mười dòng', 'Mỗi người viết cho người kia một lá thư tay đúng 10 dòng. Chụp phong bì (giữ bí mật nội dung).'],
    ['Câu hỏi đảo vai', 'Mỗi người trả lời câu "Nếu là người ấy, mình sẽ muốn được yêu thế nào?". Chụp câu trả lời viết tay.'],
  ], 'together'),
  ...C('creative', 35, [
    ['Nửa trái tim', 'Mỗi người vẽ một nửa trái tim trên giấy riêng, rồi ghép lại. Chụp nửa của mình.'],
    ['Bài hát hai câu', 'Mỗi người viết 2 câu hát cho bài hát chung của hai đứa. Chụp lời mình viết.'],
    ['Món quà dưới 30 nghìn', 'Mỗi người tìm một món quà nhỏ dưới 30.000đ cho người kia. Chụp món quà trước khi tặng.'],
  ], 'together'),
  ...C('explore', 35, [
    ['Hai con đường', 'Cùng xuất phát và hẹn gặp ở một quán, mỗi người đi một đường khác. Chụp thứ thú vị nhất mình thấy trên đường.'],
    ['Săn đồ màu hồng', 'Đi dạo cùng nhau, ai tìm được thứ màu hồng dễ thương nhất thì thắng. Mỗi người chụp món mình tìm được.'],
  ], 'together'),
  ...C('care', 30, [
    ['Ngày không điện thoại', 'Cùng cất điện thoại 1 tiếng khi ở bên nhau. Mỗi người chụp điện thoại của mình đang "nghỉ ngơi".'],
    ['Đổi việc nhà', 'Mỗi người làm một việc nhà người kia hay phải làm. Chụp lúc mình làm xong.'],
  ], 'together'),
];

/**
 * Thử thách RIÊNG: mỗi người nhận một thử thách khác nhau trong ngày, tự làm để dành cho người kia.
 * Người kia là người duyệt.
 */
const soloChallenges: SeedChallenge[] = [
  ...C('care', 20, [
    ['Ghi chú bất ngờ', 'Giấu một mảnh giấy nhắn dễ thương ở chỗ người ấy sẽ thấy trong ngày. Chụp mảnh giấy ở chỗ giấu.'],
    ['Món ăn vặt đúng gu', 'Mua một món ăn vặt người ấy thích mà không cần được nhắc. Chụp món đó.'],
    ['Lời chúc ngủ ngon viết tay', 'Viết tay một lời chúc ngủ ngon rồi gửi ảnh cho người ấy trước 11 giờ đêm.'],
    ['Sạc đầy pin', 'Lén sạc đầy điện thoại hoặc bình nước cho người ấy. Chụp lúc đang sạc/rót.'],
    ['Đặt lịch nhắc', 'Đặt sẵn một lời nhắc dễ thương trên điện thoại cho việc quan trọng của người ấy. Chụp màn hình lời nhắc.'],
    ['Mua hoa ven đường', 'Mua một bông hoa nhỏ (hoặc hái hoa dại) tặng người ấy. Chụp bông hoa.'],
  ], 'solo'),
  ...C('creative', 25, [
    ['Ảnh chế tình yêu', 'Làm một ảnh chế vui về hai đứa (không làm người ấy buồn nhé). Chụp màn hình ảnh chế.'],
    ['Vẽ người ấy bằng 10 nét', 'Vẽ người ấy chỉ bằng đúng 10 nét bút. Chụp bức vẽ.'],
    ['Bìa album tưởng tượng', 'Thiết kế bìa một album nhạc mang tên hai đứa. Chụp bìa.'],
    ['Thơ con cóc', 'Viết một bài thơ vui 4 câu về thói quen đáng yêu của người ấy. Chụp bài thơ.'],
  ], 'solo'),
  ...C('understanding', 20, [
    ['Danh sách 5 điều', 'Viết 5 điều nhỏ người ấy làm khiến bạn thấy được yêu. Chụp danh sách.'],
    ['Đoán tâm trạng', 'Đoán xem hôm nay người ấy cần gì nhất và làm điều đó. Chụp điều bạn đã làm.'],
    ['Lời xin lỗi còn nợ', 'Viết một lời xin lỗi cho chuyện nhỏ còn để trong lòng. Chụp tờ giấy.'],
  ], 'solo'),
  ...C('photo', 20, [
    ['Ảnh lén dễ thương', 'Chụp một tấm ảnh lén người ấy thật đáng yêu (người ấy được quyền duyệt!).'],
    ['Thứ làm mình nhớ người ấy', 'Chụp một thứ trên đường hôm nay làm bạn nhớ tới người ấy.'],
  ], 'solo'),
  ...C('cooking', 25, [
    ['Hộp cơm yêu thương', 'Chuẩn bị một hộp cơm hoặc một phần ăn nhẹ cho người ấy. Chụp phần ăn.'],
  ], 'solo'),
];

export const seedChallenges: SeedChallenge[] = [
  ...togetherChallenges,
  ...soloChallenges,
  ...C('care', 15, [
    ['Bữa sáng bất ngờ', 'Chuẩn bị hoặc mua bữa sáng mang đến cho người ấy. Chụp ảnh bữa sáng trước khi trao nhé.'],
    ['Mảnh giấy yêu thương', 'Viết một mảnh giấy nhắn ngọt ngào rồi giấu ở chỗ người ấy sẽ thấy. Chụp ảnh mảnh giấy.'],
    ['Massage 10 phút', 'Bóp vai hoặc massage tay cho người ấy 10 phút. Chụp một tấm ảnh lúc thư giãn.'],
    ['Ly nước đúng gu', 'Pha hoặc mua đúng loại đồ uống người ấy thích nhất. Chụp ảnh ly nước.'],
    ['Dọn dẹp giúp nhau', 'Cùng dọn một góc phòng, bàn học hoặc bàn làm việc của một trong hai người. Chụp ảnh "sau khi dọn".'],
    ['Lời khen thật lòng', 'Viết ra 5 điều bạn thích ở người ấy lên giấy và đưa tận tay. Chụp ảnh tờ giấy.'],
    ['Chăm sóc khi mệt', 'Chuẩn bị một "bộ cứu trợ" nhỏ (kẹo, khăn, dầu gió...) cho ngày người ấy mệt. Chụp ảnh bộ cứu trợ.'],
  ]),
  ...C('understanding', 20, [
    ['Ba câu hỏi sâu', 'Ngồi cùng nhau, mỗi người hỏi người kia 3 câu chưa từng hỏi. Chụp ảnh hai bạn lúc trò chuyện.'],
    ['Bản đồ tuổi thơ', 'Kể cho nhau nghe về nơi mình lớn lên, vẽ lại sơ đồ ngôi nhà hồi nhỏ. Chụp ảnh bản vẽ.'],
    ['Danh sách biết ơn', 'Mỗi người viết 3 điều biết ơn người kia trong tháng này, rồi đổi giấy cho nhau đọc. Chụp ảnh hai tờ giấy.'],
    ['Ngôn ngữ yêu thương', 'Cùng tìm hiểu 5 ngôn ngữ tình yêu, đoán ngôn ngữ của nhau rồi kiểm tra. Chụp ảnh kết quả ghi lại.'],
    ['Ảnh cũ kể chuyện', 'Mỗi người tìm một tấm ảnh hồi nhỏ và kể câu chuyện đằng sau nó. Chụp hai tấm ảnh cũ đặt cạnh nhau.'],
    ['Nghe trọn bài hát', 'Mỗi người chọn một bài hát có ý nghĩa với mình, cùng nghe và kể vì sao. Chụp ảnh lúc đang nghe.'],
    ['Thư cho một năm sau', 'Cùng viết chung một lá thư gửi hai bạn của một năm sau. Chụp ảnh lá thư (đừng chụp rõ nội dung nếu muốn giữ bí mật).'],
  ]),
  ...C('creative', 25, [
    ['Vẽ chân dung nhau', 'Ngồi đối diện và vẽ chân dung người kia trong 10 phút, xấu cũng được! Chụp hai bức vẽ cạnh nhau.'],
    ['Thiệp tự làm', 'Tự làm một tấm thiệp tặng người ấy, không mua sẵn. Chụp ảnh tấm thiệp.'],
    ['Bài thơ bốn câu', 'Viết một bài thơ bốn câu về người ấy. Chụp ảnh bài thơ viết tay.'],
    ['Logo cặp đôi', 'Cùng thiết kế một logo hoặc biểu tượng cho cặp đôi mình. Chụp ảnh bản vẽ logo.'],
    ['Playlist chung', 'Cùng tạo một playlist 10 bài dành cho hai đứa và đặt tên thật dễ thương. Chụp màn hình playlist.'],
    ['Origami tình yêu', 'Gấp một trái tim hoặc con hạc giấy tặng nhau. Chụp ảnh tác phẩm.'],
    ['Truyện tranh mini', 'Vẽ một truyện tranh 4 khung kể lại một kỷ niệm vui của hai đứa. Chụp ảnh truyện tranh.'],
  ]),
  ...C('date', 30, [
    ['Hẹn hò không điện thoại', 'Đi cà phê hoặc đi dạo 1 tiếng, cả hai cất điện thoại đi. Chụp một tấm ảnh trước khi cất máy.'],
    ['Picnic mini', 'Mang đồ ăn vặt và một tấm thảm ra công viên ngồi chơi. Chụp ảnh buổi picnic.'],
    ['Xem phim tại gia', 'Tự dựng "rạp phim" ở nhà: bắp rang, chăn, tắt đèn. Chụp ảnh góc rạp phim.'],
    ['Đi dạo ngắm hoàng hôn', 'Cùng nhau ngắm hoàng hôn ở một chỗ đẹp. Chụp ảnh hai bạn với hoàng hôn.'],
    ['Quay lại nơi đầu tiên', 'Quay lại chỗ hai bạn hẹn hò lần đầu (hoặc gần giống nhất). Chụp ảnh ở đó.'],
    ['Hẹn hò kiểu học sinh', 'Ăn quà vặt cổng trường, uống trà sữa, chơi trò ngày xưa. Chụp ảnh món quà vặt.'],
    ['Đổi vai lên kế hoạch', 'Người ít khi lên kế hoạch sẽ tự lên lịch cả buổi hẹn hôm nay. Chụp ảnh khoảnh khắc đẹp nhất buổi hẹn.'],
  ]),
  ...C('photo', 20, [
    ['Ảnh đôi tạo dáng', 'Chụp một tấm ảnh đôi bắt chước một bức ảnh nổi tiếng hoặc poster phim.'],
    ['Bàn tay đan nhau', 'Chụp ảnh hai bàn tay đan vào nhau ở một khung cảnh đẹp.'],
    ['Biểu cảm hài hước', 'Cùng làm mặt xấu nhất có thể và chụp một tấm selfie.'],
    ['Màu áo đôi', 'Mặc đồ cùng màu hoặc đồ đôi rồi chụp một tấm ảnh toàn thân.'],
    ['Bóng đổ trái tim', 'Dùng tay hoặc bóng đổ tạo hình trái tim và chụp lại.'],
    ['Một ngày qua ống kính', 'Mỗi người chụp 3 tấm về ngày của mình, ghép thành một ảnh. Nộp tấm ảnh ghép.'],
    ['Tái hiện ảnh cũ', 'Tìm một tấm ảnh chụp chung ngày xưa và chụp lại đúng tư thế đó.'],
  ]),
  ...C('cooking', 30, [
    ['Nấu món đầu tiên', 'Cùng nấu một món mà cả hai chưa từng nấu. Chụp ảnh thành phẩm.'],
    ['Món quê nhà', 'Người này nấu món đặc trưng quê mình cho người kia ăn. Chụp ảnh món ăn.'],
    ['Làm bánh cùng nhau', 'Làm bánh (bánh flan, bánh quy, pancake...) cùng nhau. Chụp ảnh bánh ra lò.'],
    ['Trang trí đĩa ăn', 'Trang trí một đĩa ăn thật đẹp như nhà hàng. Chụp ảnh đĩa ăn.'],
    ['Pha chế đồ uống', 'Cùng pha chế một loại đồ uống mới và đặt tên cho nó. Chụp ảnh hai ly đồ uống.'],
    ['Bữa tối nến', 'Chuẩn bị bữa tối có nến, dù chỉ là mì gói cũng được. Chụp ảnh bàn ăn.'],
    ['Đi chợ chung', 'Cùng đi chợ hoặc siêu thị với ngân sách 100 nghìn và nấu một bữa. Chụp ảnh giỏ đồ.'],
  ]),
  ...C('explore', 35, [
    ['Quán chưa từng tới', 'Thử một quán ăn hoặc quán cà phê cả hai chưa từng đến. Chụp ảnh ở quán.'],
    ['Đi bộ khám phá', 'Đi bộ một con đường chưa từng đi gần nhà. Chụp ảnh điều thú vị nhất bạn thấy.'],
    ['Bảo tàng hoặc triển lãm', 'Ghé một bảo tàng, triển lãm hoặc thư viện. Chụp ảnh hai bạn ở đó.'],
    ['Món ăn lạ', 'Thử một món ăn lạ mà một trong hai chưa từng ăn. Chụp ảnh món ăn và biểu cảm.'],
    ['Chuyến đi trong ngày', 'Đi một chuyến ngắn trong ngày tới một nơi gần thành phố. Chụp ảnh ở nơi đó.'],
    ['Học một điều mới', 'Cùng học một kỹ năng mới (nhảy, chơi đàn, cờ...) trong 30 phút. Chụp ảnh lúc học.'],
    ['Bình minh', 'Dậy sớm cùng ngắm bình minh. Chụp ảnh bầu trời lúc mặt trời mọc.'],
  ]),
];

/** Chuỗi thử thách: liệt kê theo tiêu đề thử thách, đúng thứ tự từng ngày */
export type SeedSeries = { title: string; description: string; lengthDays: 7 | 30; bonusPoints: number; steps: string[] };

export const seedSeries: SeedSeries[] = [
  {
    title: '7 ngày hâm nóng tình yêu',
    description: 'Mỗi ngày một việc nhỏ để hai bạn gần nhau hơn.',
    lengthDays: 7,
    bonusPoints: 100,
    steps: [
      'Mảnh giấy yêu thương', 'Ba câu hỏi sâu', 'Bàn tay đan nhau', 'Ly nước đúng gu',
      'Hẹn hò không điện thoại', 'Danh sách biết ơn', 'Bữa tối nến',
    ],
  },
  {
    title: '30 ngày yêu thương',
    description: 'Một tháng thử thách đủ màu: quan tâm, sáng tạo, hẹn hò, nấu ăn và khám phá.',
    lengthDays: 30,
    bonusPoints: 500,
    steps: [
      'Bữa sáng bất ngờ', 'Ba câu hỏi sâu', 'Vẽ chân dung nhau', 'Picnic mini', 'Ảnh đôi tạo dáng',
      'Nấu món đầu tiên', 'Quán chưa từng tới', 'Mảnh giấy yêu thương', 'Bản đồ tuổi thơ', 'Thiệp tự làm',
      'Xem phim tại gia', 'Bàn tay đan nhau', 'Món quê nhà', 'Đi bộ khám phá', 'Massage 10 phút',
      'Danh sách biết ơn', 'Bài thơ bốn câu', 'Đi dạo ngắm hoàng hôn', 'Biểu cảm hài hước', 'Làm bánh cùng nhau',
      'Bảo tàng hoặc triển lãm', 'Ly nước đúng gu', 'Ảnh cũ kể chuyện', 'Playlist chung', 'Hẹn hò kiểu học sinh',
      'Màu áo đôi', 'Pha chế đồ uống', 'Món ăn lạ', 'Lời khen thật lòng', 'Quay lại nơi đầu tiên',
    ],
  },
];

/** Huy hiệu và điều kiện mở */
export type BadgeCondition =
  | 'challenges_completed' // số thử thách đã hoàn thành
  | 'daily_revealed' // số ngày cả hai cùng trả lời câu hỏi
  | 'series_completed' // số chuỗi đã hoàn thành
  | 'level' // đạt cấp độ
  | 'streak' // chuỗi đồng lòng dài nhất
  | 'together_completed' // số thử thách chung đã hoàn thành
  | 'team_days'; // số ngày cả hai cùng xong nhiệm vụ

export type SeedBadge = { key: string; title: string; description: string; emoji: string; condition: { type: BadgeCondition; count: number } };

export const seedBadges: SeedBadge[] = [
  { key: 'first-challenge', title: 'Bước đầu tiên', description: 'Hoàn thành thử thách đầu tiên', emoji: '👣', condition: { type: 'challenges_completed', count: 1 } },
  { key: 'challenges-10', title: 'Cặp đôi chăm chỉ', description: 'Hoàn thành 10 thử thách', emoji: '🏅', condition: { type: 'challenges_completed', count: 10 } },
  { key: 'challenges-30', title: 'Siêu cặp đôi', description: 'Hoàn thành 30 thử thách', emoji: '🏆', condition: { type: 'challenges_completed', count: 30 } },
  { key: 'daily-7', title: 'Hiểu nhau hơn', description: '7 ngày cùng trả lời câu hỏi', emoji: '💬', condition: { type: 'daily_revealed', count: 7 } },
  { key: 'daily-30', title: 'Tri kỷ', description: '30 ngày cùng trả lời câu hỏi', emoji: '💞', condition: { type: 'daily_revealed', count: 30 } },
  { key: 'series-1', title: 'Về đích', description: 'Hoàn thành một chuỗi thử thách', emoji: '🎯', condition: { type: 'series_completed', count: 1 } },
  { key: 'level-3', title: 'Tình yêu lớn dần', description: 'Đạt cấp độ 3', emoji: '🌱', condition: { type: 'level', count: 3 } },
  { key: 'level-5', title: 'Tình yêu nở hoa', description: 'Đạt cấp độ 5', emoji: '🌸', condition: { type: 'level', count: 5 } },
  { key: 'streak-3', title: 'Đồng lòng', description: '3 ngày liên tiếp cả hai cùng xong nhiệm vụ', emoji: '🔥', condition: { type: 'streak', count: 3 } },
  { key: 'streak-7', title: 'Một tuần bên nhau', description: 'Chuỗi đồng lòng 7 ngày', emoji: '🌈', condition: { type: 'streak', count: 7 } },
  { key: 'streak-30', title: 'Không rời nửa bước', description: 'Chuỗi đồng lòng 30 ngày', emoji: '💎', condition: { type: 'streak', count: 30 } },
  { key: 'together-1', title: 'Hai mảnh ghép', description: 'Hoàn thành thử thách chung đầu tiên', emoji: '🧩', condition: { type: 'together_completed', count: 1 } },
  { key: 'together-10', title: 'Song kiếm hợp bích', description: 'Hoàn thành 10 thử thách chung', emoji: '🤝', condition: { type: 'together_completed', count: 10 } },
  { key: 'team-days-20', title: 'Cặp đôi kỷ luật', description: '20 ngày cả hai cùng xong nhiệm vụ', emoji: '📅', condition: { type: 'team_days', count: 20 } },
];
