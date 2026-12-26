import prisma from '@/lib/prisma'

const pad = n => String(n).padStart(2, '0')

export function getMonthCutoff(year, month) {
  const prevMonth = month === 0 ? 12 : month
  const prevYear  = month === 0 ? year - 1 : year
  const currMonth = month + 1
  return {
    start: new Date(`${prevYear}-${pad(prevMonth)}-20T00:00:00+07:00`),
    end:   new Date(`${year}-${pad(currMonth)}-19T23:59:59.999+07:00`),
  }
}

/**
 * Hitung kasAwal untuk bulan tertentu.
 * - Jika ada record manual di monthlyKas → pakai langsung.
 * - Jika tidak → hitung dari kasAkhir bulan sebelumnya (rekursif mundur).
 * - Batas rekursi: maxDepth (default 24 bulan) untuk mencegah infinite loop.
 */
export async function computeKasAwal(year, month, allKasRecords, depth = 0) {
  if (depth > 24) return 0

  // Cek record manual
  const record = allKasRecords.find(k => k.year === year && k.month === month)
  if (record != null) return record.kasAwal

  // Tidak ada record manual → hitung dari kasAkhir bulan sebelumnya
  const prevMonth = month === 0 ? 11 : month - 1
  const prevYear  = month === 0 ? year - 1 : year
  const { start, end } = getMonthCutoff(prevYear, prevMonth)

  const [tx, exp, hutang, payments, setor, modal] = await Promise.all([
    prisma.transaction.aggregate({
      where: { createdAt: { gte: start, lte: end }, status: 'COMPLETED', deletedAt: null },
      _sum: { total: true },
    }),
    prisma.expense.aggregate({
      where: { date: { gte: start, lte: end } },
      _sum: { total: true },
    }),
    prisma.hutang.findMany({
      where: { tanggal: { gte: start, lte: end } },
      select: { jenis: true, jumlah: true },
    }),
    prisma.hutangPayment.findMany({
      where: { tanggal: { gte: start, lte: end } },
      select: { jumlah: true, hutang: { select: { jenis: true } } },
    }),
    prisma.setorTunai.aggregate({
      where: { tanggal: { gte: start, lte: end } },
      _sum: { jumlah: true },
    }),
    prisma.tambahModal.aggregate({
      where: { tanggal: { gte: start, lte: end } },
      _sum: { jumlah: true },
    }),
  ])

  // Cek apakah bulan sebelumnya punya data sama sekali
  const prevRev = tx._sum.total || 0
  const prevExp = exp._sum.total || 0
  const hasData = prevRev > 0 || prevExp > 0 || hutang.length > 0 || payments.length > 0

  // Jika tidak ada data dan tidak ada record manual, stop rekursi
  const prevKasRecord = allKasRecords.find(k => k.year === prevYear && k.month === prevMonth)
  if (!hasData && prevKasRecord == null) return 0

  const prevKasAwal     = await computeKasAwal(prevYear, prevMonth, allKasRecords, depth + 1)
  const hutangMasuk     = hutang.filter(h => h.jenis === 'HUTANG').reduce((s, h) => s + h.jumlah, 0)
  const piutangMasuk    = hutang.filter(h => h.jenis === 'PIUTANG').reduce((s, h) => s + h.jumlah, 0)
  const bayarHutang     = payments.filter(p => p.hutang?.jenis === 'HUTANG').reduce((s, p) => s + p.jumlah, 0)
  const terimaPiutang   = payments.filter(p => p.hutang?.jenis === 'PIUTANG').reduce((s, p) => s + p.jumlah, 0)
  const setorTotal      = setor._sum.jumlah || 0
  const modalTotal      = modal._sum.jumlah || 0

  return prevKasAwal + prevRev - prevExp + hutangMasuk - piutangMasuk - bayarHutang + terimaPiutang - setorTotal + modalTotal
}
