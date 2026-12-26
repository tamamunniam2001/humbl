import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { verifyAuth, adminOnly } from '@/lib/auth'

export async function GET(req) {
  const { error } = verifyAuth(req)
  if (error) return error

  const { searchParams } = new URL(req.url)
  const from = searchParams.get('from')
  const to = searchParams.get('to')

  const where = {}
  if (from || to) {
    where.tanggal = {}
    if (from) where.tanggal.gte = new Date(`${from}T00:00:00+07:00`)
    if (to) where.tanggal.lte = new Date(`${to}T23:59:59.999+07:00`)
  }

  const rows = await prisma.tambahModal.findMany({ where, orderBy: { tanggal: 'desc' } })
  return NextResponse.json(rows)
}

export async function POST(req) {
  const { error, user } = verifyAuth(req)
  if (error) return error
  const denied = adminOnly(user)
  if (denied) return denied

  const { jumlah, keterangan, tanggal } = await req.json()
  if (!jumlah || !tanggal) return NextResponse.json({ message: 'Jumlah dan tanggal wajib diisi' }, { status: 400 })

  const row = await prisma.tambahModal.create({
    data: {
      jumlah: Number(jumlah),
      keterangan: keterangan || '',
      tanggal: new Date(`${tanggal}T12:00:00+07:00`),
    },
  })
  return NextResponse.json(row)
}
