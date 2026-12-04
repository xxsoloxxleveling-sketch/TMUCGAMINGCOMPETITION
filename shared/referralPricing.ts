export function referralFee(standardFee: number | null, configuredFee?: number | null) {
  return standardFee !== null && typeof configuredFee === 'number' && configuredFee > 0 && configuredFee < standardFee
    ? configuredFee : null
}

export function validStudentReference(name: string) {
  return !/[\r\n]/.test(name) && (name.match(/\p{L}/gu)?.length ?? 0) >= 2
}
