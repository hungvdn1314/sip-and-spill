import type { CardRank, DeepTalkPrompt, TruthOrDarePrompt } from '../../shared/types';

export interface KingsCupRuleTemplate {
  rank: CardRank;
  ruleTitle: string;
  ruleDescription: string;
}

export const KINGS_CUP_RULES: Record<CardRank, KingsCupRuleTemplate> = {
  A: {
    rank: 'A',
    ruleTitle: 'Thác Đổ',
    ruleDescription:
      'Người rút bắt đầu nâng ly uống trước, những người kế bên uống nối tiếp theo vòng và chỉ được dừng khi người trước hạ ly!'
  },
  '2': {
    rank: '2',
    ruleTitle: 'Chỉ Định',
    ruleDescription:
      'Chọn ngay 1 bạn nhậu trên màn hình để mời uống 2 ngụm giao lưu.'
  },
  '3': {
    rank: '3',
    ruleTitle: 'Tự Thưởng',
    ruleDescription:
      'Chúc mừng người rút! Tự giác nâng ly uống ngay 1 ngụm cho khí thế.'
  },
  '4': {
    rank: '4',
    ruleTitle: 'Chạm Ly Nhóm',
    ruleDescription:
      'Hai người ngồi kề bên trái phải (hoặc cả hội cùng hàng) chạm ly và uống 1 ngụm!'
  },
  '5': {
    rank: '5',
    ruleTitle: 'Bàn Tay Nhanh',
    ruleDescription:
      'Đèn xanh thì chạm — ai chậm nhất uống 1 ngụm!'
  },
  '6': {
    rank: '6',
    ruleTitle: 'Đếm Số Bỏ 3-6-9',
    ruleDescription:
      'Cả bàn đếm số nối vòng từ 1. Tới số có chữ số 3, 6, 9 hoặc chia hết cho 3 thì vỗ tay bỏ qua — ai vấp là uống!'
  },
  '7': {
    rank: '7',
    ruleTitle: 'Lên Trời',
    ruleDescription:
      'Người rút giơ tay bất kỳ lúc nào trong vòng này, mọi người làm theo — ai giơ chậm nhất uống 1 ngụm!'
  },
  '8': {
    rank: '8',
    ruleTitle: 'Bạn Nhậu Đồng Minh',
    ruleDescription:
      'Chọn 1 đồng minh gắn kết! Từ giờ mỗi khi một người bị phạt ngụm từ trò chơi, người còn lại uống ké +1 ngụm.'
  },
  '9': {
    rank: '9',
    ruleTitle: 'Nối Chữ',
    ruleDescription:
      'Chơi một vòng nối chữ quanh bàn (người rút tự chọn từ mở đầu), ai bí từ hoặc lặp lại từ cũ uống ngay 1 ngụm!'
  },
  '10': {
    rank: '10',
    ruleTitle: 'Đặt Luật Bàn Nhậu',
    ruleDescription:
      'Người rút được quyền đặt 1 luật mới cho cả bàn (ví dụ: uống bằng tay trái). Luật được ghim suốt ván!'
  },
  J: {
    rank: 'J',
    ruleTitle: 'Cấm Từ',
    ruleDescription:
      'Nhập 1 từ cấm (hệ thống tự ghép thành luật ghim lên bảng). Ai lỡ miệng nói trúng từ đó uống ngay 1 ngụm!'
  },
  Q: {
    rank: 'Q',
    ruleTitle: 'Hỏi Xoáy Đáp Nhanh',
    ruleDescription:
      'Người rút hỏi bất kỳ ai 1 câu, người kia phải đáp lại bằng một câu hỏi khác — ai trả lời thẳng hoặc ngập ngừng là uống!'
  },
  K: {
    rank: 'K',
    ruleTitle: 'Ly Vua',
    ruleDescription:
      'Rót thêm một ít đồ uống vào Ly Vua giữa bàn. Ai rút trúng lá K thứ 4 uống ngay 3 ngụm — ván bài vẫn tiếp tục cho tới hết 52 lá!'
  }
};

export interface UndercoverWordPair {
  id: string;
  civilian: string;
  spy: string;
  category: string;
}

export const UNDERCOVER_WORD_PAIRS: ReadonlyArray<UndercoverWordPair> = [
  { id: 'uc-1', civilian: 'Phở Bò', spy: 'Bún Bò Huế', category: 'Ẩm Thực' },
  { id: 'uc-2', civilian: 'Bia Hơi', spy: 'Bia Lon', category: 'Đồ Uống' },
  { id: 'uc-3', civilian: 'Trà Sữa', spy: 'Cà Phê Sữa Đá', category: 'Đồ Uống' },
  { id: 'uc-4', civilian: 'Người Yêu Cũ', spy: 'Crush', category: 'Tình Cảm' },
  { id: 'uc-5', civilian: 'Quán Karaoke', spy: 'Quán Bar / Pub', category: 'Đi Chơi' },
  { id: 'uc-6', civilian: 'Lẩu Thái', spy: 'Nướng BBQ', category: 'Bàn Nhậu' },
  { id: 'uc-7', civilian: 'GrabBike', spy: 'Taxi Công Nghệ', category: 'Di Chuyển' },
  { id: 'uc-8', civilian: 'Tết Nguyên Đán', spy: 'Tết Trung Thu', category: 'Lễ Hội' },
  { id: 'uc-9', civilian: 'Đà Lạt', spy: 'Sa Pa', category: 'Du Lịch' },
  { id: 'uc-10', civilian: 'Mì Tôm Trứng', spy: 'Phở Gói', category: 'Ăn Đêm' },
  { id: 'uc-11', civilian: 'Bánh Mì Thịt', spy: 'Xôi Mặn', category: 'Ăn Sáng' },
  { id: 'uc-12', civilian: 'Rượu Vang', spy: 'Cocktail', category: 'Đồ Uống' },
  { id: 'uc-13', civilian: 'Hủ Tiếu Gõ', spy: 'Bánh Canh Cua', category: 'Ẩm Thực' },
  { id: 'uc-14', civilian: 'Trà Đá Vỉa Hè', spy: 'Nước Mía', category: 'Đồ Uống' },
  { id: 'uc-15', civilian: 'Bãi Biển', spy: 'Hồ Bơi', category: 'Du Lịch' },
  { id: 'uc-16', civilian: 'Rạp Chiếu Phim', spy: 'Xem Netflix Ở Nhà', category: 'Giải Trí' },
  { id: 'uc-17', civilian: 'Điện Thoại', spy: 'Máy Tính Bảng', category: 'Công Nghệ' },
  { id: 'uc-18', civilian: 'Đồng Nghiệp', spy: 'Sếp Trực Tiếp', category: 'Công Sở' },
  { id: 'uc-19', civilian: 'Đi Tăng 2', spy: 'Đi Tăng 3', category: 'Cuộc Vui' },
  { id: 'uc-20', civilian: 'Ốc Hương Xào Bơ', spy: 'Nghêu Hấp Sả', category: 'Mồi Nhậu' },
  { id: 'uc-21', civilian: 'Chè Thái', spy: 'Trà Chanh', category: 'Đồ Ngọt' },
  { id: 'uc-22', civilian: 'Cơm Tấm Sườn', spy: 'Cơm Chiên Dương Châu', category: 'Ẩm Thực' },
  { id: 'uc-23', civilian: 'Ngủ Nướng Cuối Tuần', spy: 'Thức Khuya Cày Phim', category: 'Thói Quen' },
  { id: 'uc-24', civilian: 'Chung Cư', spy: 'Nhà Phố', category: 'Đời Sống' },
  { id: 'uc-25', civilian: 'Đi Phượt Xe Máy', spy: 'Du Lịch Nghỉ Dưỡng', category: 'Du Lịch' },
  { id: 'uc-26', civilian: 'Quán Nhậu Vỉa Hè', spy: 'Nhà Hàng Máy Lạnh', category: 'Bàn Nhậu' },
  { id: 'uc-27', civilian: 'Nuôi Chó', spy: 'Nuôi Mèo', category: 'Thú Cưng' },
  { id: 'uc-28', civilian: 'Ghen Tuông', spy: 'Giận Dỗi', category: 'Tình Cảm' },
  { id: 'uc-29', civilian: 'Chuyển Khoản QR', spy: 'Tiền Mặt', category: 'Đời Sống' },
  { id: 'uc-30', civilian: 'Tiệc Sinh Nhật', spy: 'Tiệc Tất Niên', category: 'Cuộc Vui' },
  { id: 'uc-31', civilian: 'Kẹt Xe Giờ Tan Tầm', spy: 'Mưa Bão Bất Chợt', category: 'Đời Sống' },
  { id: 'uc-32', civilian: 'Đá Bóng', spy: 'Đánh Cầu Lông', category: 'Thể Thao' },
  { id: 'uc-33', civilian: 'Nhạc Trẻ Remix', spy: 'Nhạc Bolero', category: 'Âm Nhạc' },
  { id: 'uc-34', civilian: 'Bạn Thân Khác Giới', spy: 'Anh Em Ruột', category: 'Quan Hệ' },
  { id: 'uc-35', civilian: 'Đi Hẹn Hò Riêng', spy: 'Đi Chơi Cả Nhóm', category: 'Tình Cảm' },
  { id: 'uc-36', civilian: 'Chân Gà Sả Tắc', spy: 'Khô Mực Nướng', category: 'Mồi Nhậu' }
];

export const DEEP_TALK_DECK: ReadonlyArray<DeepTalkPrompt> = [
  // YEAR REVIEW (21 + 3 wildcard)
  { id: 'dt-yr-1', topic: 'year_review', depth: 'warmup', text: 'Khoảnh khắc nào trong năm qua khiến bạn thấy nhẹ lòng hoặc tự hào nhất về bản thân?' },
  { id: 'dt-yr-2', topic: 'year_review', depth: 'warmup', text: 'Quyết định nào trong năm vừa rồi tuy hơi liều nhưng hóa ra lại là bước ngoặt đúng đắn?' },
  { id: 'dt-yr-3', topic: 'year_review', depth: 'warmup', text: 'Điều gì bạn từng lo lắng suốt nhiều tháng đầu năm, nhưng tới cuối năm nhìn lại thấy chẳng còn nặng nề nữa?' },
  { id: 'dt-yr-4', topic: 'year_review', depth: 'warmup', text: 'Bài học "đắt giá" nhất mà năm qua dạy cho bạn là gì?' },
  { id: 'dt-yr-5', topic: 'year_review', depth: 'warmup', text: 'Nếu đặt một tựa đề ngắn gọn cho năm vừa rồi của bạn, bạn sẽ gọi nó là gì?' },
  { id: 'dt-yr-6', topic: 'year_review', depth: 'warmup', text: 'Thói quen xấu nào bạn đã bỏ được (hoặc bớt đi rõ rệt) trong năm nay?' },
  { id: 'dt-yr-7', topic: 'year_review', depth: 'warmup', text: 'Ai là người bất ngờ giúp đỡ hoặc xuất hiện đúng lúc khi bạn gặp khó khăn nhất năm qua?' },
  { id: 'dt-yr-8', topic: 'year_review', depth: 'deep', text: 'Lần bạn khóc hoặc xúc động mạnh nhất trong năm nay là vì chuyện gì?' },
  { id: 'dt-yr-9', topic: 'year_review', depth: 'deep', text: 'Có điều gì bạn vẫn tiếc vì đã không nói ra hoặc không làm trong năm qua không?' },
  { id: 'dt-yr-10', topic: 'year_review', depth: 'warmup', text: 'Thành tựu nhỏ bé nào trong năm qua tuy chẳng ai để ý nhưng với bạn lại rất có ý nghĩa?' },
  { id: 'dt-yr-11', topic: 'year_review', depth: 'warmup', text: 'Chuyến đi hoặc buổi tụ tập nào năm nay khiến bạn nhớ mãi không quên?' },
  { id: 'dt-yr-12', topic: 'year_review', depth: 'deep', text: 'Giai đoạn nào trong năm vừa rồi bạn thấy mình kiệt sức nhất, và bạn đã vượt qua bằng cách nào?' },
  { id: 'dt-yr-13', topic: 'year_review', depth: 'warmup', text: 'Số tiền bạn tiêu "xứng đáng từng đồng" nhất trong năm qua là vào việc gì?' },
  { id: 'dt-yr-14', topic: 'year_review', depth: 'deep', text: 'Bạn thấy suy nghĩ của mình bây giờ khác gì so với chính bạn đúng 1 năm trước?' },
  { id: 'dt-yr-15', topic: 'year_review', depth: 'deep', text: 'Mối quan hệ nào trong năm qua đã thay đổi nhiều nhất (gắn bó hơn hoặc xa dần đi)?' },
  { id: 'dt-yr-16', topic: 'year_review', depth: 'deep', text: 'Một nỗi sợ cũ nào mà bạn đã dám đối mặt trong năm nay?' },
  { id: 'dt-yr-17', topic: 'year_review', depth: 'warmup', text: 'Lời khen nào bạn nhận được trong năm qua khiến bạn nhớ mãi tới giờ?' },
  { id: 'dt-yr-18', topic: 'year_review', depth: 'deep', text: 'Điều gì ở cuộc sống hiện tại khiến bạn thấy biết ơn nhất ngay tối nay?' },
  { id: 'dt-yr-19', topic: 'year_review', depth: 'deep', text: 'Có hiểu lầm hay khúc mắc nào từ năm cũ mà bạn muốn khép lại hẳn trước năm mới không?' },
  { id: 'dt-yr-20', topic: 'year_review', depth: 'warmup', text: 'Kỷ niệm bất ngờ nhất khiến bạn cười sảng khoái nhất trong năm vừa qua là gì?' },
  { id: 'dt-yr-21', topic: 'year_review', depth: 'deep', text: 'Nếu được gửi một tin nhắn về cho chính mình ngày 1/1 vừa rồi, bạn sẽ dặn bản thân câu gì?' },
  { id: 'dt-yr-22', topic: 'year_review', depth: 'wildcard', text: 'WILDCARD: Cả bàn cùng giơ 1 ngón tay chỉ về người mà bạn thấy năm qua "lột xác" ngoạn mục nhất rồi cùng nâng ly!' },
  { id: 'dt-yr-23', topic: 'year_review', depth: 'wildcard', text: 'WILDCARD: Chọn 1 tấm ảnh trong máy đại diện cho năm vừa qua của bạn và cho mọi người bên cạnh xem (hoặc kể nhanh câu chuyện đằng sau).' },
  { id: 'dt-yr-24', topic: 'year_review', depth: 'wildcard', text: 'WILDCARD: Hãy nói 1 câu cảm ơn công khai tới một người ngồi trong bàn về điều họ đã giúp bạn trong năm qua.' },

  // FRIENDSHIP (21 + 3 wildcard)
  { id: 'dt-fr-1', topic: 'friendship', depth: 'warmup', text: 'Khoảnh khắc nào khiến bạn nhận ra nhóm bạn ngồi đây thực sự đáng quý?' },
  { id: 'dt-fr-2', topic: 'friendship', depth: 'deep', text: 'Có điều tốt đẹp nào ở một người đang ngồi trong bàn mà bạn chưa từng nói thẳng với họ không?' },
  { id: 'dt-fr-3', topic: 'friendship', depth: 'warmup', text: 'Kỷ niệm "khó đỡ" hoặc buồn cười nhất của cả hội từ trước tới giờ là lần nào?' },
  { id: 'dt-fr-4', topic: 'friendship', depth: 'deep', text: 'Khi gặp chuyện buồn không muốn kể với gia đình, người đầu tiên trong nhóm bạn nghĩ tới để gọi là ai?' },
  { id: 'dt-fr-5', topic: 'friendship', depth: 'warmup', text: 'Ấn tượng ban đầu của bạn về một người trong bàn khác hoàn toàn với con người thật của họ bây giờ như thế nào?' },
  { id: 'dt-fr-6', topic: 'friendship', depth: 'warmup', text: 'Điều gì ở hội bạn này khiến bạn cảm thấy được là chính mình nhất mỗi khi đi cùng?' },
  { id: 'dt-fr-7', topic: 'friendship', depth: 'deep', text: 'Có lần nào bạn thấy mình hơi vô tâm với một người bạn thân và vẫn nhớ mãi không?' },
  { id: 'dt-fr-8', topic: 'friendship', depth: 'warmup', text: 'Trong nhóm mình, ai là người thay đổi tích cực nhất kể từ ngày mới quen nhau?' },
  { id: 'dt-fr-9', topic: 'friendship', depth: 'deep', text: 'Nếu sau này mỗi đứa bận rộn một phương trời, điều gì ở nhóm bạn muốn giữ nhất?' },
  { id: 'dt-fr-10', topic: 'friendship', depth: 'deep', text: 'Lần nào một người trong bàn từng làm một chuyện rất nhỏ nhưng khiến bạn cảm động thật sự?' },
  { id: 'dt-fr-11', topic: 'friendship', depth: 'deep', text: 'Theo bạn, ranh giới nào trong tình bạn mà dù thân tới đâu cũng không nên vượt qua?' },
  { id: 'dt-fr-12', topic: 'friendship', depth: 'deep', text: 'Bạn có từng ghen tị nhẹ với thành công hay cuộc sống của bạn bè chưa, và bạn xử lý cảm giác đó thế nào?' },
  { id: 'dt-fr-13', topic: 'friendship', depth: 'deep', text: 'Điều gì dễ làm tình bạn lâu năm phai nhạt nhất theo trải nghiệm của bạn?' },
  { id: 'dt-fr-14', topic: 'friendship', depth: 'warmup', text: 'Nếu cả hội có một tuần nghỉ chung hoàn toàn không lo tiền bạc hay công việc, bạn muốn cả nhóm làm gì?' },
  { id: 'dt-fr-15', topic: 'friendship', depth: 'deep', text: 'Có lời xin lỗi muộn màng hoặc lời cảm ơn nào bạn muốn nói với ai đó trong bàn tối nay không?' },
  { id: 'dt-fr-16', topic: 'friendship', depth: 'warmup', text: 'Ai trong nhóm này mang lại cho bạn cảm giác an toàn và tin tưởng nhất khi cần lời khuyên thật?' },
  { id: 'dt-fr-17', topic: 'friendship', depth: 'warmup', text: 'Khi một người bạn thân bước vào mối quan hệ yêu đương mới và ít gặp nhóm hơn, bạn nghĩ sao?' },
  { id: 'dt-fr-18', topic: 'friendship', depth: 'warmup', text: 'Chuyện điên rồ nhất mà bạn sẵn sàng làm để bênh vực hoặc giúp đỡ một đứa bạn thân?' },
  { id: 'dt-fr-19', topic: 'friendship', depth: 'warmup', text: 'Bạn thích kiểu bạn bè "thẳng thắn góp ý dù hơi đau" hay "êm dịu lắng nghe trước"?' },
  { id: 'dt-fr-20', topic: 'friendship', depth: 'warmup', text: 'Kể tên một điểm chung kỳ lạ đã gắn kết bạn với hội bạn này tới tận bây giờ.' },
  { id: 'dt-fr-21', topic: 'friendship', depth: 'deep', text: '5 năm nữa khi ngồi lại đúng một bàn nhậu như thế này, bạn hy vọng hội mình sẽ đang kể chuyện gì?' },
  { id: 'dt-fr-22', topic: 'friendship', depth: 'wildcard', text: 'WILDCARD: Hai người đang ngồi đối diện bạn hãy đổi chỗ cho nhau hoặc cùng cụng ly giao bôi 1 ngụm để ăn mừng tình bạn!' },
  { id: 'dt-fr-23', topic: 'friendship', depth: 'wildcard', text: 'WILDCARD: Hãy nhìn thẳng vào mắt người bên trái bạn và nói thật lòng 1 điều bạn nể ở họ trong vòng 10 giây.' },
  { id: 'dt-fr-24', topic: 'friendship', depth: 'wildcard', text: 'WILDCARD: Cả bàn cùng đặt điện thoại xuống 30 giây và đồng thanh đặt biệt danh mới cho chủ phòng tối nay.' },

  // LOVE (21 + 3 wildcard)
  { id: 'dt-lv-1', topic: 'love', depth: 'deep', text: 'Bài học lớn nhất mà những mối quan hệ cũ (hoặc lần rung động đầu) đã để lại cho bạn là gì?' },
  { id: 'dt-lv-2', topic: 'love', depth: 'warmup', text: 'Khi yêu hoặc thích một người thật lòng, phiên bản của bạn thay đổi khác nhất ở điểm nào?' },
  { id: 'dt-lv-3', topic: 'love', depth: 'warmup', text: 'Hành động nhỏ nào từ người thương khiến bạn thấy được quan tâm hơn cả những lời hứa lớn?' },
  { id: 'dt-lv-4', topic: 'love', depth: 'warmup', text: 'Điều gì ở một mối quan hệ khiến bạn nhận ra "đây là người mình có thể đi đường dài"?' },
  { id: 'dt-lv-5', topic: 'love', depth: 'warmup', text: 'Có một "cờ đỏ" (red flag) nào ngày xưa bạn hay bỏ qua, nhưng giờ nhất định không thỏa hiệp nữa?' },
  { id: 'dt-lv-6', topic: 'love', depth: 'warmup', text: 'Theo bạn, im lặng khi cãi nhau hay nói hết ngay lúc nóng là cách tệ hơn?' },
  { id: 'dt-lv-7', topic: 'love', depth: 'deep', text: 'Khoảnh khắc nào khiến bạn từng nhận ra mình đang yêu sai người hoặc đã hết duyên?' },
  { id: 'dt-lv-8', topic: 'love', depth: 'warmup', text: 'Bạn thường bày tỏ tình cảm bằng cách nào: lời nói, hành động chăm sóc, quà tặng hay thời gian bên nhau?' },
  { id: 'dt-lv-9', topic: 'love', depth: 'deep', text: 'Điều khó nói nhất mà bạn thường ngại mở lời với người mình đang hẹn hò là gì?' },
  { id: 'dt-lv-10', topic: 'love', depth: 'warmup', text: 'Bạn có tin vào "đúng người nhưng sai thời điểm" không, hay đã đúng người thì sẽ tự tìm cách?' },
  { id: 'dt-lv-11', topic: 'love', depth: 'deep', text: 'Trong tình yêu, bạn sợ bị tổn thương vì chuyện gì nhất?' },
  { id: 'dt-lv-12', topic: 'love', depth: 'warmup', text: 'Kỷ niệm lãng mạn hoặc ấm áp nhất bạn từng trải qua cùng một người là gì?' },
  { id: 'dt-lv-13', topic: 'love', depth: 'deep', text: 'Theo bạn, một người trưởng thành trong tình cảm là người biết làm điều gì?' },
  { id: 'dt-lv-14', topic: 'love', depth: 'deep', text: 'Có bao giờ bạn cố giữ một mối quan hệ chỉ vì thói quen hoặc sợ cô đơn chưa?' },
  { id: 'dt-lv-15', topic: 'love', depth: 'warmup', text: 'Giữa "người yêu hiểu chuyện nhưng ít lãng mạn" và "người cực kỳ ngọt ngào nhưng hay thất thường", bạn nghiêng về ai?' },
  { id: 'dt-lv-16', topic: 'love', depth: 'warmup', text: 'Tiêu chuẩn chọn người yêu của bạn năm 20 tuổi và bây giờ khác nhau lớn nhất ở điểm nào?' },
  { id: 'dt-lv-17', topic: 'love', depth: 'deep', text: 'Khi thấy bản thân bị tổn thương trong tình cảm, bạn thường tự chữa lành bằng cách nào?' },
  { id: 'dt-lv-18', topic: 'love', depth: 'deep', text: 'Một tin nhắn hay câu nói của người thương từng khiến bạn nhớ rất lâu là gì?' },
  { id: 'dt-lv-19', topic: 'love', depth: 'deep', text: 'Theo bạn, thế nào là giữ được "không gian riêng" lành mạnh khi hai người đã gắn bó lâu?' },
  { id: 'dt-lv-20', topic: 'love', depth: 'warmup', text: 'Nếu phải chọn 3 tính cách không thể thiếu ở người đồng hành tương lai, bạn chọn gì?' },
  { id: 'dt-lv-21', topic: 'love', depth: 'deep', text: 'Ở thời điểm hiện tại, trái tim bạn đang ở trạng thái thế nào: sẵn sàng mở lòng, đang bình yên một mình hay đang chữa lành?' },
  { id: 'dt-lv-22', topic: 'love', depth: 'wildcard', text: 'WILDCARD: Cho phép 1 người bất kỳ trong bàn được đặt cho bạn 1 câu hỏi thẳng về chuyện tình cảm — trả lời thật hoặc uống 1 ngụm!' },
  { id: 'dt-lv-23', topic: 'love', depth: 'wildcard', text: 'WILDCARD: Nếu phải gửi 1 lời chúc đường tình duyên "cực gắt" cho người bên phải, bạn sẽ chúc câu gì?' },
  { id: 'dt-lv-24', topic: 'love', depth: 'wildcard', text: 'WILDCARD: Những ai đang độc thân (hoặc tự nhận mình lụy tình nhất) cùng giơ ly nâng 1 ngụm!' },

  // SELF (21 + 3 wildcard)
  { id: 'dt-sf-1', topic: 'self', depth: 'deep', text: 'Điều gì về bản thân mà bạn ước mọi người xung quanh hiểu hơn mà không cần bạn phải giải thích?' },
  { id: 'dt-sf-2', topic: 'self', depth: 'deep', text: 'Áp lực lớn nhất bạn đang âm thầm gánh vác dạo gần đây là gì?' },
  { id: 'dt-sf-3', topic: 'self', depth: 'deep', text: 'Bạn thường làm gì khi ở một mình lúc nửa đêm mà tâm trạng tụt xuống?' },
  { id: 'dt-sf-4', topic: 'self', depth: 'deep', text: 'Có mặt yếu đuối nào bạn hay giấu sau vẻ ngoài vui vẻ, hài hước trước bạn bè không?' },
  { id: 'dt-sf-5', topic: 'self', depth: 'deep', text: 'Điều gì khiến bạn từng tự ti rất lâu, nhưng dần dần đã học được cách chấp nhận nó?' },
  { id: 'dt-sf-6', topic: 'self', depth: 'warmup', text: 'Giá trị sống nào mà bạn quyết tâm không bao giờ đánh đổi dù kiếm được nhiều tiền?' },
  { id: 'dt-sf-7', topic: 'self', depth: 'deep', text: 'Khi đối mặt với thất bại hoặc bị từ chối, phản ứng đầu tiên thật sự trong đầu bạn là gì?' },
  { id: 'dt-sf-8', topic: 'self', depth: 'warmup', text: 'Bạn thấy mình giống bố hay giống mẹ nhiều hơn ở tính cách — cả điểm hay lẫn điểm cố chấp?' },
  { id: 'dt-sf-9', topic: 'self', depth: 'warmup', text: 'Khoảng thời gian nào trong đời đã rèn nên tính cách của bạn hiện tại nhiều nhất?' },
  { id: 'dt-sf-10', topic: 'self', depth: 'warmup', text: 'Nếu không bị áp lực so sánh với bạn bè đồng trang lứa, bạn muốn sống một nhịp sống như thế nào?' },
  { id: 'dt-sf-11', topic: 'self', depth: 'deep', text: 'Bạn đã bao giờ thấy mình đánh mất đam mê vì mải chạy theo kỳ vọng của người khác chưa?' },
  { id: 'dt-sf-12', topic: 'self', depth: 'warmup', text: 'Thế nào là một ngày "đủ trọn vẹn và bình yên" đối với riêng bạn?' },
  { id: 'dt-sf-13', topic: 'self', depth: 'deep', text: 'Điều gì khiến bạn hay tự trách bản thân nhất dù chuyện đã qua lâu rồi?' },
  { id: 'dt-sf-14', topic: 'self', depth: 'warmup', text: 'Ai là người có ảnh hưởng lớn nhất tới cách bạn đối nhân xử thế hôm nay?' },
  { id: 'dt-sf-15', topic: 'self', depth: 'deep', text: 'Bạn cảm thấy mình trưởng thành thật sự kể từ sau biến cố hoặc cột mốc nào?' },
  { id: 'dt-sf-16', topic: 'self', depth: 'warmup', text: 'Có một sở thích thời nhỏ nào mà lớn lên bạn lỡ bỏ quên và giờ muốn thử lại không?' },
  { id: 'dt-sf-17', topic: 'self', depth: 'deep', text: 'Bạn có dễ tha thứ cho chính bản thân mình khi phạm sai lầm như cách bạn bao dung cho bạn bè không?' },
  { id: 'dt-sf-18', topic: 'self', depth: 'warmup', text: 'Điều gì luôn ngay lập tức tiếp thêm năng lượng cho bạn mỗi khi chán nản?' },
  { id: 'dt-sf-19', topic: 'self', depth: 'warmup', text: 'Nếu phải mô tả 3 từ khóa đúng nhất về con người bạn lúc này, bạn chọn 3 từ nào?' },
  { id: 'dt-sf-20', topic: 'self', depth: 'deep', text: 'Nỗi sợ lớn nhất về tương lai mà thỉnh thoảng bạn vẫn nghĩ tới là gì?' },
  { id: 'dt-sf-21', topic: 'self', depth: 'warmup', text: 'Bạn đang hài lòng nhất và chưa hài lòng nhất điều gì ở cuộc sống của mình hiện tại?' },
  { id: 'dt-sf-22', topic: 'self', depth: 'wildcard', text: 'WILDCARD: Cả bàn mỗi người hãy nói 1 từ đầu tiên nảy ra khi nghĩ về bạn — bạn chỉ lắng nghe và mỉm cười!' },
  { id: 'dt-sf-23', topic: 'self', depth: 'wildcard', text: 'WILDCARD: Hãy tự khen bản thân 1 câu thật tự tin mà bình thường bạn thấy ngại nói, sau đó cụng ly với mọi người!' },
  { id: 'dt-sf-24', topic: 'self', depth: 'wildcard', text: 'WILDCARD: Chọn 1 người bất kỳ trong bàn để hoán đổi "trạng thái tâm trạng" tối nay và cùng nhau uống 1 ngụm.' },

  // FUTURE (21 + 3 wildcard)
  { id: 'dt-ft-1', topic: 'future', depth: 'warmup', text: 'Điều đầu tiên bạn thực sự muốn ưu tiên cho bản thân trong năm mới là gì — không phải mục tiêu trên giấy?' },
  { id: 'dt-ft-2', topic: 'future', depth: 'warmup', text: 'Nếu có thể đảm bảo chắc chắn không thất bại, bạn muốn dám làm điều gì trong 12 tháng tới?' },
  { id: 'dt-ft-3', topic: 'future', depth: 'warmup', text: 'Một kỹ năng hoặc trải nghiệm hoàn toàn mới nào bạn muốn thử trong năm nay?' },
  { id: 'dt-ft-4', topic: 'future', depth: 'warmup', text: 'Thói quen nào của năm cũ bạn muốn bỏ lại phía sau ngay sau đêm tiệc này?' },
  { id: 'dt-ft-5', topic: 'future', depth: 'deep', text: 'Bạn muốn dành nhiều thời gian hơn cho ai trong năm tới mà năm qua mình hơi lơ là?' },
  { id: 'dt-ft-6', topic: 'future', depth: 'warmup', text: 'Cột mốc tài chính hoặc công việc nào bạn muốn tự tay chạm tới trong 2 năm tới?' },
  { id: 'dt-ft-7', topic: 'future', depth: 'warmup', text: 'Nơi nào trên bản đồ Việt Nam hoặc thế giới bạn nhất định muốn đặt chân tới sớm nhất?' },
  { id: 'dt-ft-8', topic: 'future', depth: 'deep', text: 'Trong năm mới, bạn muốn nói "có" với điều gì nhiều hơn và nói "không" với điều gì dứt khoát hơn?' },
  { id: 'dt-ft-9', topic: 'future', depth: 'warmup', text: 'Nếu năm tới chỉ được chọn 1 từ làm kim chỉ nam (ví dụ: Bình tĩnh, Bứt phá, Tận hưởng...), bạn chọn từ nào?' },
  { id: 'dt-ft-10', topic: 'future', depth: 'deep', text: 'Bạn hình dung cuộc sống ổn định và hạnh phúc của mình ở tuổi 35–40 sẽ trông như thế nào?' },
  { id: 'dt-ft-11', topic: 'future', depth: 'deep', text: 'Có lời hứa nào với bố mẹ hoặc gia đình mà bạn muốn cố gắng thực hiện trong năm tới không?' },
  { id: 'dt-ft-12', topic: 'future', depth: 'warmup', text: 'Điều gì về sức khỏe thể chất hoặc tinh thần bạn muốn chăm chút nghiêm túc hơn từ ngày mai?' },
  { id: 'dt-ft-13', topic: 'future', depth: 'warmup', text: 'Nếu năm sau có một chuyến du lịch chung với đúng những người ngồi đây, bạn đề xuất đi đâu?' },
  { id: 'dt-ft-14', topic: 'future', depth: 'deep', text: 'Bạn muốn phiên bản của mình cuối năm sau nhìn lại và tự hào về thay đổi nào nhất?' },
  { id: 'dt-ft-15', topic: 'future', depth: 'deep', text: 'Có dự án cá nhân hoặc công việc tay trái nào bạn đang ấp ủ mà chưa dám bắt đầu không?' },
  { id: 'dt-ft-16', topic: 'future', depth: 'deep', text: 'Theo bạn, điều gì xứng đáng để mình đánh đổi thời gian và công sức nhiều nhất trong giai đoạn tuổi trẻ này?' },
  { id: 'dt-ft-17', topic: 'future', depth: 'warmup', text: 'Nếu được chọn một điều bất ngờ tốt đẹp xảy đến với hội bạn mình trong năm mới, bạn chúc điều gì?' },
  { id: 'dt-ft-18', topic: 'future', depth: 'deep', text: 'Bạn muốn học cách buông bỏ nỗi lo nào để năm tới sống nhẹ nhàng hơn?' },
  { id: 'dt-ft-19', topic: 'future', depth: 'warmup', text: 'Một điều nhỏ bé bạn có thể làm ngay trong tuần này để tiến gần hơn tới mục tiêu năm mới là gì?' },
  { id: 'dt-ft-20', topic: 'future', depth: 'deep', text: 'Nếu năm sau mọi thứ diễn ra chậm hơn dự tính một chút, bạn sẽ tự nhắc mình điều gì để không nản?' },
  { id: 'dt-ft-21', topic: 'future', depth: 'deep', text: 'Gửi một lời chúc thật lòng cho người đang ngồi bên tay phải của bạn trước thềm chặng đường mới!' },
  { id: 'dt-ft-22', topic: 'future', depth: 'wildcard', text: 'WILDCARD: Cả bàn đồng loạt nhắn vào "Nhắn Bàn" 1 mục tiêu táo bạo cho chặng đường mới để sau này mở lại đối chứng!' },
  { id: 'dt-ft-23', topic: 'future', depth: 'wildcard', text: 'WILDCARD: Chọn 1 người làm "bạn đồng hành cam kết" tối nay — ai bỏ mục tiêu sớm hơn sẽ bao người kia một chầu!' },
  { id: 'dt-ft-24', topic: 'future', depth: 'wildcard', text: 'WILDCARD: Tất cả cùng đứng lên (hoặc giơ ly cao nhất) và bấm "1-2-3 Zô!" cho tương lai rực rỡ!' }
];

export const TRUTH_OR_DARE_DECK: ReadonlyArray<TruthOrDarePrompt> = [
  // TRUTH - CHILL (12)
  {
    id: 'tod-t-c-1',
    type: 'truth',
    intensity: 'chill',
    text: 'Món mồi nhậu nào bạn có thể ăn hoài không ngán dù đi tăng 2, tăng 3?',
    penaltySips: 2
  },
  {
    id: 'tod-t-c-2',
    type: 'truth',
    intensity: 'chill',
    text: 'Ai trong bàn này là người hay rủ kèo "ra làm vài chai rồi về" nhưng toàn về trễ nhất?',
    penaltySips: 2
  },
  {
    id: 'tod-t-c-3',
    type: 'truth',
    intensity: 'chill',
    text: 'Lần gần nhất bạn lấy cớ "bận việc" để trốn một cuộc hẹn là khi nào và vì sao?',
    penaltySips: 2
  },
  {
    id: 'tod-t-c-4',
    type: 'truth',
    intensity: 'chill',
    text: 'Thói quen kỳ lạ nhất của bạn khi đã hơi ngà ngà say là gì?',
    penaltySips: 2
  },
  {
    id: 'tod-t-c-5',
    type: 'truth',
    intensity: 'chill',
    text: 'Kể tên một bài hát tủ mà hễ đi karaoke bạn nhất định phải giành micro hát đầu tiên.',
    penaltySips: 2
  },
  {
    id: 'tod-t-c-6',
    type: 'truth',
    intensity: 'chill',
    text: 'Ấn tượng đầu tiên của bạn về người đang ngồi bên tay trái mình là gì?',
    penaltySips: 2
  },
  {
    id: 'tod-t-c-7',
    type: 'truth',
    intensity: 'chill',
    text: 'Số tiền "lỗ vốn" nhất bạn từng chi cho một món đồ mua online lúc nửa đêm là bao nhiêu?',
    penaltySips: 2
  },
  {
    id: 'tod-t-c-8',
    type: 'truth',
    intensity: 'chill',
    text: 'Nếu phải chọn 1 người trong bàn đi cùng ra đảo hoang, bạn chọn ai và để làm gì?',
    penaltySips: 2
  },
  {
    id: 'tod-t-c-9',
    type: 'truth',
    intensity: 'chill',
    text: 'Biệt danh hồi nhỏ hoặc thời đi học khiến bạn ngại nhất khi bị nhắc lại là gì?',
    penaltySips: 2
  },
  {
    id: 'tod-t-c-10',
    type: 'truth',
    intensity: 'chill',
    text: 'Bạn từng lỡ tay bấm thích ảnh cũ từ nhiều năm trước của ai khi đang "lướt dạo" trang cá nhân chưa?',
    penaltySips: 2
  },
  {
    id: 'tod-t-c-11',
    type: 'truth',
    intensity: 'chill',
    text: 'Trong hội bạn có mặt hôm nay, ai là người giữ bí mật tệ nhất?',
    penaltySips: 2
  },
  {
    id: 'tod-t-c-12',
    type: 'truth',
    intensity: 'chill',
    text: 'Điều ngớ ngẩn nhất bạn từng làm chỉ vì nghe lời xúi của đám bạn là gì?',
    penaltySips: 2
  },

  // TRUTH - SPICY (12)
  {
    id: 'tod-t-s-1',
    type: 'truth',
    intensity: 'spicy',
    text: 'Tin nhắn gần nhất bạn gõ xong rồi xóa không dám gửi là gửi cho ai, nội dung đại khái là gì?',
    penaltySips: 2
  },
  {
    id: 'tod-t-s-2',
    type: 'truth',
    intensity: 'spicy',
    text: 'Trong bàn này có ai thuộc gu của bạn nếu cả hai đều độc thân không? Chỉ thật lòng!',
    penaltySips: 2
  },
  {
    id: 'tod-t-s-3',
    type: 'truth',
    intensity: 'spicy',
    text: 'Lần say "quắc cần câu" nhớ đời nhất của bạn kết thúc ở đâu và sáng hôm sau bạn mất gì?',
    penaltySips: 2
  },
  {
    id: 'tod-t-s-4',
    type: 'truth',
    intensity: 'spicy',
    text: 'Bạn từng nhắn tin hoặc gọi điện cho người yêu cũ trong lúc xỉn bao giờ chưa? Lúc đó nói gì?',
    penaltySips: 2
  },
  {
    id: 'tod-t-s-5',
    type: 'truth',
    intensity: 'spicy',
    text: 'Lời nói dối trơn tru nhất bạn từng nói với gia đình hoặc sếp để đi chơi là gì?',
    penaltySips: 2
  },
  {
    id: 'tod-t-s-6',
    type: 'truth',
    intensity: 'spicy',
    text: 'Nếu người yêu cũ bỗng dưng nhắn "Em/Anh nhớ...", bạn sẽ trả lời sao ngay lúc này?',
    penaltySips: 2
  },
  {
    id: 'tod-t-s-7',
    type: 'truth',
    intensity: 'spicy',
    text: 'Bạn từng "cảm nắng" đồng nghiệp hoặc bạn thân của bạn mình chưa? Kể sơ qua coi!',
    penaltySips: 2
  },
  {
    id: 'tod-t-s-8',
    type: 'truth',
    intensity: 'spicy',
    text: 'Điều bạn từng hối hận nhất sau một buổi tiệc đêm là gì?',
    penaltySips: 2
  },
  {
    id: 'tod-t-s-9',
    type: 'truth',
    intensity: 'spicy',
    text: 'Mở danh sách tìm kiếm gần đây nhất trên mạng xã hội của bạn và đọc to tên đầu tiên!',
    penaltySips: 2
  },
  {
    id: 'tod-t-s-10',
    type: 'truth',
    intensity: 'spicy',
    text: 'Khoảnh khắc ngại chín mặt nhất mà bạn chưa từng kể cho ai trong bàn này nghe?',
    penaltySips: 2
  },
  {
    id: 'tod-t-s-11',
    type: 'truth',
    intensity: 'spicy',
    text: 'Bạn từng "bơ" tin nhắn của một người trong bàn này nhiều ngày liền chưa? Lý do thật là gì?',
    penaltySips: 2
  },
  {
    id: 'tod-t-s-12',
    type: 'truth',
    intensity: 'spicy',
    text: 'Chấm điểm độ "lụy tình" của bản thân trên thang 10 và kể 1 dẫn chứng tự bóc phốt.',
    penaltySips: 2
  },

  // DARE - CHILL (12)
  {
    id: 'tod-d-c-1',
    type: 'dare',
    intensity: 'chill',
    text: 'Đứng dậy hô thật to "1-2-3 Zô!" bằng giọng phát thanh viên thời sự và chạm ly hết một vòng bàn.',
    penaltySips: 2
  },
  {
    id: 'tod-d-c-2',
    type: 'dare',
    intensity: 'chill',
    text: 'Hát chay điệp khúc một bài bolero hoặc nhạc trẻ bất kỳ do người ngồi đối diện chọn.',
    penaltySips: 2
  },
  {
    id: 'tod-d-c-3',
    type: 'dare',
    intensity: 'chill',
    text: 'Khen thật lòng 3 ưu điểm của người ngồi bên tay phải trong vòng 15 giây không được ngắt nhịp.',
    penaltySips: 2
  },
  {
    id: 'tod-d-c-4',
    type: 'dare',
    intensity: 'chill',
    text: 'Chuyển sang dùng tay không thuận để cầm ly, gắp mồi cho đến hết lượt tiếp theo của bạn.',
    penaltySips: 2
  },
  {
    id: 'tod-d-c-5',
    type: 'dare',
    intensity: 'chill',
    text: 'Diễn lại biểu cảm của một nhân vật meme nổi tiếng để cả bàn đoán xem đó là meme gì.',
    penaltySips: 2
  },
  {
    id: 'tod-d-c-6',
    type: 'dare',
    intensity: 'chill',
    text: 'Gắp hoặc rót nước/đồ uống phục vụ chu đáo cho 2 người ngồi kế bên như nhân viên VIP.',
    penaltySips: 2
  },
  {
    id: 'tod-d-c-7',
    type: 'dare',
    intensity: 'chill',
    text: 'Nói chuyện bằng giọng địa phương khác (hoặc giọng phim lồng tiếng) cho tới lượt kế tiếp của bạn.',
    penaltySips: 2
  },
  {
    id: 'tod-d-c-8',
    type: 'dare',
    intensity: 'chill',
    text: 'Chụp một tấm ảnh tự sướng tập thể góc "dìm hàng" nhẹ với ít nhất 3 người trong bàn.',
    penaltySips: 2
  },
  {
    id: 'tod-d-c-9',
    type: 'dare',
    intensity: 'chill',
    text: 'Thử giữ thăng bằng bằng một chân và đọc ngược từ 10 về 1 không được vấp.',
    penaltySips: 2
  },
  {
    id: 'tod-d-c-10',
    type: 'dare',
    intensity: 'chill',
    text: 'Nhắn một tin "Hôm nay trời đẹp quá ha" cho người bạn thân nhất không có mặt ở đây.',
    penaltySips: 2
  },
  {
    id: 'tod-d-c-11',
    type: 'dare',
    intensity: 'chill',
    text: 'Quay sang bắt tay người đối diện thật trịnh trọng và cảm ơn vì đã ngồi nhậu chung hôm nay.',
    penaltySips: 2
  },
  {
    id: 'tod-d-c-12',
    type: 'dare',
    intensity: 'chill',
    text: 'Gửi ngay 1 tin nhắn Shoutout trên Sip & Spill để khen cả bàn cực kỳ đáng yêu.',
    penaltySips: 2
  },

  // DARE - SPICY (12)
  {
    id: 'tod-d-s-1',
    type: 'dare',
    intensity: 'spicy',
    text: 'Cho người ngồi bên trái xem bức ảnh gần nhất trong mục Ảnh của điện thoại (chỉ 1 tấm!).',
    penaltySips: 2
  },
  {
    id: 'tod-d-s-2',
    type: 'dare',
    intensity: 'spicy',
    text: 'Nhắn tin cho một người trong danh bạ (do cả bàn chọn) đúng một câu: "Tối nay đi ăn ốc không?"',
    penaltySips: 2
  },
  {
    id: 'tod-d-s-3',
    type: 'dare',
    intensity: 'spicy',
    text: 'Uống chéo tay (giao bôi) 1 ngụm với người bất kỳ do chủ phòng chỉ định.',
    penaltySips: 2
  },
  {
    id: 'tod-d-s-4',
    type: 'dare',
    intensity: 'spicy',
    text: 'Đọc to 3 tin nhắn gần nhất trong nhóm chat bạn bè bất kỳ (che tên riêng nếu cần).',
    penaltySips: 2
  },
  {
    id: 'tod-d-s-5',
    type: 'dare',
    intensity: 'spicy',
    text: 'Nhìn thẳng vào mắt người ngồi đối diện và tỏ tình cực sến trong 10 giây không được cười.',
    penaltySips: 2
  },
  {
    id: 'tod-d-s-6',
    type: 'dare',
    intensity: 'spicy',
    text: 'Để người ngồi bên phải đặt biệt danh mới cho bạn và bạn phải tự xưng bằng tên đó 2 vòng.',
    penaltySips: 2
  },
  {
    id: 'tod-d-s-7',
    type: 'dare',
    intensity: 'spicy',
    text: 'Thực hiện một điệu nhảy TikTok ngẫu nhiên 10 giây giữa tiếng vỗ tay cổ vũ của cả bàn.',
    penaltySips: 2
  },
  {
    id: 'tod-d-s-8',
    type: 'dare',
    intensity: 'spicy',
    text: 'Gọi điện cho một đứa bạn không đi nhậu hôm nay và bật loa ngoài hỏi: "Đang làm gì đó, ra liền đi!"',
    penaltySips: 2
  },
  {
    id: 'tod-d-s-9',
    type: 'dare',
    intensity: 'spicy',
    text: 'Kể 1 bí mật nhỏ của bản thân — nếu cả bàn thấy chưa đủ "nóng", tự giác uống thêm 1 ngụm.',
    penaltySips: 2
  },
  {
    id: 'tod-d-s-10',
    type: 'dare',
    intensity: 'spicy',
    text: 'Để cả bàn chọn 1 món mồi chấm tương ớt/mù tạt vừa sức và ăn hết một miếng gọn gàng.',
    penaltySips: 2
  },
  {
    id: 'tod-d-s-11',
    type: 'dare',
    intensity: 'spicy',
    text: 'Mở lịch sử YouTube hoặc Spotify và bật to bài hát kỳ cục nhất bạn vừa nghe gần đây.',
    penaltySips: 2
  },
  {
    id: 'tod-d-s-12',
    type: 'dare',
    intensity: 'spicy',
    text: 'Đăng story ảnh ly nước/bia của cả bàn kèm dòng chữ "Đội hình hủy diệt cuối tuần" trong 1 tiếng.',
    penaltySips: 2
  }
];

export const MOST_LIKELY_DECK: ReadonlyArray<{ id: string; text: string }> = [
  { id: 'ml-1', text: 'Ai là người hay nói "hôm nay uống nhẹ thôi" nhưng cuối buổi quậy nhất bàn?' },
  { id: 'ml-2', text: 'Ai là người dễ lỡ tay nhắn tin cho người yêu cũ lúc nửa đêm nhất?' },
  { id: 'ml-3', text: 'Ai là người chuyên gia đến trễ 30 phút nhưng luôn nhắn "đang tới rồi"?' },
  { id: 'ml-4', text: 'Ai là người giữ vai trò "thánh gắp mồi" âm thầm dọn sạch đĩa nhanh nhất?' },
  { id: 'ml-5', text: 'Ai là người hay trốn tăng 2 bằng bài "anh/em về lấy đồ một xíu" rồi mất tích?' },
  { id: 'ml-6', text: 'Ai là người dễ rơi vào trạng thái triết lý cuộc đời khi đã ngà ngà say?' },
  { id: 'ml-7', text: 'Ai là người cầm điện thoại chụp ảnh đồ ăn 10 phút trước khi cho cả bàn đụng đũa?' },
  { id: 'ml-8', text: 'Ai là người có khả năng quên ví hoặc hết pin điện thoại đúng lúc tính tiền?' },
  { id: 'ml-9', text: 'Ai là người dễ bị dụ kèo "thêm một chai nữa rồi về" nhất?' },
  { id: 'ml-10', text: 'Ai là người hay hát karaoke lệch tông nhưng nhiệt tình số một?' },
  { id: 'ml-11', text: 'Ai là người có tửu lượng "nguy hiểm ngầm" nhất bàn hôm nay?' },
  { id: 'ml-12', text: 'Ai là người sáng mai dậy sớm nhất và nhắn tin hỏi "tối qua ai trả tiền"?' },
  { id: 'ml-13', text: 'Ai là người hay kể lại một câu chuyện cũ mèm mỗi lần ngồi nhậu?' },
  { id: 'ml-14', text: 'Ai là người dễ cười sặc khi đang uống nước nhất?' },
  { id: 'ml-15', text: 'Ai là người có kho meme dìm hàng bạn bè đầy máy nhất?' },
  { id: 'ml-16', text: 'Ai là người dễ kết bạn với bàn kế bên chỉ sau 5 phút?' },
  { id: 'ml-17', text: 'Ai là người hay bấm "đã xem" trong group chat rồi lặn mất tăm?' },
  { id: 'ml-18', text: 'Ai là người chi tiêu bạo tay nhất mỗi khi chốt đơn online lúc khuya?' },
  { id: 'ml-19', text: 'Ai là người dễ "rớt liêm sỉ" đầu tiên khi chơi Thật Hay Thách?' },
  { id: 'ml-20', text: 'Ai là người hay gọi thêm món lúc cả bàn đã no căng bụng?' },
  { id: 'ml-21', text: 'Ai là người tỉnh táo nhất để đưa cả hội về nhà an toàn?' },
  { id: 'ml-22', text: 'Ai là người dễ ngủ gục ngay trên bàn hoặc trên sofa sau tăng 2?' },
  { id: 'ml-23', text: 'Ai là người hay ra vẻ "mình ổn" dù mặt đã đỏ bừng như tôm luộc?' },
  { id: 'ml-24', text: 'Ai là người dễ tin lời chém gió của bạn bè nhất bàn?' },
  { id: 'ml-25', text: 'Ai là người chuyên gia khởi xướng hô "1-2-3 Zô!" nhiều nhất đêm nay?' },
  { id: 'ml-26', text: 'Ai là người có khả năng lập gia đình muộn nhất trong nhóm?' },
  { id: 'ml-27', text: 'Ai là người hay đổi ý phút chót làm cả nhóm xoay như chong chóng?' },
  { id: 'ml-28', text: 'Ai là người thích đặt luật oái oăm nhất mỗi khi rút trúng lá 10 hoặc J?' },
  { id: 'ml-29', text: 'Ai là người hay quên mất mình đang giữ lượt trong khi mải tám chuyện?' },
  { id: 'ml-30', text: 'Ai là người xứng danh "Chiến thần bàn nhậu" đích thực của tối nay?' },
  { id: 'ml-31', text: 'Ai là người hay đòi đi ăn khuya hủ tiếu gõ hoặc cháo trắng lúc 1 giờ sáng?' },
  { id: 'ml-32', text: 'Ai là người dễ bị đồng minh kéo uống ké nhiều nhất trong ván này?' }
];

export const NEVER_HAVE_I_EVER_DECK: ReadonlyArray<{ id: string; text: string }> = [
  { id: 'nhie-1', text: 'Tôi chưa từng nói "15 phút nữa có mặt" khi mới chuẩn bị bước vào nhà tắm.' },
  { id: 'nhie-2', text: 'Tôi chưa từng giả vờ say để né kèo uống phạt.' },
  { id: 'nhie-3', text: 'Tôi chưa từng nhắn tin cho người yêu cũ sau nửa đêm.' },
  { id: 'nhie-4', text: 'Tôi chưa từng đi ăn nhậu mà lỡ quên mang ví hoặc điện thoại hết pin.' },
  { id: 'nhie-5', text: 'Tôi chưa từng xin nghỉ phép vì lý do "ốm" nhưng thực ra do tối trước quá chén.' },
  { id: 'nhie-6', text: 'Tôi chưa từng lỡ tay bấm thích ảnh cũ rích của ai đó khi đang xem lén trang cá nhân.' },
  { id: 'nhie-7', text: 'Tôi chưa từng hát karaoke lạc nhịp đến mức bạn bè phải giấu điều khiển.' },
  { id: 'nhie-8', text: 'Tôi chưa từng đặt đồ ăn khuya lúc 1–2 giờ sáng rồi ngủ quên mất người giao hàng.' },
  { id: 'nhie-9', text: 'Tôi chưa từng đi nhầm nhà vệ sinh hoặc nhầm bàn khi quán quá đông.' },
  { id: 'nhie-10', text: 'Tôi chưa từng "lên tiếng" chê ai đó rồi mới phát hiện họ đang đứng ngay sau lưng.' },
  { id: 'nhie-11', text: 'Tôi chưa từng tuyên bố "từ mai bỏ nhậu" rồi cuối tuần lại ngồi đúng quán cũ.' },
  { id: 'nhie-12', text: 'Tôi chưa từng lén đổ bớt nước/bia vào chậu cây hoặc ly đá khi bị ép quá đà.' },
  { id: 'nhie-13', text: 'Tôi chưa từng gửi nhầm tin nhắn nói xấu vào chính nhóm có mặt người đó.' },
  { id: 'nhie-14', text: 'Tôi chưa từng đi tăng 3 tới sáng mà hôm sau vẫn đi làm bình thường như không có gì.' },
  { id: 'nhie-15', text: 'Tôi chưa từng khóc lóc hoặc tâm sự chuyện đời cực sến lúc hơi ngà ngà.' },
  { id: 'nhie-16', text: 'Tôi chưa từng lén chụp ảnh dìm hàng bạn thân đang ngủ gục.' },
  { id: 'nhie-17', text: 'Tôi chưa từng nhận lời đi chơi cho có rồi phút cuối nhắn tin hủy kèo.' },
  { id: 'nhie-18', text: 'Tôi chưa từng thử pha trộn hai loại đồ uống kỳ quặc với nhau chỉ để xem mùi vị ra sao.' },
  { id: 'nhie-19', text: 'Tôi chưa từng mất đồ (mũ bảo hiểm, áo khoác, chìa khóa) sau một buổi tiệc.' },
  { id: 'nhie-20', text: 'Tôi chưa từng đọc nhầm tên hoặc nhầm mặt một người quen ngoài đường.' },
  { id: 'nhie-21', text: 'Tôi chưa từng giữ im lặng hoàn toàn dù biết đứa bạn đang kể sai sự thật.' },
  { id: 'nhie-22', text: 'Tôi chưa từng ngồi chờ cả tiếng ngoài quán vì là người duy nhất đến đúng giờ.' },
  { id: 'nhie-23', text: 'Tôi chưa từng hứa "chia tiền đều" rồi quên chuyển khoản tới tận tuần sau.' },
  { id: 'nhie-24', text: 'Tôi chưa từng đặt báo thức 5 cái liên tiếp mỗi 5 phút mà vẫn ngủ quên.' },
  { id: 'nhie-25', text: 'Tôi chưa từng cãi nhau hăng say với bạn bè về một chủ đề vô thưởng vô phạt.' },
  { id: 'nhie-26', text: 'Tôi chưa từng đi ăn buffet hoặc lẩu mà ăn đến mức phải mở khuy quần.' },
  { id: 'nhie-27', text: 'Tôi chưa từng giả vờ bận nghe điện thoại để né chạm mặt người quen ngoài đường.' },
  { id: 'nhie-28', text: 'Tôi chưa từng kể một bí mật của bạn mình cho người khác chỉ vì lỡ miệng lúc vui.' },
  { id: 'nhie-29', text: 'Tôi chưa từng ngủ quên trên xe ôm công nghệ hoặc taxi lúc đi tiệc về.' },
  { id: 'nhie-30', text: 'Tôi chưa từng cảm thấy hạnh phúc đơn giản chỉ vì được ngồi tụ tập hết mình với hội bạn như hôm nay.' },
  { id: 'nhie-31', text: 'Tôi chưa từng giành trả tiền rồi sáng hôm sau kiểm tra số dư tài khoản mà giật mình.' },
  { id: 'nhie-32', text: 'Tôi chưa từng bấm "Uống 1 ngụm" trong trò này chỉ vì muốn giữ nhịp vui cùng cả bàn.' }
];

export const PARANOIA_DECK: ReadonlyArray<{ id: string; text: string }> = [
  { id: 'par-1', text: 'Ai trong bàn này có nguy cơ cao nhất gửi nhầm tin nhắn "nói xấu" cho chính nhân vật chính?' },
  { id: 'par-2', text: 'Ai là người hay thả thính dạo khéo nhất nhưng luôn giả vờ ngây thơ?' },
  { id: 'par-3', text: 'Ai trong bàn có thể biến mất khỏi nhóm đầu tiên sau tăng 2 mà không nhắn một câu?' },
  { id: 'par-4', text: 'Ai là người giữ nhiều bí mật chấn động của cả hội nhất?' },
  { id: 'par-5', text: 'Ai trên bàn này là người dễ xiêu lòng quay lại với người yêu cũ nhất nếu được nhắn lúc 1 giờ sáng?' },
  { id: 'par-6', text: 'Ai có gu người yêu kỳ lạ hoặc khó đoán nhất trong nhóm?' },
  { id: 'par-7', text: 'Ai là người hay nói "tôi không say đâu" nhưng 15 phút sau ôm bồn hoặc ngủ gục?' },
  { id: 'par-8', text: 'Nếu cả nhóm cùng đi show hẹn hò, ai sẽ là người bị loại từ vòng gửi xe vì quá "vô tri"?' },
  { id: 'par-9', text: 'Ai là người tiêu tiền hoang nhất mỗi khi nhận lương nhưng cuối tháng than nghèo nhất?' },
  { id: 'par-10', text: 'Ai trong bàn đang giấu một kỹ năng hoặc tài lẻ ngầm khiến cả hội ngã ngửa nếu biết?' },
  { id: 'par-11', text: 'Ai có lịch sử tìm kiếm trên điện thoại hài hước hoặc khó giải thích nhất?' },
  { id: 'par-12', text: 'Ai là người hay quên ví, quên điện thoại hoặc đánh rơi đồ nhất sau cuộc vui?' },
  { id: 'par-13', text: 'Ai trong bàn dễ lỡ miệng spoil kết thúc phim hoặc tiết lộ bất ngờ sinh nhật nhất?' },
  { id: 'par-14', text: 'Ai là người trông hiền lành nhất nhưng khi chơi trò tâm lý lại "lươn" nhất bàn?' },
  { id: 'par-15', text: 'Ai là người có khả năng cao nhất bất ngờ lấy chồng/vợ đầu tiên trong năm tới?' },
  { id: 'par-16', text: 'Ai trong bàn hay chụp ảnh dìm hàng bạn bè rồi giữ làm "tư liệu mật" nhiều nhất?' },
  { id: 'par-17', text: 'Ai là người mà bạn tin tưởng giao mật khẩu điện thoại cho giữ 1 ngày nhất?' },
  { id: 'par-18', text: 'Ai trên bàn này hay "sống ảo" chỉnh ảnh kỹ nhất trước khi đăng story?' },
  { id: 'par-19', text: 'Ai là người dễ nổi máu ăn thua nhất dù chỉ chơi trò vui nhẹ nhàng?' },
  { id: 'par-20', text: 'Ai trong bàn có thể ăn hết phần mồi ngon nhất khi mọi người đang mải nâng ly?' },
  { id: 'par-21', text: 'Ai là người từng có tin nhắn hoặc biệt danh "sến" nhất thời còn đi học?' },
  { id: 'par-22', text: 'Ai có khả năng cao nhất đổi nghề làm diễn viên hài hoặc KOL triệu view?' },
  { id: 'par-23', text: 'Ai trong bàn hay trì hoãn "5 phút nữa tới nơi" thành 45 phút nhất?' },
  { id: 'par-24', text: 'Ai là người thường xuyên làm "quân sư tình yêu" cho người khác dù mình vẫn ế?' },
  { id: 'par-25', text: 'Ai trên bàn này mà bạn thấy hợp làm sếp (hoặc... làm trùm giang hồ) nhất?' },
  { id: 'par-26', text: 'Ai là người hay hát sung nhất quán karaoke dù lệch tông từ nốt đầu tiên?' },
  { id: 'par-27', text: 'Ai trong bàn dễ bị dụ tham gia thử thách liều nhất chỉ bằng một câu khích?' },
  { id: 'par-28', text: 'Ai là người nhớ rõ sinh nhật và chuyện cũ của bạn bè nhất?' },
  { id: 'par-29', text: 'Ai trên bàn này lúc bình thường ít nói nhất nhưng nhậu vào lại kể chuyện xuyên màn đêm?' },
  { id: 'par-30', text: 'Ai là người mà bạn nghĩ cả bàn nên cùng nhau bóc phốt nhiều hơn tối nay?' },
  { id: 'par-31', text: 'Ai là người dễ kết bạn với người lạ ở bàn bên cạnh nhanh nhất?' },
  { id: 'par-32', text: 'Ai trong bàn có ánh mắt "đáng nghi" nhất mỗi khi chơi Gián Điệp?' }
];

export function shuffleArray<T>(items: readonly T[]): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}
