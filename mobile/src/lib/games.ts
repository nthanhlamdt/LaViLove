import type { Game } from './api';

/** Một dòng tóm tắt kết quả ván chơi */
export function resultLine(g: Game, partnerName: string) {
  const r = g.result;
  if (!r) return '';
  if (r.similarityPercent !== null) return `Giống nhau ${r.similarityPercent}%`;
  if (r.myScore !== null && r.partnerScore !== null) {
    const who = r.myScore === r.partnerScore ? 'Hoà!' : r.myScore > r.partnerScore ? 'Bạn thắng 🏆' : `${partnerName} thắng 🏆`;
    return `Bạn ${r.myScore} · ${partnerName} ${r.partnerScore} · ${who}`;
  }
  return 'Xem câu trả lời của nhau';
}
