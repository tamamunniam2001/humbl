import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { verifyAuth } from '@/lib/auth'

export async function GET(req) {
  const { error } = verifyAuth(req)
  if (error) return error

  const { searchParams } = new URL(req.url)
  const now = new Date()

  const mode = searchParams.get('mode') || 'month'
  const year = searchParams.get('year') ? Number(searchParams.get('year')) : now.getFullYear()

  // Untuk bulan: jika tidak ada parameter, default ke bulan sekarang WIB sesuai cut-off tgl 20
  const wibNow = new Date(now.getTime() + 7 * 60 * 60 * 1000)
  const defaultMonth = wibNow.getUTCDate() > 20 ? (wibNow.getUTCMonth() + 1) % 12 : wibNow.getUTCMonth()
  const month = searchParams.get('month') !== null && searchParams.get('month') !== ''
    ? Number(searchParams.get('month'))
    : defaultMonth

  // Cut-off bulanan per tanggal 20: misal Oktober (month = 9) -> 20 September s/d 20 Oktober
  const pad = n => String(n).padStart(2, '0')
  const prevMonth = month === 0 ? 12 : month
  const prevYear = month === 0 ? year - 1 : year
  const currMonth = month + 1

  // Range bulan sebelumnya (untuk auto-hitung kas awal)
  const prevPrevMonth = prevMonth === 1 ? 12 : prevMonth - 1
  const prevPrevYear = prevMonth === 1 ? prevYear - 1 : prevYear
  const prevRangeStart = new Date(`${prevPrevYear}-${pad(prevPrevMonth)}-20T00:00:00+07:00`)
  const prevRangeEnd = new Date(`${prevYear}-${pad(prevMonth)}-19T23:59:59.999+07:00`)

  const rangeStart = mode === 'year'
    ? new Date(`${year - 1}-12-20T00:00:00+07:00`)
    : new Date(`${prevYear}-${pad(prevMonth)}-20T00:00:00+07:00`)

  const rangeEnd = mode === 'year'
    ? new Date(`${year}-12-19T23:59:59.999+07:00`)
    : new Date(`${year}-${pad(currMonth)}-19T23:59:59.999+07:00`)

  const [salesRaw, expRaw, kasData, prevMonthSales, prevMonthExp, prevHutangBulan, prevPaymentsBulan, hutangBulanIni, currPaymentsBulan, hutangBelumLunas, setorTunaiRow, setorTunaiPrevRow, tambahModalRow, tambahModalPrevRow] = await Promise.all([
    prisma.orderItem.findMany({
      where: { transaction: { status: 'COMPLETED', deletedAt: null, createdAt: { gte: rangeStart, lte: rangeEnd } } },
      select: {
        category: true, subtotal: true,
        transaction: { select: { createdAt: true, total: true, items: { select: { subtotal: true } } } },
        product: { select: { category: { select: { name: true } } } },
      },
    }),
    prisma.expenseDetail.findMany({
      where: { expense: { date: { gte: rangeStart, lte: rangeEnd } } },
      select: {
        category: true, subtotal: true,
        expense: { select: { date: true } },
        expenseItem: { select: { category: true } },
      },
    }),
    prisma.monthlyKas.findMany({ where: { OR: [{ year }, { year: year - 1 }] } }),
    // Untuk auto-hitung kas awal dari kas akhir bulan sebelumnya
    mode === 'month' ? prisma.transaction.aggregate({
      where: { status: 'COMPLETED', deletedAt: null, createdAt: { gte: prevRangeStart, lte: prevRangeEnd } },
      _sum: { total: true },
    }) : Promise.resolve(null),
    mode === 'month' ? prisma.expense.aggregate({
      where: { date: { gte: prevRangeStart, lte: prevRangeEnd } },
      _sum: { total: true },
    }) : Promise.resolve(null),
    mode === 'month' ? prisma.hutang.findMany({
      where: { tanggal: { gte: prevRangeStart, lte: prevRangeEnd } },
      select: { jenis: true, jumlah: true },
    }) : Promise.resolve([]),
    mode === 'month' ? prisma.hutangPayment.findMany({
      where: { tanggal: { gte: prevRangeStart, lte: prevRangeEnd } },
      select: { jumlah: true, hutang: { select: { jenis: true } } },
    }) : Promise.resolve([]),
    mode === 'month' ? prisma.hutang.findMany({
      where: { tanggal: { gte: rangeStart, lte: rangeEnd } },
      select: { jenis: true, jumlah: true },
    }) : Promise.resolve([]),
    mode === 'month' ? prisma.hutangPayment.findMany({
      where: { tanggal: { gte: rangeStart, lte: rangeEnd } },
      select: { jumlah: true, hutang: { select: { jenis: true } } },
    }) : Promise.resolve([]),
    prisma.hutang.findMany({ where: { status: 'BELUM_LUNAS' }, select: { jenis: true, sisaHutang: true } }),
    prisma.setorTunai.aggregate({ where: { tanggal: { gte: rangeStart, lte: rangeEnd } }, _sum: { jumlah: true } }),
    mode === 'month' ? prisma.setorTunai.aggregate({
      where: { tanggal: { gte: prevRangeStart, lte: prevRangeEnd } },
      _sum: { jumlah: true },
    }) : Promise.resolve(null),
    prisma.tambahModal.aggregate({ where: { tanggal: { gte: rangeStart, lte: rangeEnd } }, _sum: { jumlah: true } }),
    mode === 'month' ? prisma.tambahModal.aggregate({
      where: { tanggal: { gte: prevRangeStart, lte: prevRangeEnd } },
      _sum: { jumlah: true },
    }) : Promise.resolve(null),
  ])

  // Konversi UTC ke WIB — kembalikan month (0-11) dan date (1-31)
  function toWIB(d) {
    const wib = new Date(new Date(d).getTime() + 7 * 60 * 60 * 1000)
    return { month: wib.getUTCMonth(), date: wib.getUTCDate(), time: wib.getTime(), fullYear: wib.getUTCFullYear() }
  }

  // Kolom: untuk year = bulan (key: 0-11), untuk month = minggu (key: 1-4)
  const MONTHS = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des']
  const cols = mode === 'year'
    ? Array.from({ length: 12 }, (_, i) => ({ key: i, label: MONTHS[i] }))
    : [{ key: 1, label: 'Mg1' }, { key: 2, label: 'Mg2' }, { key: 3, label: 'Mg3' }, { key: 4, label: 'Mg4' }]

  function getColKey(rawDate) {
    if (mode === 'year') {
      const { month: m, date: d } = toWIB(rawDate)
      return d >= 20 ? (m + 1) % 12 : m
    }
    // mode === 'month': periode 20 bulan lalu s/d 20 bulan ini (~30-31 hari) dibagi 4 minggu
    const t = new Date(rawDate).getTime()
    const diffDays = Math.floor((t - rangeStart.getTime()) / (24 * 60 * 60 * 1000))
    if (diffDays < 7) return 1
    if (diffDays < 14) return 2
    if (diffDays < 21) return 3
    return 4
  }

  function effectiveTotal(itemSubtotal, txTotal, txSubtotalSum) {
    if (!txSubtotalSum || txSubtotalSum === 0) return itemSubtotal
    if (txSubtotalSum === txTotal) return itemSubtotal
    return itemSubtotal * txTotal / txSubtotalSum
  }

  // Build tabel — key selalu number agar konsisten dengan frontend
  function buildTable(items, getCat) {
    const map = {}
    items.forEach(item => {
      const cat = getCat(item) || 'Lainnya'
      const col = getColKey(item._date)
      if (!map[cat]) map[cat] = {}
      const txSubtotalSum = item.transaction?.items?.reduce((s, i) => s + i.subtotal, 0) ?? item.subtotal
      const eff = item.transaction?.items ? effectiveTotal(item.subtotal, item.transaction.total, txSubtotalSum) : item.subtotal
      map[cat][col] = (map[cat][col] || 0) + eff
    })
    return Object.entries(map)
      .map(([cat, colMap]) => ({
        cat,
        cols: colMap,
        total: Object.values(colMap).reduce((s, v) => s + v, 0),
      }))
      .sort((a, b) => b.total - a.total)
  }

  const salesItems = salesRaw.map(i => ({ ...i, _date: i.transaction.createdAt }))
  const expItems = expRaw.map(i => ({ ...i, _date: i.expense.date }))

  const salesTable = buildTable(salesItems, i => i.product?.category?.name || (i.category && i.category.trim()) || 'Lainnya')
  const expTable = buildTable(expItems, i => i.expenseItem?.category || i.category)

  // Total per kolom — key tetap number
  function colTotals(table) {
    const totals = {}
    table.forEach(({ cols: colMap }) => {
      Object.entries(colMap).forEach(([k, v]) => {
        const numKey = Number(k)
        totals[numKey] = (totals[numKey] || 0) + v
      })
    })
    return totals
  }

  // Hitung kasAwal: jika sudah di-set manual pakai itu, jika 0 auto dari kas akhir bulan sebelumnya
  let kasAwal
  if (mode === 'year') {
    kasAwal = kasData.reduce((s, k) => s + k.kasAwal, 0)
  } else {
    const savedKas = kasData.find(k => k.month === month && k.year === year)
    if (savedKas != null) {
      kasAwal = savedKas.kasAwal
    } else {
      // Auto: hitung dari kasAkhir bulan sebelumnya (include hutang/piutang)
      const prevMonthIdx = month === 0 ? 11 : month - 1
      const prevMonthYear = month === 0 ? year - 1 : year
      const prevKasRow = kasData.find(k => k.month === prevMonthIdx && k.year === prevMonthYear)
      const prevKasAwal = prevKasRow?.kasAwal ?? 0
      const prevSalesTotal = prevMonthSales?._sum?.total || 0
      const prevExpTotal = prevMonthExp?._sum?.total || 0
      const prevHutangMasuk = prevHutangBulan.filter(h => h.jenis === 'HUTANG').reduce((s, h) => s + h.jumlah, 0)
      const prevPiutangMasuk = prevHutangBulan.filter(h => h.jenis === 'PIUTANG').reduce((s, h) => s + h.jumlah, 0)
      const prevBayarHutang = prevPaymentsBulan.filter(p => p.hutang?.jenis === 'HUTANG').reduce((s, p) => s + p.jumlah, 0)
      const prevTerimaPiutang = prevPaymentsBulan.filter(p => p.hutang?.jenis === 'PIUTANG').reduce((s, p) => s + p.jumlah, 0)
      const prevSetorTunai = setorTunaiPrevRow?._sum?.jumlah || 0
      const prevTambahModal = tambahModalPrevRow?._sum?.jumlah || 0
      kasAwal = prevKasAwal + prevSalesTotal - prevExpTotal + prevHutangMasuk - prevPiutangMasuk - prevBayarHutang + prevTerimaPiutang - prevSetorTunai + prevTambahModal
    }
  }

  // Hutang/piutang
  const hutangMasuk = hutangBulanIni.filter(h => h.jenis === 'HUTANG').reduce((s, h) => s + h.jumlah, 0)
  const piutangMasuk = hutangBulanIni.filter(h => h.jenis === 'PIUTANG').reduce((s, h) => s + h.jumlah, 0)
  const bayarHutang = currPaymentsBulan.filter(p => p.hutang?.jenis === 'HUTANG').reduce((s, p) => s + p.jumlah, 0)
  const terimaPiutang = currPaymentsBulan.filter(p => p.hutang?.jenis === 'PIUTANG').reduce((s, p) => s + p.jumlah, 0)
  const sisaHutangTotal = hutangBelumLunas.filter(h => h.jenis === 'HUTANG').reduce((s, h) => s + h.sisaHutang, 0)
  const sisaPiutangTotal = hutangBelumLunas.filter(h => h.jenis === 'PIUTANG').reduce((s, h) => s + h.sisaHutang, 0)

  const setorTunaiTotal = setorTunaiRow._sum.jumlah || 0
  const tambahModalTotal = tambahModalRow._sum.jumlah || 0

  return NextResponse.json({
    cols,
    salesTable,
    expTable,
    salesTotals: colTotals(salesTable),
    expTotals: colTotals(expTable),
    kasAwal,
    setorTunai: setorTunaiTotal,
    tambahModal: tambahModalTotal,
    hutang: { hutangMasuk, piutangMasuk, bayarHutang, terimaPiutang, sisaHutangTotal, sisaPiutangTotal },
    mode,
    month,
    year,
    cutoff: {
      from: rangeStart.toISOString().slice(0, 10),
      to: rangeEnd.toISOString().slice(0, 10),
    },
  })
}
