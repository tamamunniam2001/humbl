import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { verifyAuth } from '@/lib/auth'

const pad = n => String(n).padStart(2, '0')

function getCutoff(year, month) {
  const prevMonth = month === 0 ? 12 : month
  const prevYear = month === 0 ? year - 1 : year
  const currMonth = month + 1
  return {
    start: new Date(`${prevYear}-${pad(prevMonth)}-20T00:00:00+07:00`),
    end: new Date(`${year}-${pad(currMonth)}-19T23:59:59.999+07:00`),
  }
}

export async function GET(req) {
  const { error } = verifyAuth(req)
  if (error) return error

  const { searchParams } = new URL(req.url)
  const now = new Date()
  const wibNow = new Date(now.getTime() + 7 * 60 * 60 * 1000)
  const wibDay = wibNow.getUTCDate()
  const wibMonth = wibNow.getUTCMonth()
  const wibYear = wibNow.getUTCFullYear()

  let activeMonth = wibMonth
  let activeYear = wibYear
  if (wibDay > 20) {
    if (wibMonth === 11) { activeMonth = 0; activeYear = wibYear + 1 }
    else activeMonth = wibMonth + 1
  }

  const reqMonth = searchParams.get('month') !== null ? Number(searchParams.get('month')) : activeMonth
  const reqYear = searchParams.get('year') !== null ? Number(searchParams.get('year')) : activeYear

  const { start: monthStart, end: monthEnd } = getCutoff(reqYear, reqMonth)
  const prevMonthIdx = reqMonth === 0 ? 11 : reqMonth - 1
  const prevMonthYear = reqMonth === 0 ? reqYear - 1 : reqYear
  const { start: prevStart, end: prevEnd } = getCutoff(prevMonthYear, prevMonthIdx)

  const yearStart = new Date(`${reqYear - 1}-12-20T00:00:00+07:00`)
  const yearEnd = new Date(`${reqYear}-12-19T23:59:59.999+07:00`)

  const todayStr = `${wibYear}-${pad(wibMonth + 1)}-${pad(wibDay)}`
  const todayStart = new Date(`${todayStr}T00:00:00+07:00`)
  const todayEnd = new Date(`${todayStr}T23:59:59.999+07:00`)

  const MONTHS = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des']

  try {
  const [
    txMonth, txPrev, txYear, txToday,
    expMonth, expPrev, expYear, expToday,
    topProductsMonth, topProductsYear,
    allTxMonth, allTxYear,
    expCatMonth, expCatYear,
    expDetailMonth,
    payMethodMonth, payMethodYear,
    salesCatMonth, salesCatYear,
    _unusedMonthlyChart, allExpYear,
    absensiMonth,
    wasteMonth,
    kasData,
    voucherMonth,
    memberTxMonth,
    kasirMonth,
    hutangBulanIni,
    hutangBelumLunas,
    prevHutangBulan,
    prevPayments,
    currPayments,
    setorTunaiMonth,
    setorTunaiPrev,
    tambahModalMonth,
    tambahModalPrev,
    ingredientPurchases,
    ingredientUsageItems,
  ] = await Promise.all([
    prisma.transaction.aggregate({ where: { createdAt: { gte: monthStart, lte: monthEnd }, status: 'COMPLETED', deletedAt: null }, _sum: { total: true, discountAmount: true, voucherDiscount: true, memberDiscount: true }, _count: true }),
    prisma.transaction.aggregate({ where: { createdAt: { gte: prevStart, lte: prevEnd }, status: 'COMPLETED', deletedAt: null }, _sum: { total: true }, _count: true }),
    prisma.transaction.aggregate({ where: { createdAt: { gte: yearStart, lte: yearEnd }, status: 'COMPLETED', deletedAt: null }, _sum: { total: true }, _count: true }),
    prisma.transaction.aggregate({ where: { createdAt: { gte: todayStart, lte: todayEnd }, status: 'COMPLETED', deletedAt: null }, _sum: { total: true }, _count: true }),

    prisma.expense.aggregate({ where: { date: { gte: monthStart, lte: monthEnd } }, _sum: { total: true }, _count: true }),
    prisma.expense.aggregate({ where: { date: { gte: prevStart, lte: prevEnd } }, _sum: { total: true } }),
    prisma.expense.aggregate({ where: { date: { gte: yearStart, lte: yearEnd } }, _sum: { total: true } }),
    prisma.expense.aggregate({ where: { date: { gte: todayStart, lte: todayEnd } }, _sum: { total: true } }),

    prisma.orderItem.findMany({ where: { name: { not: null }, transaction: { createdAt: { gte: monthStart, lte: monthEnd }, status: 'COMPLETED', deletedAt: null } }, select: { name: true, qty: true, subtotal: true } }),
    prisma.orderItem.findMany({ where: { name: { not: null }, transaction: { createdAt: { gte: yearStart, lte: yearEnd }, status: 'COMPLETED', deletedAt: null } }, select: { name: true, qty: true, subtotal: true } }),

    prisma.transaction.findMany({ where: { createdAt: { gte: monthStart, lte: monthEnd }, status: 'COMPLETED', deletedAt: null }, select: { total: true, createdAt: true }, orderBy: { createdAt: 'asc' } }),
    prisma.transaction.findMany({ where: { createdAt: { gte: yearStart, lte: yearEnd }, status: 'COMPLETED', deletedAt: null }, select: { total: true, createdAt: true } }),

    prisma.expenseDetail.findMany({ where: { expense: { date: { gte: monthStart, lte: monthEnd } } }, select: { category: true, subtotal: true, expenseItem: { select: { category: true } } } }),
    prisma.expenseDetail.findMany({ where: { expense: { date: { gte: yearStart, lte: yearEnd } } }, select: { category: true, subtotal: true, expenseItem: { select: { category: true } } } }),

    prisma.expenseDetail.findMany({ where: { expense: { date: { gte: monthStart, lte: monthEnd } } }, select: { name: true, qty: true, satuan: true, subtotal: true, category: true, expenseItem: { select: { category: true } }, expense: { select: { date: true } } }, orderBy: { expense: { date: 'asc' } } }),

    prisma.transaction.groupBy({ by: ['payMethod'], where: { createdAt: { gte: monthStart, lte: monthEnd }, status: 'COMPLETED', deletedAt: null }, _sum: { total: true }, _count: true }),
    prisma.transaction.groupBy({ by: ['payMethod'], where: { createdAt: { gte: yearStart, lte: yearEnd }, status: 'COMPLETED', deletedAt: null }, _sum: { total: true }, _count: true }),

    prisma.orderItem.findMany({ where: { transaction: { createdAt: { gte: monthStart, lte: monthEnd }, status: 'COMPLETED', deletedAt: null } }, select: { category: true, subtotal: true, product: { select: { category: { select: { name: true } } } } } }),
    prisma.orderItem.findMany({ where: { transaction: { createdAt: { gte: yearStart, lte: yearEnd }, status: 'COMPLETED', deletedAt: null } }, select: { category: true, subtotal: true, product: { select: { category: { select: { name: true } } } } } }),

    // monthly chart: pakai data yearlyTx & yearlyExp yang sudah di-fetch
    Promise.resolve(null), // placeholder monthlyChartRaw (dihitung dari yearlyTxRaw nanti)
    prisma.expense.findMany({ where: { date: { gte: yearStart, lte: yearEnd } }, select: { total: true, date: true } }),

    prisma.attendance.findMany({ where: { date: { gte: monthStart, lte: monthEnd } }, include: { employee: { select: { name: true } } }, orderBy: { date: 'desc' } }),

    prisma.wasteNote.aggregate({ where: { tanggal: { gte: monthStart, lte: monthEnd } }, _sum: { total: true }, _count: true }),

    prisma.monthlyKas.findMany({ where: { OR: [{ year: reqYear }, { year: prevMonthYear }] } }),

    prisma.transaction.aggregate({ where: { createdAt: { gte: monthStart, lte: monthEnd }, status: 'COMPLETED', deletedAt: null, voucherId: { not: null } }, _sum: { voucherDiscount: true }, _count: true }),

    prisma.transaction.aggregate({ where: { createdAt: { gte: monthStart, lte: monthEnd }, status: 'COMPLETED', deletedAt: null, memberId: { not: null } }, _sum: { total: true }, _count: true }),

    prisma.transaction.groupBy({ by: ['cashierId'], where: { createdAt: { gte: monthStart, lte: monthEnd }, status: 'COMPLETED', deletedAt: null }, _sum: { total: true }, _count: true, orderBy: { _sum: { total: 'desc' } }, take: 5 }),
    prisma.hutang.findMany({ where: { tanggal: { gte: monthStart, lte: monthEnd } }, select: { id: true, jenis: true, jumlah: true, sisaHutang: true, tanggal: true, jatuhTempo: true, status: true, nama: true, keterangan: true, createdAt: true, updatedAt: true, payments: { orderBy: { tanggal: 'asc' } } }, orderBy: { tanggal: 'asc' } }),
    prisma.hutang.findMany({ where: { status: 'BELUM_LUNAS' }, select: { jenis: true, sisaHutang: true } }),
    prisma.hutang.findMany({ where: { tanggal: { gte: prevStart, lte: prevEnd } }, select: { jenis: true, jumlah: true } }),
    prisma.hutangPayment.findMany({ where: { tanggal: { gte: prevStart, lte: prevEnd } }, select: { jumlah: true, hutang: { select: { jenis: true } } } }),
    prisma.hutangPayment.findMany({ where: { tanggal: { gte: monthStart, lte: monthEnd } }, select: { jumlah: true, hutang: { select: { jenis: true } } } }),
    prisma.setorTunai.findMany({ where: { tanggal: { gte: monthStart, lte: monthEnd } }, select: { id: true, jumlah: true, keterangan: true, tanggal: true } }),
    prisma.setorTunai.findMany({ where: { tanggal: { gte: prevStart, lte: prevEnd } }, select: { jumlah: true } }),
    prisma.tambahModal.findMany({ where: { tanggal: { gte: monthStart, lte: monthEnd } }, select: { id: true, jumlah: true, keterangan: true, tanggal: true } }),
    prisma.tambahModal.findMany({ where: { tanggal: { gte: prevStart, lte: prevEnd } }, select: { jumlah: true } }),

    prisma.expenseDetail.findMany({
      where: {
        expense: { date: { gte: monthStart, lte: monthEnd } },
        OR: [
          { category: 'Persediaan' },
          { category: '', expenseItem: { category: 'Persediaan' } },
        ],
      },
      select: { name: true, qty: true, isi: true, satuan: true, subtotal: true, expenseItem: { select: { name: true } } },
    }),

    prisma.orderItem.findMany({
      where: { transaction: { createdAt: { gte: monthStart, lte: monthEnd }, status: 'COMPLETED', deletedAt: null }, productId: { not: null } },
      select: { qty: true, product: { select: { ingredients: { select: { qty: true, ingredient: { select: { name: true, unit: true, packSize: true, price: true } } } } } } },
    }),
  ])

  const kasirIds = kasirMonth.map(k => k.cashierId)
  const kasirUsers = kasirIds.length > 0
    ? await prisma.user.findMany({ where: { id: { in: kasirIds } }, select: { id: true, name: true } })
    : []

  // Daily chart — pakai transaction.total agar konsisten dengan dashboard
  const dailyMap = {}
  allTxMonth.forEach(t => {
    const wib = new Date(new Date(t.createdAt).getTime() + 7 * 60 * 60 * 1000)
    const key = `${wib.getUTCFullYear()}-${pad(wib.getUTCMonth() + 1)}-${pad(wib.getUTCDate())}`
    if (!dailyMap[key]) dailyMap[key] = { revenue: 0, count: 0 }
    dailyMap[key].revenue += t.total
    dailyMap[key].count += 1
  })

  const dailyChart = []
  const cur = new Date(monthStart)
  while (cur <= monthEnd) {
    const wib = new Date(cur.getTime() + 7 * 60 * 60 * 1000)
    const key = `${wib.getUTCFullYear()}-${pad(wib.getUTCMonth() + 1)}-${pad(wib.getUTCDate())}`
    dailyChart.push({ key, label: `${wib.getUTCDate()}/${wib.getUTCMonth() + 1}`, revenue: dailyMap[key]?.revenue || 0, count: dailyMap[key]?.count || 0 })
    cur.setTime(cur.getTime() + 24 * 60 * 60 * 1000)
  }

  // Monthly chart: hitung dari allTxYear dan allExpYear
  const monthlyChart = Array.from({ length: 12 }, (_, m) => {
    const { start: s, end: e } = getCutoff(reqYear, m)
    const rev = allTxYear.filter(t => t.createdAt >= s && t.createdAt <= e).reduce((sum, t) => sum + t.total, 0)
    const exp = allExpYear.filter(ex => ex.date >= s && ex.date <= e).reduce((sum, ex) => sum + ex.total, 0)
    return { month: MONTHS[m], revenue: rev, expense: exp, laba: rev - exp }
  })

  const totalRevMonth = txMonth._sum.total || 0
  const totalRevPrev = txPrev._sum.total || 0
  const totalExpMonth = expMonth._sum.total || 0
  const totalExpPrev = expPrev._sum.total || 0
  const labaMonth = totalRevMonth - totalExpMonth
  const labaPrev = totalRevPrev - totalExpPrev
  const totalRevYear = txYear._sum.total || 0
  const totalExpYear = expYear._sum.total || 0
  const labaYear = totalRevYear - totalExpYear

  const daysWithSales = Object.values(dailyMap).filter(d => d.revenue > 0).length

  // Kas awal: pakai record manual jika ada, fallback ke kas akhir bulan lalu
  // Kas akhir bulan lalu = kasAwal(bulan lalu) + penjualan - pengeluaran + hutang_baru - piutang_baru - bayar_hutang + terima_piutang
  const kasAwalRecord = kasData.find(k => k.year === reqYear && k.month === reqMonth)
  let kasAwal
  if (kasAwalRecord != null) {
    kasAwal = kasAwalRecord.kasAwal
  } else {
    // kasAwal bulan lalu: cek record manual, fallback 0
    const prevKasRecord = kasData.find(k => k.year === prevMonthYear && k.month === prevMonthIdx)
    const prevKasAwal = prevKasRecord?.kasAwal ?? 0
    const prevRevTotal = txPrev._sum.total || 0
    const prevExpTotal = expPrev._sum.total || 0
    const prevHutangMasuk = prevHutangBulan.filter(h => h.jenis === 'HUTANG').reduce((s, h) => s + h.jumlah, 0)
    const prevPiutangMasuk = prevHutangBulan.filter(h => h.jenis === 'PIUTANG').reduce((s, h) => s + h.jumlah, 0)
    const prevBayarHutang = prevPayments.filter(p => p.hutang?.jenis === 'HUTANG').reduce((s, p) => s + p.jumlah, 0)
    const prevTerimaPiutang = prevPayments.filter(p => p.hutang?.jenis === 'PIUTANG').reduce((s, p) => s + p.jumlah, 0)
    const prevSetorTunai = setorTunaiPrev.reduce((s, r) => s + r.jumlah, 0)
    const prevTambahModal = tambahModalPrev.reduce((s, r) => s + r.jumlah, 0)
    // kasAwal bulan ini = kasAkhir bulan lalu (formula identik dengan kasAkhir di bawah)
    kasAwal = prevKasAwal + prevRevTotal - prevExpTotal + prevHutangMasuk - prevPiutangMasuk - prevBayarHutang + prevTerimaPiutang - prevSetorTunai + prevTambahModal
  }

  // Hutang/piutang bulan ini
  const hutangMasuk = hutangBulanIni.filter(h => h.jenis === 'HUTANG').reduce((s, h) => s + h.jumlah, 0)
  const piutangMasuk = hutangBulanIni.filter(h => h.jenis === 'PIUTANG').reduce((s, h) => s + h.jumlah, 0)
  const totalSisaHutang = hutangBelumLunas.filter(h => h.jenis === 'HUTANG').reduce((s, h) => s + h.sisaHutang, 0)
  const totalSisaPiutang = hutangBelumLunas.filter(h => h.jenis === 'PIUTANG').reduce((s, h) => s + h.sisaHutang, 0)
  // Bayar hutang bulan ini = kas keluar; terima piutang bulan ini = kas masuk
  // Pakai currPayments (semua payment yg tanggalnya bulan ini) agar hutang lama yg dibayar bulan ini ikut terhitung
  const bayarHutangBulanIni = currPayments.filter(p => p.hutang?.jenis === 'HUTANG').reduce((s, p) => s + p.jumlah, 0)
  const terimapiutangBulanIni = currPayments.filter(p => p.hutang?.jenis === 'PIUTANG').reduce((s, p) => s + p.jumlah, 0)
  const totalSetorTunaiMonth = setorTunaiMonth.reduce((s, r) => s + r.jumlah, 0)
  const totalTambahModalMonth = tambahModalMonth.reduce((s, r) => s + r.jumlah, 0)

  // kasAkhir: hutang baru = kas masuk, piutang baru = kas keluar, bayar hutang = kas keluar, terima piutang = kas masuk, setor tunai = kas keluar, tambah modal = kas masuk
  const kasAkhir = kasAwal + totalRevMonth - totalExpMonth + hutangMasuk - piutangMasuk - bayarHutangBulanIni + terimapiutangBulanIni - totalSetorTunaiMonth + totalTambahModalMonth

  const hutangSummary = {
    bulanIni: hutangBulanIni.map(h => ({ ...h, payments: h.payments })),
    totalHutangBulan: hutangMasuk,
    totalPiutangBulan: piutangMasuk,
    sisaHutangTotal: totalSisaHutang,
    sisaPiutangTotal: totalSisaPiutang,
    countBelumLunas: hutangBelumLunas.length,
    bayarHutangBulanIni,
    terimapiutangBulanIni,
  }

  // Absensi per karyawan
  const absensiSummary = {}
  absensiMonth.forEach(a => {
    const name = a.employee?.name || '-'
    if (!absensiSummary[name]) absensiSummary[name] = { OPENING: 0, CLOSING_1: 0, CLOSING_2: 0, CLOSING_3: 0 }
    absensiSummary[name][a.type] = (absensiSummary[name][a.type] || 0) + 1
  })

  // Agregasi bahan baku: pembelian
  const buyMap = {}
  for (const d of ingredientPurchases) {
    const name = ((d.category === 'Persediaan' ? d.name : d.expenseItem?.name || d.name) || '').trim()
    if (!name) continue
    if (!buyMap[name]) buyMap[name] = { name, totalBought: 0, totalSpent: 0 }
    const units = d.isi && d.isi > 0 ? d.qty * d.isi : d.qty
    buyMap[name].totalBought += units
    buyMap[name].totalSpent += d.subtotal
  }

  // Agregasi bahan baku: pemakaian
  const useMap = {}
  for (const oi of ingredientUsageItems) {
    if (!oi.product?.ingredients?.length) continue
    for (const pi of oi.product.ingredients) {
      if (!pi.ingredient) continue
      const name = pi.ingredient.name.trim()
      const pricePerUnit = (pi.ingredient.packSize > 0 && pi.ingredient.price)
        ? pi.ingredient.price / pi.ingredient.packSize : 0
      if (!useMap[name]) useMap[name] = { name, unit: pi.ingredient.unit, pricePerUnit, totalUsed: 0 }
      useMap[name].totalUsed += pi.qty * oi.qty
    }
  }

  // Gabungkan
  const allNames = new Set([...Object.keys(buyMap), ...Object.keys(useMap)])
  const ingredientAnalysis = Array.from(allNames).map(name => {
    const b = buyMap[name] || { totalBought: 0, totalSpent: 0 }
    const u = useMap[name] || { unit: '', packSize: 0, pricePerUnit: 0, totalUsed: 0 }
    const selisih = b.totalBought - u.totalUsed
    return {
      name,
      unit: u.unit,
      totalBought: b.totalBought,
      totalSpent: b.totalSpent,
      totalUsed: u.totalUsed,
      selisih,
      estimasiNilaiSelisih: selisih * u.pricePerUnit,
    }
  }).sort((a, b) => Math.abs(b.selisih) - Math.abs(a.selisih))

  // Merge kategori null → 'Lainnya'
  // Konsisten dengan rekap pengeluaran: category di detail diutamakan,
  // fallback ke expenseItem.category, fallback ke 'Lainnya'
  const resolveCategory = (d) => {
    const cat = (d.category && d.category.trim()) ? d.category.trim()
      : (d.expenseItem?.category && d.expenseItem.category.trim()) ? d.expenseItem.category.trim()
      : 'Lainnya'
    return cat
  }

  // Aggregate kategori dari raw detail rows (bukan groupBy) agar fallback expenseItem.category ikut
  const mergeCatRaw = (rows) => {
    const acc = {}
    rows.forEach(d => {
      const k = resolveCategory(d)
      acc[k] = (acc[k] || 0) + (d.subtotal || 0)
    })
    return Object.entries(acc).map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total)
  }

  const mergeCat = mergeCatRaw // alias untuk kompatibilitas

  // Detail pengeluaran: untuk Persediaan, ringkas per nama item
  const detailRaw = expDetailMonth.map(d => ({
    name: d.name, qty: d.qty, satuan: d.satuan, subtotal: d.subtotal,
    category: resolveCategory(d), date: d.expense.date,
  }))

  const persediaanMap = {}
  const nonPersediaan = []
  for (const d of detailRaw) {
    if (d.category === 'Persediaan') {
      const key = d.name?.trim() || '-'
      if (!persediaanMap[key]) persediaanMap[key] = { name: key, qty: 0, satuan: d.satuan, subtotal: 0, category: 'Persediaan', count: 0 }
      persediaanMap[key].qty += d.qty || 0
      persediaanMap[key].subtotal += d.subtotal || 0
      persediaanMap[key].count += 1
    } else {
      nonPersediaan.push(d)
    }
  }
  const persediaanList = Object.values(persediaanMap).sort((a, b) => b.subtotal - a.subtotal)

  // Merge salesCat: dari raw findMany, prioritas product.category.name → orderItem.category → 'Lainnya'
  const mergeSalesCat = (rows) => {
    const acc = {}
    rows.forEach(item => {
      const key = (item.product?.category?.name?.trim()) ||
        (item.category && item.category.trim()) ||
        'Lainnya'
      if (!acc[key]) acc[key] = { category: key, total: 0 }
      acc[key].total += item.subtotal || 0
    })
    return Object.values(acc).filter(c => c.total > 0).sort((a, b) => b.total - a.total)
  }

  // Aggregate top products dari raw findMany
  const aggregateTopProducts = (rows, limit) => {
    const acc = {}
    rows.forEach(item => {
      const key = item.name.trim()
      if (!key) return
      if (!acc[key]) acc[key] = { name: key, qty: 0, revenue: 0 }
      acc[key].qty += item.qty || 0
      acc[key].revenue += item.subtotal || 0
    })
    return Object.values(acc).sort((a, b) => b.revenue - a.revenue).slice(0, limit || undefined)
  }

  return NextResponse.json({
    period: {
      month: reqMonth, year: reqYear, monthName: MONTHS[reqMonth],
      cutoffFrom: monthStart.toISOString().slice(0, 10),
      cutoffTo: monthEnd.toISOString().slice(0, 10),
      activeMonth, activeYear,
    },
    kpi: {
      revenue: { month: totalRevMonth, prev: totalRevPrev, year: totalRevYear, today: txToday._sum.total || 0, growth: totalRevPrev > 0 ? ((totalRevMonth - totalRevPrev) / totalRevPrev * 100) : null },
      expense: { month: totalExpMonth, prev: totalExpPrev, year: totalExpYear, today: expToday._sum.total || 0, growth: totalExpPrev > 0 ? ((totalExpMonth - totalExpPrev) / totalExpPrev * 100) : null },
      laba: { month: labaMonth, prev: labaPrev, year: labaYear, growth: labaPrev !== 0 ? ((labaMonth - labaPrev) / Math.abs(labaPrev) * 100) : null },
      transactions: { month: txMonth._count, prev: txPrev._count, year: txYear._count, today: txToday._count },
      avgDailySales: daysWithSales > 0 ? totalRevMonth / daysWithSales : 0,
      avgTxValue: txMonth._count > 0 ? totalRevMonth / txMonth._count : 0,
      netMarginMonth: totalRevMonth > 0 ? (labaMonth / totalRevMonth * 100) : 0,
      netMarginYear: totalRevYear > 0 ? (labaYear / totalRevYear * 100) : 0,
      daysWithSales,
      discountTotal: txMonth._sum.discountAmount || 0,
      voucherDiscount: txMonth._sum.voucherDiscount || 0,
      memberDiscount: txMonth._sum.memberDiscount || 0,
    },
    kas: { kasAwal, kasAkhir, totalRevMonth, totalExpMonth, hutangMasuk, piutangMasuk, bayarHutangBulanIni, terimapiutangBulanIni, totalSisaHutang, totalSisaPiutang, totalSetorTunaiMonth, setorTunaiList: setorTunaiMonth, totalTambahModalMonth, tambahModalList: tambahModalMonth },
    dailyChart,
    monthlyChart,
    topProductsMonth: aggregateTopProducts(topProductsMonth),
    topProductsYear: aggregateTopProducts(topProductsYear, 10),
    expCatMonth: mergeCat(expCatMonth),
    expCatYear: mergeCat(expCatYear),
    expenseDetails: { persediaan: persediaanList, lainnya: nonPersediaan },
    payMethodMonth: payMethodMonth.map(p => ({ method: p.payMethod, total: p._sum.total || 0, count: p._count })),
    payMethodYear: payMethodYear.map(p => ({ method: p.payMethod, total: p._sum.total || 0, count: p._count })),
    salesCatMonth: mergeSalesCat(salesCatMonth),
    salesCatYear: mergeSalesCat(salesCatYear),
    absensiSummary,
    waste: { total: wasteMonth._sum.total || 0, count: wasteMonth._count },
    voucher: { discount: voucherMonth._sum.voucherDiscount || 0, count: voucherMonth._count },
    memberTx: { total: memberTxMonth._sum.total || 0, count: memberTxMonth._count },
    kasirPerformance: kasirMonth.map(k => ({ name: kasirUsers.find(u => u.id === k.cashierId)?.name || '-', total: k._sum.total || 0, count: k._count })),
    ingredientAnalysis,
    hutang: hutangSummary,
    months: MONTHS,
  })
  } catch (e) {
    console.error('ANALISIS ERROR:', e)
    return NextResponse.json({ message: e.message, stack: e.stack }, { status: 500 })
  }
}
