import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { verifyAuth } from '@/lib/auth'

export async function DELETE(req) {
  const { error } = verifyAuth(req)
  if (error) return error
  const { ids } = await req.json()
  if (!ids?.length) return NextResponse.json({ message: 'Tidak ada ID' }, { status: 400 })
  await prisma.expenseDetail.deleteMany({ where: { expenseId: { in: ids } } })
  await prisma.expense.deleteMany({ where: { id: { in: ids } } })
  return NextResponse.json({ success: true, deleted: ids.length })
}

export async function GET(req) {
  const { error } = verifyAuth(req)
  if (error) return error
  const { searchParams } = new URL(req.url)
  const from = searchParams.get('from')
  const to = searchParams.get('to')
  const page = Number(searchParams.get('page') || 1)
  const monthly = searchParams.get('monthly')
  const year = Number(searchParams.get('year') || new Date().getFullYear())

  const where = {}
  if (from || to) {
    where.date = {}
    if (from) where.date.gte = new Date(`${from}T00:00:00+07:00`)
    if (to) where.date.lte = new Date(`${to}T23:59:59.999+07:00`)
  }

  // Pencarian kata kunci (q): catatan, kasir, nama/keterangan/kategori item, kode & nama bahan
  const q = (searchParams.get('q') || '').trim()
  const ins = (v) => ({ contains: v, mode: 'insensitive' })
  if (q) {
    const itemMatch = {
      OR: [
        { name: ins(q) },
        { keterangan: ins(q) },
        { category: ins(q) },
        { expenseItem: { OR: [{ name: ins(q) }, { category: ins(q) }, { code: ins(q) }] } },
      ],
    }
    where.AND = [
      ...(where.AND || []),
      { OR: [{ catatan: ins(q) }, { cashier: { name: ins(q) } }, { items: { some: itemMatch } }] },
    ]
  }

  if (monthly) {
    const pad = n => String(n).padStart(2, '0')
    const rows = await prisma.expense.findMany({
      where: { date: { gte: new Date(`${year - 1}-12-20T00:00:00+07:00`), lte: new Date(`${year}-12-19T23:59:59.999+07:00`) } },
      select: { date: true, total: true },
    })
    const months = Array.from({ length: 12 }, (_, m) => {
      const prevM = m === 0 ? 12 : m
      const prevY = m === 0 ? year - 1 : year
      const currM = m + 1
      const startT = new Date(`${prevY}-${pad(prevM)}-20T00:00:00+07:00`).getTime()
      const endT = new Date(`${year}-${pad(currM)}-19T23:59:59.999+07:00`).getTime()
      const total = rows.filter(r => {
        const t = new Date(r.date).getTime()
        return t >= startT && t <= endT
      }).reduce((s, r) => s + r.total, 0)
      return { month: m + 1, total }
    })
    return NextResponse.json({ monthly: months })
  }

  if (searchParams.get('bykategori')) {
    const byKatWhere = Object.keys(where).length ? where : {
      date: {
        gte: new Date(`${year - 1}-12-20T00:00:00+07:00`),
        lte: new Date(`${year}-12-19T23:59:59.999+07:00`),
      }
    }
    const details = await prisma.expenseDetail.findMany({
      where: { expense: { ...byKatWhere } },
      select: { category: true, subtotal: true, expenseItem: { select: { category: true } } },
    })
    const map = {}
    details.forEach(d => {
      const cat = (d.category && d.category.trim()) || (d.expenseItem?.category && d.expenseItem.category.trim()) || '(Tanpa Kategori)'
      map[cat] = (map[cat] || 0) + d.subtotal
    })
    const byKategori = Object.entries(map)
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total)
    return NextResponse.json({ byKategori })
  }

  const LIMIT = 50
  const kategori = searchParams.get('kategori')
  // Penanda khusus untuk item yang benar-benar tanpa kategori (sesuai tampilan
  // "Pengeluaran per Kategori" yang memberi label '(Tanpa Kategori)').
  const TANPA_KATEGORI = '(Tanpa Kategori)'
  const isTanpaKategori = kategori === TANPA_KATEGORI
  if (kategori && !isTanpaKategori) where['items'] = {
    some: {
      OR: [
        { category: kategori },
        { category: '', expenseItem: { category: kategori } },
      ]
    }
  }
  if (isTanpaKategori) where['items'] = {
    some: {
      AND: [
        { OR: [{ category: null }, { category: '' }] },
        { OR: [
          { expenseItemId: null },
          { expenseItem: { OR: [{ category: null }, { category: '' }] } },
        ]},
      ]
    }
  }
  const [expenses, total] = await Promise.all([
    prisma.expense.findMany({
      where, orderBy: { date: 'desc' }, take: LIMIT, skip: (page - 1) * LIMIT,
      include: { cashier: { select: { name: true } }, items: { include: { expenseItem: { select: { code: true, name: true, category: true, satuan: true } } } } },
    }),
    prisma.expense.count({ where }),
  ])

  // Flatten ke per-item rows
  // Saat ada pencarian (q): pengeluaran yang cocok lewat catatan/kasir tetap menampilkan
  // seluruh itemnya, sedangkan yang cocok lewat item hanya menampilkan item yang cocok.
  const ql = q.toLowerCase()
  const hit = (v) => String(v ?? '').toLowerCase().includes(ql)
  const itemCategory = (item) => (item.category || item.expenseItem?.category || '').trim()
  const rows = []
  expenses.forEach(e => {
    const expenseLevelHit = !q || hit(e.catatan) || hit(e.cashier?.name)
    e.items
      .filter(item => {
        if (!kategori) return true
        if (isTanpaKategori) return itemCategory(item) === '' || itemCategory(item) === null
        return itemCategory(item) === kategori
      })
      .filter(item => expenseLevelHit
        || hit(item.name) || hit(item.keterangan) || hit(item.category)
        || hit(item.expenseItem?.name) || hit(item.expenseItem?.category) || hit(item.expenseItem?.code))
      .forEach(item => {
      rows.push({
        expenseId: e.id,
        detailId: item.id,
        date: e.date,
        cashier: e.cashier?.name || '',
        catatan: e.catatan || '',
        category: item.category || item.expenseItem?.category || '',
        name: item.name,
        satuan: item.satuan || item.expenseItem?.satuan || '',
        code: item.expenseItem?.code || '',
        keterangan: item.keterangan || '',
        harga: item.harga,
        isi: item.isi,
        qty: item.qty,
        subtotal: item.subtotal,
        expenseItemId: item.expenseItemId,
      })
    })
  })

  return NextResponse.json({ rows, total, page, totalPages: Math.ceil(total / LIMIT), expenses })
}
