import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { verifyAuth } from '@/lib/auth'

// GET — semua ExpenseDetail kategori Peralatan + data depresiasinya
export async function GET(req) {
  const { error } = verifyAuth(req)
  if (error) return error

  const rows = await prisma.expenseDetail.findMany({
    where: {
      OR: [
        { category: 'Peralatan' },
        { category: null, expenseItem: { category: 'Peralatan' } },
        { category: '', expenseItem: { category: 'Peralatan' } },
      ],
    },
    select: {
      id: true,
      name: true,
      qty: true,
      satuan: true,
      harga: true,
      subtotal: true,
      keterangan: true,
      expense: { select: { date: true } },
      assetDepreciation: { select: { id: true, masaPakaibulan: true } },
    },
    orderBy: { expense: { date: 'asc' } },
  })

  return NextResponse.json(rows)
}

// PUT { expenseDetailId, masaPakaibulan } — upsert masa pakai
export async function PUT(req) {
  const { error } = verifyAuth(req)
  if (error) return error

  const { expenseDetailId, masaPakaibulan } = await req.json()
  if (!expenseDetailId || !masaPakaibulan || masaPakaibulan < 1)
    return NextResponse.json({ message: 'Data tidak valid' }, { status: 400 })

  const row = await prisma.assetDepreciation.upsert({
    where: { expenseDetailId },
    update: { masaPakaibulan: Number(masaPakaibulan) },
    create: { expenseDetailId, masaPakaibulan: Number(masaPakaibulan) },
  })
  return NextResponse.json(row)
}
