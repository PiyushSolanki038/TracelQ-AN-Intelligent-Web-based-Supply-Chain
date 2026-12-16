// Atomic sequence -> TRQ-BAT-2026-001 (row-locked upsert, no race condition)
export async function nextCode(tx, prefix, companyId) {
  const year = new Date().getFullYear();
  const key = `${companyId}:${prefix}-${year}`; // each company has its own sequence
  const c = await tx.counter.upsert({
    where: { key },
    update: { value: { increment: 1 } },
    create: { key, value: 1 },
  });
  return `TRQ-${prefix}-${year}-${String(c.value).padStart(3, '0')}`;
}
