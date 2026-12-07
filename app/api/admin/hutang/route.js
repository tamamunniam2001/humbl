import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { verifyAuth } from '@/lib/auth'

export async function GET(req) {
  const { error } = verifyAuth(req)
  if (error) return error

  const { searchParams } = new URL(req.url)
  const status = searchParams.get('status') // BELUM_LUNAS | LUNAS | null=semua
  const jenis = searchParams.get('jenis')   // HUTANG | PIUTANG | null=semua
  const from = searchParams.get('from')
  const to = searchParams.get('to')

  const where = {}
  if (status) where.status = status
  if (jenis) where.jenis = jenis
  if (from || to) {
    where.tanggal = {}
    if (from) where.tanggal.gte = new Date(`${from}T00:00:00+07:00`)
    if (to) where.tanggal.lte = new Date(`${to}T23:59:59.999+07:00`)
  }

  const hutangs = await prisma.hutang.findMany({
    where,
    include: { payments: { orderBy: { tanggal: 'asc' } } },
    orderBy: [{ status: 'asc' }, { tanggal: 'desc' }],
  })

  // Summary
  const semua = await prisma.hutang.findMany({ select: { jenis: true, jumlah: true, sisaHutang: true, status: true } })
  const summary = {
    totalHutang: semua.filter(h => h.jenis === 'HUTANG').reduce((s, h) => s + h.jumlah, 0),
    sisaHutang: semua.filter(h => h.jenis === 'HUTANG' && h.status === 'BELUM_LUNAS').reduce((s, h) => s + h.sisaHutang, 0),
    totalPiutang: semua.filter(h => h.jenis === 'PIUTANG').reduce((s, h) => s + h.jumlah, 0),
    sisaPiutang: semua.filter(h => h.jenis === 'PIUTANG' && h.status === 'BELUM_LUNAS').reduce((s, h) => s + h.sisaHutang, 0),
    countBelumLunas: semua.filter(h => h.status === 'BELUM_LUNAS').length,
  }

  return NextResponse.json({ hutangs, summary })
}

export async function POST(req) {
  const { error } = verifyAuth(req)
  if (error) return error

  const { jenis, nama, keterangan, jumlah, tanggal, jatuhTempo } = await req.json()
  if (!nama?.trim() || !jumlah || !tanggal) return NextResponse.json({ message: 'Data tidak lengkap' }, { status: 400 })

  const hutang = await prisma.hutang.create({
    data: {
      jenis: jenis || 'HUTANG',
      nama: nama.trim(),
      keterangan: keterangan || '',
      jumlah: Number(jumlah),
      sisaHutang: Number(jumlah),
      tanggal: new Date(`${tanggal}T00:00:00+07:00`),
      jatuhTempo: jatuhTempo ? new Date(`${jatuhTempo}T00:00:00+07:00`) : null,
    },
    include: { payments: true },
  })
  return NextResponse.json(hutang)
}
