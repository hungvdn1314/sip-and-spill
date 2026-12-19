import type { RoomSnapshot } from '../../../shared/types';

export interface PartyAward {
  id: string;
  title: string;
  winnerName: string;
  detail: string;
  accent: 'ember' | 'champagne' | 'emerald';
}

export function computePartyAwards(room: RoomSnapshot): PartyAward[] {
  const awards: PartyAward[] = [];
  const stats = room.partyStats;
  const players = room.players;
  if (players.length === 0) return awards;

  const findName = (id: string | null) =>
    players.find((p) => p.id === id)?.nickname ?? 'Ẩn danh';

  const pickTopFromRecord = (
    record: Record<string, number> | undefined
  ): { playerId: string; count: number } | null => {
    if (!record) return null;
    let bestId: string | null = null;
    let bestCount = 0;
    for (const [pid, count] of Object.entries(record)) {
      if (count > bestCount && players.some((p) => p.id === pid)) {
        bestId = pid;
        bestCount = count;
      }
    }
    return bestId && bestCount > 0 ? { playerId: bestId, count: bestCount } : null;
  };

  // 1. Most Likely Target
  const topTarget = pickTopFromRecord(stats?.mostLikelyTargetByPlayerId);
  if (topTarget) {
    awards.push({
      id: 'top-target',
      title: 'Tâm Điểm Bóc Phốt',
      winnerName: findName(topTarget.playerId),
      detail: `${topTarget.count} lần bị cả bàn réo tên`,
      accent: 'champagne'
    });
  }

  // 2. Cheers Master
  const topCheers = pickTopFromRecord(stats?.cheersByPlayerId);
  if (topCheers) {
    awards.push({
      id: 'top-cheers',
      title: 'Thánh Hô 1-2-3 Zô!',
      winnerName: findName(topCheers.playerId),
      detail: `${topCheers.count} lần khơi mào nâng ly`,
      accent: 'ember'
    });
  }

  // 3. Reflex King (Lá 5)
  const topFastest = pickTopFromRecord(stats?.reflexFastestByPlayerId);
  if (topFastest) {
    awards.push({
      id: 'top-reflex',
      title: 'Tay Chạm Ánh Sáng',
      winnerName: findName(topFastest.playerId),
      detail: `${topFastest.count} lần top 1 Bàn Tay Nhanh`,
      accent: 'emerald'
    });
  }

  // 4. Spy Master
  const topSpy = pickTopFromRecord(stats?.spyWinsByPlayerId);
  if (topSpy && awards.length < 4) {
    awards.push({
      id: 'top-spy',
      title: 'Bậc Thầy Diễn Xuất',
      winnerName: findName(topSpy.playerId),
      detail: `${topSpy.count} lần phe ẩn danh lật kèo`,
      accent: 'champagne'
    });
  }

  // 5. Fallback non-sip award if fewer than 1 event recorded
  if (awards.length === 0) {
    const hostPlayer = players.find((p) => p.isHost) ?? players[0];
    awards.push({
      id: 'party-captain',
      title: 'Đội Trưởng Khai Tiệc',
      winnerName: hostPlayer.nickname,
      detail: `Cầm trịch ${stats?.roundsPlayed ?? 0} vòng cùng ${players.length} chiến hữu`,
      accent: 'ember'
    });
  }

  return awards.slice(0, 4);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function renderPartyRecapPng(
  room: RoomSnapshot,
  awards: PartyAward[]
): Promise<Blob> {
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ xuất ảnh Canvas.');
  }

  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#181116');
  bg.addColorStop(0.45, '#0D0C0F');
  bg.addColorStop(1, '#151218');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(width / 2, 160, 40, width / 2, 160, 620);
  glow.addColorStop(0, 'rgba(224, 69, 34, 0.28)');
  glow.addColorStop(1, 'rgba(224, 69, 34, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, 860);

  drawRoundedRect(ctx, 48, 48, width - 96, height - 96, 40);
  ctx.strokeStyle = 'rgba(242, 210, 162, 0.28)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = 'rgba(224, 69, 34, 0.22)';
  drawRoundedRect(ctx, 96, 110, 340, 56, 28);
  ctx.fill();
  ctx.fillStyle = '#FF9C84';
  ctx.font = '700 24px sans-serif';
  ctx.fillText('SIP & SPILL  ·  PARTY WRAPPED', 124, 146);

  ctx.fillStyle = '#FAF5EC';
  ctx.font = '800 74px "Playfair Display", "Times New Roman", "Noto Serif", serif';
  ctx.fillText('Tổng Kết Bàn Tiệc', 96, 248);

  ctx.fillStyle = '#B7AEBF';
  ctx.font = '600 30px sans-serif';
  const rounds = room.partyStats?.roundsPlayed ?? 0;
  ctx.fillText(
    `Mã bàn ${room.code}  ·  ${room.players.length} chiến hữu  ·  ${rounds} vòng chơi`,
    96,
    305
  );

  let cursorY = 380;
  if (awards.length > 0) {
    ctx.fillStyle = '#F2D2A2';
    ctx.font = '700 26px sans-serif';
    ctx.fillText('DANH HIỆU ĐÊM TIỆC', 96, cursorY);
    cursorY += 28;

    for (const award of awards) {
      drawRoundedRect(ctx, 96, cursorY, width - 192, 138, 24);
      ctx.fillStyle = '#17151D';
      ctx.fill();
      ctx.strokeStyle =
        award.accent === 'ember'
          ? 'rgba(224, 69, 34, 0.55)'
          : award.accent === 'champagne'
            ? 'rgba(242, 210, 162, 0.45)'
            : 'rgba(34, 197, 94, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle =
        award.accent === 'ember'
          ? '#FF9C84'
          : award.accent === 'champagne'
            ? '#F2D2A2'
            : '#86EFAC';
      ctx.font = '700 24px sans-serif';
      ctx.fillText(award.title.toUpperCase(), 132, cursorY + 46);

      ctx.fillStyle = '#FAF5EC';
      ctx.font = '800 38px "Playfair Display", "Times New Roman", "Noto Serif", serif';
      ctx.fillText(award.winnerName, 132, cursorY + 94);

      ctx.fillStyle = '#B7AEBF';
      ctx.font = '500 24px sans-serif';
      ctx.fillText(award.detail, 132, cursorY + 124);

      cursorY += 158;
    }
  }

  // Party Lineup Section (no sips)
  cursorY += 28;
  ctx.fillStyle = '#F2D2A2';
  ctx.font = '700 26px sans-serif';
  ctx.fillText('ĐỘI HÌNH THAM GIA', 96, cursorY);
  cursorY += 28;

  room.players.slice(0, 7).forEach((player, idx) => {
    drawRoundedRect(ctx, 96, cursorY, width - 192, 84, 20);
    ctx.fillStyle = player.isHost ? 'rgba(224, 69, 34, 0.16)' : '#17151D';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = player.isHost ? '#FF9C84' : '#B7AEBF';
    ctx.font = '700 28px monospace';
    ctx.fillText(`#${idx + 1}`, 128, cursorY + 52);

    ctx.fillStyle = '#FAF5EC';
    ctx.font = '700 30px sans-serif';
    const label = player.nickname;
    ctx.fillText(label, 210, cursorY + 52);

    if (player.isHost) {
      ctx.fillStyle = '#F2D2A2';
      ctx.font = '700 24px sans-serif';
      const badge = 'CHỦ BÀN';
      const metrics = ctx.measureText(badge);
      ctx.fillText(badge, width - 132 - metrics.width, cursorY + 52);
    }

    cursorY += 98;
  });

  ctx.fillStyle = '#847A8F';
  ctx.font = '500 24px sans-serif';
  ctx.fillText('Sip & Spill · Velvet Cocktail Salon', 96, height - 96);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Không thể tạo ảnh PNG.'));
      }
    }, 'image/png');
  });
}

export async function shareOrDownloadRecap(
  blob: Blob,
  roomCode: string
): Promise<'shared' | 'downloaded'> {
  const filename = `sip-and-spill-${roomCode}.png`;
  const file = new File([blob], filename, { type: 'image/png' });

  const nav = typeof navigator !== 'undefined' ? navigator : null;
  if (
    nav &&
    typeof nav.share === 'function' &&
    (!nav.canShare || nav.canShare({ files: [file] }))
  ) {
    try {
      await nav.share({
        title: `Tổng kết bàn ${roomCode} — Sip & Spill`,
        text: `Tổng kết đêm tiệc tại Sip & Spill (Bàn ${roomCode})`,
        files: [file]
      });
      return 'shared';
    } catch {
      // Fallback to direct download if share canceled or rejected
    }
  }

  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  return 'downloaded';
}
