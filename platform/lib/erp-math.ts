const KRW_SCALE = 1_000_000n

function decimalUnits(value: string | number, digits: number): bigint {
  const input = String(value)
  const match = input.match(new RegExp(`^(\\d+)(?:\\.(\\d{1,${digits}}))?$`))
  if (!match) throw new Error('Invalid decimal value')
  return BigInt(match[1]) * 10n ** BigInt(digits) + BigInt((match[2] ?? '').padEnd(digits, '0'))
}

export function amountMinor(value: string | number): bigint {
  return decimalUnits(value, 2)
}

export function rateMinor(value: string | number): bigint {
  return decimalUnits(value, 6)
}

export function ceilDiv(numerator: bigint, denominator: bigint): bigint {
  if (numerator < 0n || denominator <= 0n) throw new Error('Invalid division')
  return (numerator + denominator - 1n) / denominator
}

export function convertedKrwScale8(amount: string | number, rate: string | number): bigint {
  return amountMinor(amount) * rateMinor(rate)
}

export function planUnits(input: {
  targetAmount: string | number
  targetRate: string | number
  sellingPrice: string | number
  sellingRate: string | number
  recordedRevenueKrw: string | number
}) {
  const target = convertedKrwScale8(input.targetAmount, input.targetRate)
  const unitPrice = convertedKrwScale8(input.sellingPrice, input.sellingRate)
  const recorded = amountMinor(input.recordedRevenueKrw) * KRW_SCALE
  const remaining = target > recorded ? target - recorded : 0n
  return {
    targetKrwScale8: target,
    unitPriceKrwScale8: unitPrice,
    recordedKrwScale8: recorded,
    unitsForTarget: ceilDiv(target, unitPrice),
    additionalUnits: ceilDiv(remaining, unitPrice),
  }
}

export function roundedKrw(scale8: bigint): string {
  return ((scale8 + 50_000_000n) / 100_000_000n).toLocaleString('ko-KR') + '원'
}

export function validMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}
