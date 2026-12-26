import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { verifyAuth, adminOnly } from '@/lib/auth'

export async function PATCH(req, { params }) {
  const { error, user } = verifyAuth(req)
  if (error) return error
  const denied = adminOnly(user)
  if (denied) return denied

  const { id } = await params
  const { jumlah, keterangan, tanggal } = await req.json()

  const row = await prisma.tambahModal.update({
    where: { id },
    data: {
      ...(jumlah && { jumlah: Number(jumlah) }),
      ...(keterangan !== undefined && { keterangan }),
      ...(tanggal && { tanggal: new Date(`${tanggal}T12:00:00+07:00`) }),
    },
  })
  return NextResponse.json(row)
}

export async function DELETE(req, { params }) {
  const { error, user } = verifyAuth(req)
  if (error) return error
  const denied = adminOnly(user)
  if (denied) return denied

  const { id } = await params
  await prisma.tambahModal.delete({ where: { id } })
  return NextResponse.json({ success: true })
}
