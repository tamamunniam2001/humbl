import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { verifyAuth } from '@/lib/auth'

export async function PATCH(req, { params }) {
  const { error } = verifyAuth(req)
  if (error) return error

  const { id } = await params
  const body = await req.json()

  // Tambah pembayaran
  if (body.action === 'bayar') {
    const { jumlah, tanggal, catatan } = body
    if (!jumlah || !tanggal) return NextResponse.json({ message: 'Data pembayaran tidak lengkap' }, { status: 400 })

    const hutang = await prisma.hutang.findUnique({ where: { id } })
    if (!hutang) return NextResponse.json({ message: 'Hutang tidak ditemukan' }, { status: 404 })

    const bayar = Math.min(Number(jumlah), hutang.sisaHutang)
    const sisaBaru = hutang.sisaHutang - bayar

    const [payment, updated] = await prisma.$transaction([
      prisma.hutangPayment.create({
        data: { hutangId: id, jumlah: bayar, tanggal: new Date(`${tanggal}T00:00:00+07:00`), catatan: catatan || '' },
      }),
      prisma.hutang.update({
        where: { id },
        data: { sisaHutang: sisaBaru, status: sisaBaru <= 0 ? 'LUNAS' : 'BELUM_LUNAS' },
        include: { payments: { orderBy: { tanggal: 'asc' } } },
      }),
    ])
    return NextResponse.json(updated)
  }

  // Edit data hutang
  const { nama, keterangan, jumlah, tanggal, jatuhTempo, jenis } = body
  if (!nama?.trim() || !jumlah || !tanggal) return NextResponse.json({ message: 'Data tidak lengkap' }, { status: 400 })

  const hutang = await prisma.hutang.findUnique({ where: { id }, include: { payments: true } })
  if (!hutang) return NextResponse.json({ message: 'Hutang tidak ditemukan' }, { status: 404 })

  const totalBayar = hutang.payments.reduce((s, p) => s + p.jumlah, 0)
  const jumlahBaru = Number(jumlah)
  const sisaBaru = Math.max(0, jumlahBaru - totalBayar)

  try {
    const updated = await prisma.hutang.update({
      where: { id },
      data: {
        nama: nama.trim(),
        keterangan: keterangan ?? hutang.keterangan,
        jumlah: jumlahBaru,
        sisaHutang: sisaBaru,
        status: sisaBaru <= 0 ? 'LUNAS' : 'BELUM_LUNAS',
        tanggal: new Date(`${tanggal}T00:00:00+07:00`),
        jatuhTempo: jatuhTempo ? new Date(`${jatuhTempo}T00:00:00+07:00`) : null,
        jenis: jenis || hutang.jenis,
      },
      include: { payments: { orderBy: { tanggal: 'asc' } } },
    })
    return NextResponse.json(updated)
  } catch (e) {
    console.error('HUTANG PATCH ERROR:', e)
    return NextResponse.json({ message: e.message }, { status: 500 })
  }
}

export async function DELETE(req, { params }) {
  const { error } = verifyAuth(req)
  if (error) return error

  const { id } = await params
  const { searchParams } = new URL(req.url)
  const paymentId = searchParams.get('paymentId')

  // Hapus satu pembayaran
  if (paymentId) {
    const payment = await prisma.hutangPayment.findUnique({ where: { id: paymentId } })
    if (!payment) return NextResponse.json({ message: 'Pembayaran tidak ditemukan' }, { status: 404 })

    await prisma.hutangPayment.delete({ where: { id: paymentId } })
    const hutang = await prisma.hutang.findUnique({ where: { id }, include: { payments: true } })
    const totalBayar = hutang.payments.reduce((s, p) => s + p.jumlah, 0)
    const sisaBaru = Math.max(0, hutang.jumlah - totalBayar)
    const updated = await prisma.hutang.update({
      where: { id },
      data: { sisaHutang: sisaBaru, status: sisaBaru <= 0 ? 'LUNAS' : 'BELUM_LUNAS' },
      include: { payments: { orderBy: { tanggal: 'asc' } } },
    })
    return NextResponse.json(updated)
  }

  // Hapus hutang beserta semua pembayaran
  await prisma.hutangPayment.deleteMany({ where: { hutangId: id } })
  await prisma.hutang.delete({ where: { id } })
  return NextResponse.json({ success: true })
}
