import type { AvatarId, DeepTalkTopic, GameId, MoodId } from './types';

export const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const ROOM_CODE_LENGTH = 5;
export const MAX_PLAYERS_PER_ROOM = 20;
export const MAX_FEED_ITEMS = 80;
export const MAX_NICKNAME_LENGTH = 20;
export const MAX_SHOUT_LENGTH = 140;
export const MAX_RULE_LENGTH = 120;
export const MAX_CUSTOM_PROMPT_LENGTH = 120;
export const CHEERS_COOLDOWN_MS = 2000;

export const AVATAR_OPTIONS: ReadonlyArray<{ id: AvatarId; label: string; color: string }> = [
  { id: 'crown', label: 'Chủ Tiệc', color: '#F59E0B' },
  { id: 'flame', label: 'Bốc Lửa', color: '#EF4444' },
  { id: 'sparkles', label: 'Lấp Lánh', color: '#FBBF24' },
  { id: 'music', label: 'Sôi Động', color: '#38BDF8' },
  { id: 'beer', label: 'Cạn Ly', color: '#F97316' },
  { id: 'dice', label: 'Hên Xui', color: '#22C55E' },
  { id: 'star', label: 'Ngôi Sao', color: '#EAB308' },
  { id: 'zap', label: 'Tia Chớp', color: '#FB7185' }
];

export const MOOD_OPTIONS: ReadonlyArray<{ id: MoodId; label: string }> = [
  { id: 'hyped', label: 'Đang sung' },
  { id: 'hungry', label: 'Cần mồi' },
  { id: 'chill', label: 'Giữ nhịp' },
  { id: 'all_in', label: 'Tới bến' }
];

export const DEEP_TALK_TOPICS: ReadonlyArray<{ id: DeepTalkTopic; label: string }> = [
  { id: 'all', label: 'Tất Cả' },
  { id: 'year_review', label: 'Năm Qua' },
  { id: 'friendship', label: 'Hội Bạn' },
  { id: 'love', label: 'Tình Yêu' },
  { id: 'self', label: 'Bản Thân' },
  { id: 'future', label: 'Năm Mới' }
];

export const GAME_CATALOG: ReadonlyArray<{
  id: GameId;
  title: string;
  subtitle: string;
  description: string;
  badge: string;
}> = [
  {
    id: 'kings_cup',
    title: 'Bài Hoàng Đế',
    subtitle: 'Bộ 52 Lá',
    description: 'Rút hết bộ 52 lá theo lượt, đặt luật bàn nhậu, bắt đồng minh và đấu Ly Vua.',
    badge: '52 Lá'
  },
  {
    id: 'truth_or_dare',
    title: 'Thật Hay Thách',
    subtitle: 'Khởi Động & Tới Bến',
    description: 'Chọn nói thật hay nhận thử thách; không làm nổi thì tự giác nâng ly.',
    badge: '2 Cấp Độ'
  },
  {
    id: 'most_likely',
    title: 'Ai Là Người...?',
    subtitle: 'Bình Chọn Cả Bàn',
    description: 'Bỏ phiếu kín xem ai hợp câu hỏi nhất, lật kèo cùng lúc và chốt ly.',
    badge: 'Cả Bàn'
  },
  {
    id: 'never_have_i_ever',
    title: 'Tôi Chưa Từng...',
    subtitle: 'Khui Chuyện Cũ',
    description: 'Ai từng làm thì bấm uống 1 ngụm, chưa từng thì an toàn giữ nhịp.',
    badge: 'Khai Thật'
  },
  {
    id: 'undercover_spy',
    title: 'Gián Điệp Bàn Nhậu',
    subtitle: 'Chia Phe Bí Mật',
    description: 'Mỗi máy nhận từ khóa bí mật riêng, mô tả khéo léo và bỏ phiếu tìm Gián Điệp ẩn mình.',
    badge: 'Chọn Phe'
  },
  {
    id: 'deep_talk',
    title: 'Tâm Sự Đêm Khuya',
    subtitle: '105 Câu Hỏi Sâu',
    description: 'Bộ bài lật từng lá với hơn 100 câu hỏi chia sẻ sâu theo 5 chủ đề cho cả bàn.',
    badge: 'Deep Talk'
  }
];
